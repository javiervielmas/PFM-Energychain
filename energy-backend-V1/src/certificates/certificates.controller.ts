import { Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GreenCertificateEntity, CertificateStatusEnum } from './green-certificate.entity';
import { BlockchainService } from '../blockchain/blockchain.service';

@ApiTags('certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(
    @InjectRepository(GreenCertificateEntity)
    private readonly certRepo: Repository<GreenCertificateEntity>,

    private readonly blockchain: BlockchainService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar todos los certificados verdes' })
  @ApiQuery({ name: 'status', enum: CertificateStatusEnum, required: false })
  @ApiQuery({ name: 'owner', required: false })
  async findAll(
    @Query('status') status?: CertificateStatusEnum,
    @Query('owner') owner?: string,
  ) {
    const where: any = {};
    if (status) where.status = status;
    if (owner)  where.owner  = owner.toLowerCase();
    return this.certRepo.find({ where, order: { indexedAt: 'DESC' } });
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
    const cert    = await this.certRepo.findOneBy({ id });
    return {
      certificateId: id,
      onChainValid:  isValid,
      dbStatus:      cert?.status ?? null,
      consistent:    cert ? (isValid === (cert.status === CertificateStatusEnum.Valid)) : null,
    };
  }
}
