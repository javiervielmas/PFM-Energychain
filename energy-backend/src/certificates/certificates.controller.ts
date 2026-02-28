import { Controller, Get, Param, Query, NotFoundException, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GreenCertificateEntity, CertificateStatusEnum } from './green-certificate.entity';
import { TradeOrderEntity } from '../orders/trade-order.entity';
import { BlockchainService } from '../blockchain/blockchain.service';

@ApiTags('certificates')
@Controller('certificates')
export class CertificatesController {
  private readonly logger = new Logger(CertificatesController.name);

  constructor(
    @InjectRepository(GreenCertificateEntity)
    private readonly certRepo: Repository<GreenCertificateEntity>,

    @InjectRepository(TradeOrderEntity)
    private readonly orderRepo: Repository<TradeOrderEntity>,

    private readonly blockchain: BlockchainService,
  ) { }

  @Get()
  @ApiOperation({ summary: 'Listar todos los certificados verdes' })
  @ApiQuery({ name: 'status', enum: CertificateStatusEnum, required: false })
  @ApiQuery({ name: 'owner', required: false })
  async findAll(
    @Query('status') status?: CertificateStatusEnum,
    @Query('owner') owner?: string,
  ) {
    this.logger.log(`Fetching certificates with filters: status=${status}, owner=${owner}`);
    const where: any = {};
    if (status) where.status = status;
    if (owner) where.owner = owner.toLowerCase();
    const results = await this.certRepo.find({ where, order: { indexedAt: 'DESC' } });
    this.logger.log(`Found ${results.length} certificates in DB`);
    return results;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener certificado por ID' })
  @ApiParam({ name: 'id', description: 'ID on-chain del certificado' })
  async findOne(@Param('id') id: string) {
    const cert = await this.certRepo.findOneBy({ id });
    if (!cert) throw new NotFoundException(`Certificate #${id} not found`);
    return cert;
  }

  @Get(':id/verify')
  @ApiOperation({ summary: 'Verificar origen renovable del certificado on-chain' })
  async verify(@Param('id') id: string) {
    const isValid = await this.blockchain.contract.verifyRenewableOrigin(id);
    const cert = await this.certRepo.findOneBy({ id });
    return {
      certificateId: id,
      onChainValid: isValid,
      dbStatus: cert?.status ?? null,
      consistent: cert ? (isValid === (cert.status === CertificateStatusEnum.Valid)) : null,
    };
  }

  @Get('stats/retired/:owner')
  @ApiOperation({ summary: 'Obtener total de energía retirada (compensada) por un usuario' })
  async getRetiredStats(@Param('owner') owner: string) {
    const { total } = await this.certRepo
      .createQueryBuilder('cert')
      .select('SUM(cert.energyAmount)', 'total')
      .where('cert.owner = :owner', { owner: owner.toLowerCase() })
      .andWhere('cert.status = :status', { status: CertificateStatusEnum.Retired })
      .getRawOne();

    return {
      owner,
      totalRetiredKwh: total ? Number(total) : 0,
    };
  }

  @Get('history/:owner')
  @ApiOperation({ summary: 'Historial de transacciones (Compras, Ventas, Retiros)' })
  async getHistory(@Param('owner') owner: string) {
    const user = owner.toLowerCase();

    // 1. Compras realizadas por el usuario
    const purchases = await this.orderRepo.find({
      where: { buyer: user },
      order: { closedAtBlock: 'DESC' }
    });

    // 2. Certificados que posee actualmente (o que retiró)
    const certificates = await this.certRepo.find({
      where: { owner: user },
      order: { indexedAt: 'DESC' }
    });

    return {
      owner: user,
      summary: {
        totalPurchases: purchases.length,
        ownedCertificates: certificates.length,
      },
      purchases,
      certificates
    };
  }
}
