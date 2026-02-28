import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ethers } from 'ethers';
import { Cron, CronExpression } from '@nestjs/schedule';

import { BlockchainService } from './blockchain.service';
import { InstallationEntity, EnergySourceEnum } from '../installations/installation.entity';
import { GenerationRecordEntity } from '../generation/generation-record.entity';
import { GreenCertificateEntity, CertificateStatusEnum } from '../certificates/green-certificate.entity';
import { TradeOrderEntity, OrderStatusEnum } from '../orders/trade-order.entity';
import { IndexerStateEntity } from '../database/indexer-state.entity';

const ENERGY_SOURCE_MAP: Record<number, EnergySourceEnum> = {
  0: EnergySourceEnum.Solar,
  1: EnergySourceEnum.Wind,
  2: EnergySourceEnum.Hydro,
  3: EnergySourceEnum.Biomass,
  4: EnergySourceEnum.Geothermal,
};

const CERT_STATUS_MAP: Record<number, CertificateStatusEnum> = {
  0: CertificateStatusEnum.Valid,
  1: CertificateStatusEnum.Retired,
  2: CertificateStatusEnum.Revoked,
};

const INDEXER_KEY = 'main';
// Cuántos bloques procesar por ciclo (evita timeouts con nodos lentos)
const BLOCKS_PER_BATCH = 500;

@Injectable()
export class EventIndexerService implements OnModuleInit {
  private readonly logger = new Logger(EventIndexerService.name);
  private isIndexing = false;

  constructor(
    private readonly blockchain: BlockchainService,
    private readonly config: ConfigService,

    @InjectRepository(InstallationEntity)
    private readonly installationRepo: Repository<InstallationEntity>,

    @InjectRepository(GenerationRecordEntity)
    private readonly generationRepo: Repository<GenerationRecordEntity>,

    @InjectRepository(GreenCertificateEntity)
    private readonly certRepo: Repository<GreenCertificateEntity>,

    @InjectRepository(TradeOrderEntity)
    private readonly orderRepo: Repository<TradeOrderEntity>,

    @InjectRepository(IndexerStateEntity)
    private readonly stateRepo: Repository<IndexerStateEntity>,
  ) { }

  async onModuleInit() {
    // Indexar eventos históricos al arrancar
    await this.indexMissingBlocks();
    // Registrar listeners de eventos en tiempo real
    this.registerLiveListeners();
  }

  // ─── Indexación histórica (polling cada 15s) ──────────────────
  @Cron(CronExpression.EVERY_10_SECONDS)
  async indexMissingBlocks() {
    if (this.isIndexing) return;
    this.isIndexing = true;

    try {
      const state = await this.getOrCreateState();
      const currentBlock = await this.blockchain.getCurrentBlock();
      const fromBlock = parseInt(state.lastProcessedBlock) + 1;

      if (fromBlock > currentBlock) {
        this.isIndexing = false;
        return; // Al día
      }

      const toBlock = Math.min(fromBlock + BLOCKS_PER_BATCH - 1, currentBlock);
      this.logger.log(`Indexing blocks ${fromBlock} → ${toBlock}`);

      await this.processBlockRange(fromBlock, toBlock);

      state.lastProcessedBlock = toBlock.toString();
      await this.stateRepo.save(state);
    } catch (err) {
      this.logger.error('Indexing error', err);
    } finally {
      this.isIndexing = false;
    }
  }

  // ─── Listeners en tiempo real ─────────────────────────────────
  private registerLiveListeners() {
    const contract = this.blockchain.contract;

    contract.on('InstallationRegistered', (id, owner, name, source, event) => this.onInstallationRegistered(id, owner, name, source, event));
    contract.on('InstallationStatusUpdated', (id, isActive, event) => this.onInstallationStatusUpdated(id, isActive, event));
    contract.on('EnergyGenerated', (...args) => this.onEnergyGenerated(...args));
    contract.on('GreenCertificateIssued', (id, inst, amount, owner, event) => this.onCertificateIssued(id, inst, amount, owner, event));
    contract.on('CertificateRetired', (id, owner, event) => this.onCertificateRetired(id, owner, event));
    contract.on('CertificateRevoked', (id, event) => this.onCertificateRevoked(id, event));
    contract.on('CertificateTransferred', (id, from, to, event) => this.onCertificateTransferred(id, from, to, event));
    contract.on('TradeOrderCreated', (id, seller, certId, price, event) => this.onTradeOrderCreated(id, seller, certId, price, event));
    contract.on('TradeExecuted', (id, buyer, seller, price, event) => this.onTradeExecuted(id, buyer, seller, price, event));
    contract.on('TradeOrderCancelled', (id, seller, event) => this.onTradeOrderCancelled(id, seller, event));

    this.logger.log('Live event listeners registered ✓');
  }

