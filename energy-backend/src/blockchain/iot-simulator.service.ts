import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { BlockchainService } from './blockchain.service';

/**
 * Simula un sensor IoT que:
 * 1. Registra producción solar cada minuto (recordGeneration)
 * 2. Emite un certificado verde cada 5 minutos con la energía acumulada
 * 3. Crea una orden de venta P2P automáticamente tras emitir el certificado
 */
@Injectable()
export class IotSimulatorService implements OnModuleInit {
  private readonly logger = new Logger(IotSimulatorService.name);

  private installationId: number;
  private accumulatedKwh = 0;   // kWh acumulados desde el último certificado
  private certCounter = 0;   // para calcular periodos sin solapamiento
  private isProcessing = false;

  constructor(
    private readonly blockchain: BlockchainService,
    private readonly config: ConfigService,
  ) { }

  onModuleInit() {
    this.installationId = parseInt(this.config.get('IOT_INSTALLATION_ID', '1'));
    this.logger.log(`IoT Simulator ready — installation #${this.installationId}`);
    this.logger.log('  • Generation:   every 10 seconds (DEMO MODE)');
    this.logger.log('  • Certificate:  every 5 minutes (if kWh > 0)');
    this.logger.log('  • Trade order:  auto-created after each certificate');

    // Generar el primer dato inmediatamente (3s delay para asegurar conexión)
    setTimeout(() => {
      this.logger.log('🚀 Triggering initial generation for DEMO...');
      this.recordSolarGeneration();
    }, 3000);
  }

  // ─── 1. Registro de generación cada minuto ─────────────────────
  @Cron('*/10 * * * * *')
  async recordSolarGeneration() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      const kwh = this.calculateSolarOutput();
      const temperature = this.generateTemperature();
      const weather = this.getWeatherCondition();

      if (kwh === 0) {
        this.logger.debug('Night time — no solar generation');
        return;
      }

      this.logger.log(`IoT → Generation: ${kwh} kWh (${weather}, ${(temperature / 10).toFixed(1)}°C)`);

      const nonce = await this.getNonce();
      const tx = await this.blockchain.contract.recordGeneration(
        this.installationId, kwh, temperature, weather, { nonce }
      );
      const receipt = await tx.wait();
      this.accumulatedKwh += kwh;

      this.logger.log(`  ✓ tx: ${receipt.hash.slice(0, 16)}… block #${receipt.blockNumber} | accumulated: ${this.accumulatedKwh} kWh`);
    } catch (err) {
      this.logger.error('Generation failed:', err instanceof Error ? err.message : err);
    } finally {
      this.isProcessing = false;
    }
  }

  // ─── 2. Emitir certificado verde cada 5 minutos ─────────────────
  @Cron('*/30 * * * * *') // Cada 30 segundos para pruebas rápidas
  async issueCertificate() {
    if (this.isProcessing) return;

    if (this.accumulatedKwh <= 0) {
      this.logger.debug('No accumulated kWh — skipping certificate');
      return;
    }

    this.isProcessing = true;

    try {
      const kwh = this.accumulatedKwh;
      const now = Math.floor(Date.now() / 1000);
      const periodEnd = now;
      const periodStart = now - 5 * 60; // últimos 5 minutos

      this.logger.log(`IoT → Certificate: ${kwh} kWh (period: last 5 min)`);

      const nonce = await this.getNonce();
      const tx = await this.blockchain.contract.issueGreenCertificate(
        this.installationId,
        kwh,
        periodStart,
        periodEnd,
        `ipfs://energychain/cert-${this.certCounter + 1}`,
        { nonce }
      );
      const receipt = await tx.wait();
      this.certCounter++;

      // Leer el ID del certificado recién emitido (nextCertificateId - 1)
      const certId = await this.blockchain.contract.nextCertificateId();
      const newCertId = Number(certId) - 1;

      this.logger.log(`  ✓ Certificate #${newCertId} issued — tx: ${receipt.hash.slice(0, 16)}… block #${receipt.blockNumber}`);

      // Resetear acumulador
      this.accumulatedKwh = 0;

      // Crear orden de venta automáticamente
      await this.createTradeOrder(newCertId, kwh, nonce + 1);

    } catch (err) {
      this.logger.error('Certificate issuance failed:', err instanceof Error ? err.message : err);
    } finally {
      this.isProcessing = false;
    }
  }

  // ─── 3. Crear orden de venta P2P ───────────────────────────────
  private async createTradeOrder(certId: number, kwh: number, explicitNonce?: number) {
    try {
      // Precio: 0.0001 ETH por kWh (1e14 wei) con variación aleatoria ±20%
      const basePrice = 100_000_000_000_000n; // 1e14 wei = 0.0001 ETH
      const variation = BigInt(Math.round((0.8 + Math.random() * 0.4) * 100));
      const pricePerKwh = (basePrice * variation) / 100n;

      this.logger.log(`IoT → Trade order: cert #${certId} @ ${(Number(pricePerKwh) / 1e18).toFixed(6)} ETH/kWh`);

      const nonce = explicitNonce ?? await this.getNonce();
      const tx = await this.blockchain.contract.createTradeOrder(certId, pricePerKwh, { nonce });
      const receipt = await tx.wait();

      const orderId = await this.blockchain.contract.nextOrderId();
      const newOrderId = Number(orderId) - 1;

      this.logger.log(`  ✓ Order #${newOrderId} created — total: ${(Number(pricePerKwh) * kwh / 1e18).toFixed(4)} ETH`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : JSON.stringify(err);
      this.logger.error(`Trade order failed for cert #${certId}: ${msg}`);
    }
  }

  // ─── Helpers ───────────────────────────────────────────────────

  private async getNonce(): Promise<number> {
    return this.blockchain.provider.getTransactionCount(
      this.blockchain.signer.address,
      'pending'
    );
  }

  private calculateSolarOutput(): number {
    const now = new Date();
    let hour = now.getHours() + now.getMinutes() / 60;

    // DEMO: Si es de noche, simular hora diurna para que siempre haya datos
    if (hour < 6 || hour >= 20) {
      // Ciclo de 14 minutos que simula un día completo (6:00 a 20:00)
      hour = 6 + (now.getMinutes() % 14) + (now.getSeconds() / 60);
    }

    if (hour < 6 || hour >= 20) return 0;

    const normalized = (hour - 6) / 14;
    const curve = Math.sin(normalized * Math.PI);
    const noise = 0.85 + Math.random() * 0.3;

    // Asegurar al menos 1 kWh en horas de sol para que el gráfico tenga datos
    const kwh = Math.round(curve * 50 * noise);
    return kwh === 0 ? 1 : kwh;
  }

  private generateTemperature(): number {
    const hour = new Date().getHours();
    const base = 15 + 12 * Math.sin(((hour - 6) / 24) * Math.PI);
    const noise = (Math.random() - 0.5) * 4;
    return Math.round((base + noise) * 10);
  }

  private getWeatherCondition(): string {
    const w = ['Soleado', 'Soleado', 'Soleado', 'Parcialmente nublado', 'Nublado'];
    return w[Math.floor(Math.random() * w.length)];
  }
}