  // ─── Procesar rango histórico ─────────────────────────────────
  private async processBlockRange(fromBlock: number, toBlock: number) {
    const contract = this.blockchain.contract;

    const eventNames = [
      'InstallationRegistered', 'InstallationStatusUpdated',
      'EnergyGenerated',
      'GreenCertificateIssued', 'CertificateRetired', 'CertificateRevoked', 'CertificateTransferred',
      'TradeOrderCreated', 'TradeExecuted', 'TradeOrderCancelled',
    ];

    for (const eventName of eventNames) {
      const filter = contract.filters[eventName]();
      const logs = await contract.queryFilter(filter, fromBlock, toBlock);

      for (const log of logs) {
        await this.dispatchEvent(eventName, log as ethers.EventLog);
      }
    }
  }

  private async dispatchEvent(eventName: string, log: ethers.EventLog) {
    const handlers: Record<string, (log: ethers.EventLog) => Promise<void>> = {
      InstallationRegistered: this.handleInstallationRegistered.bind(this),
      InstallationStatusUpdated: this.handleInstallationStatusUpdated.bind(this),
      EnergyGenerated: this.handleEnergyGenerated.bind(this),
      GreenCertificateIssued: this.handleCertificateIssued.bind(this),
      CertificateRetired: this.handleCertificateRetired.bind(this),
      CertificateRevoked: this.handleCertificateRevoked.bind(this),
      CertificateTransferred: this.handleCertificateTransferred.bind(this),
      TradeOrderCreated: this.handleTradeOrderCreated.bind(this),
      TradeExecuted: this.handleTradeExecuted.bind(this),
      TradeOrderCancelled: this.handleTradeOrderCancelled.bind(this),
    };
    const handler = handlers[eventName];
    if (handler) await handler(log);
  }

  // ─── Wrappers para listeners en tiempo real ───────────────────
  private async onInstallationRegistered(id: any, owner: any, name: any, source: any, event: any) {
    await this.handleInstallationRegistered(event);
  }
  private async onInstallationStatusUpdated(id: any, isActive: any, event: any) {
    await this.handleInstallationStatusUpdated(event);
  }
  private async onEnergyGenerated(...args: any[]) {
    const event = args[args.length - 1] as ethers.EventLog;
    if (event.args) {
      const [id, inst, kwh] = event.args;
      this.logger.log(`Event: EnergyGenerated(id=${id}, inst=${inst}, kwh=${kwh})`);
    }
    await this.handleEnergyGenerated(event);
  }
  private async onCertificateIssued(id: any, inst: any, amount: any, owner: any, event: any) {
    await this.handleCertificateIssued(event);
  }
  private async onCertificateRetired(id: any, owner: any, event: any) {
    await this.handleCertificateRetired(event);
  }
  private async onCertificateRevoked(id: any, event: any) {
    await this.handleCertificateRevoked(event);
  }
  private async onCertificateTransferred(id: any, from: any, to: any, event: any) {
    await this.handleCertificateTransferred(event);
  }
  private async onTradeOrderCreated(id: any, seller: any, certId: any, price: any, event: any) {
    await this.handleTradeOrderCreated(event);
  }
  private async onTradeExecuted(id: any, buyer: any, seller: any, price: any, event: any) {
    await this.handleTradeExecuted(event);
  }
  private async onTradeOrderCancelled(id: any, seller: any, event: any) {
    await this.handleTradeOrderCancelled(event);
  }

  // ─── Handlers de eventos ──────────────────────────────────────

  private async handleInstallationRegistered(log: ethers.EventLog) {
    const [installationId, owner, name, energySource] = log.args;
    const existing = await this.installationRepo.findOneBy({ id: installationId.toString() });
    if (existing) return;

    // Leer datos completos del contrato
    const inst = await this.blockchain.contract.getInstallation(installationId);

    const entity = this.installationRepo.create({
      id: installationId.toString(),
      owner: owner.toLowerCase(),
      name,
      location: inst.location,
      energySource: ENERGY_SOURCE_MAP[Number(energySource)],
      capacity: inst.capacity.toString(),
      totalGenerated: '0',
      isActive: true,
      dateRegistered: (BigInt(inst.dateRegistered) * 1000n).toString(), // Segundos -> Milisegundos
      blockNumber: log.blockNumber.toString(),
      txHash: log.transactionHash,
    });

    await this.installationRepo.save(entity);
    this.logger.log(`✓ Installation #${installationId} indexed: "${name}"`);
  }

  private async handleInstallationStatusUpdated(log: ethers.EventLog) {
    const [installationId, isActive] = log.args;
    await this.installationRepo.update(
      { id: installationId.toString() },
      { isActive },
    );
    this.logger.log(`✓ Installation #${installationId} status → ${isActive}`);
  }

  private async handleEnergyGenerated(log: ethers.EventLog) {
    const [recordId, installationId, kwh, timestamp] = log.args;
    const existing = await this.generationRepo.findOneBy({ id: recordId.toString() });
    if (existing) return;

    // Leer datos completos del contrato (temperatura, weather)
    const rec = await this.blockchain.contract.getGenerationRecord(recordId);

    const entity = this.generationRepo.create({
      id: recordId.toString(),
      installationId: installationId.toString(),
      kwh: kwh.toString(),
      timestamp: (BigInt(timestamp) * 1000n).toString(), // Segundos -> Milisegundos
      temperature: rec.temperature.toString(),
      weatherConditions: rec.weatherConditions,
      blockNumber: log.blockNumber?.toString() || '0',
      txHash: log.transactionHash || '0x0000000000000000000000000000000000000000',
    });

    await this.generationRepo.save(entity);

    // Actualizar totalGenerated en la instalación
    await this.installationRepo
      .createQueryBuilder()
      .update()
      .set({ totalGenerated: () => `"totalGenerated" + ${kwh.toString()}` })
      .where('id = :id', { id: installationId.toString() })
      .execute();

    this.logger.log(`✓ Generation record #${recordId} — ${kwh} kWh for installation #${installationId}`);
  }

  private async handleCertificateIssued(log: ethers.EventLog) {
    const [certificateId, installationId, energyAmount, owner] = log.args;
    const existing = await this.certRepo.findOneBy({ id: certificateId.toString() });
    if (existing) return;

    const cert = await this.blockchain.contract.getCertificate(certificateId);

    const entity = this.certRepo.create({
      id: certificateId.toString(),
      installationId: installationId.toString(),
      energyAmount: energyAmount.toString(),
      issuedDate: (BigInt(cert.issuedDate) * 1000n).toString(), // Segundos -> Milisegundos
      periodStart: (BigInt(cert.periodStart) * 1000n).toString(),
      periodEnd: (BigInt(cert.periodEnd) * 1000n).toString(),
      status: CertificateStatusEnum.Valid,
      owner: owner.toLowerCase(),
      metadataURI: cert.metadataURI,
      blockNumber: log.blockNumber?.toString() || '0',
      txHash: log.transactionHash || '0x0000000000000000000000000000000000000000',
    });

    await this.certRepo.save(entity);
    this.logger.log(`✓ Certificate #${certificateId} issued — ${energyAmount} kWh`);
  }

  private async handleCertificateRetired(log: ethers.EventLog) {
    const [certificateId] = log.args;
    await this.certRepo.update(
      { id: certificateId.toString() },
      { status: CertificateStatusEnum.Retired },
    );
    this.logger.log(`✓ Certificate #${certificateId} retired`);
  }

  private async handleCertificateRevoked(log: ethers.EventLog) {
    const [certificateId] = log.args;
    await this.certRepo.update(
      { id: certificateId.toString() },
      { status: CertificateStatusEnum.Revoked },
    );
    this.logger.log(`✓ Certificate #${certificateId} revoked`);
  }

  private async handleCertificateTransferred(log: ethers.EventLog) {
    const [certificateId, , to] = log.args;
    await this.certRepo.update(
      { id: certificateId.toString() },
      { owner: to.toLowerCase() },
    );
    this.logger.log(`✓ Certificate #${certificateId} transferred → ${to}`);
  }

  private async handleTradeOrderCreated(log: ethers.EventLog) {
    const [orderId, seller, certificateId, pricePerKwh] = log.args;
    const existing = await this.orderRepo.findOneBy({ id: orderId.toString() });
    if (existing) return;

    const entity = this.orderRepo.create({
      id: orderId.toString(),
      seller: seller.toLowerCase(),
      certificateId: certificateId.toString(),
      pricePerKwh: pricePerKwh.toString(),
      status: OrderStatusEnum.Open,
      createdAtBlock: log.blockNumber?.toString() || '0',
      txHash: log.transactionHash || '0x0000000000000000000000000000000000000000',
    });

    await this.orderRepo.save(entity);
    this.logger.log(`✓ Trade order #${orderId} created by ${seller}`);
  }

  private async handleTradeExecuted(log: ethers.EventLog) {
    const [orderId, buyer, , totalPrice] = log.args;
    await this.orderRepo.update(
      { id: orderId.toString() },
      {
        status: OrderStatusEnum.Filled,
        buyer: buyer.toLowerCase(),
        totalPrice: totalPrice.toString(),
        closedAtBlock: log.blockNumber?.toString() || '0',
      },
    );
    this.logger.log(`✓ Trade #${orderId} executed — buyer: ${buyer}`);
  }

  private async handleTradeOrderCancelled(log: ethers.EventLog) {
    const [orderId] = log.args;
    await this.orderRepo.update(
      { id: orderId.toString() },
      {
        status: OrderStatusEnum.Cancelled,
        closedAtBlock: log.blockNumber?.toString() || '0',
      },
    );
    this.logger.log(`✓ Trade order #${orderId} cancelled`);
  }

  // ─── Estado del indexer ───────────────────────────────────────
  private async getOrCreateState(): Promise<IndexerStateEntity> {
    let state = await this.stateRepo.findOneBy({ key: INDEXER_KEY });
    if (!state) {
      const startBlock = this.config.get<string>('START_BLOCK', '0');
      state = this.stateRepo.create({
        key: INDEXER_KEY,
        lastProcessedBlock: (parseInt(startBlock) - 1).toString(),
      });
      await this.stateRepo.save(state);
    }
    return state;
  }
}
