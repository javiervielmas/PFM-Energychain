import { Controller, Get, Param, ParseIntPipe, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InstallationEntity } from './installation.entity';
import { GenerationRecordEntity } from '../generation/generation-record.entity';

@ApiTags('installations')
@Controller('installations')
export class InstallationsController {
  constructor(
    @InjectRepository(InstallationEntity)
    private readonly installationRepo: Repository<InstallationEntity>,

    @InjectRepository(GenerationRecordEntity)
    private readonly generationRepo: Repository<GenerationRecordEntity>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar todas las instalaciones indexadas' })
  async findAll() {
    return this.installationRepo.find({ order: { createdAt: 'DESC' } });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener instalación por ID on-chain' })
  @ApiParam({ name: 'id', description: 'ID on-chain de la instalación' })
  async findOne(@Param('id') id: string) {
    const inst = await this.installationRepo.findOneBy({ id });
    if (!inst) throw new NotFoundException(`Installation #${id} not found`);
    return inst;
  }

  @Get(':id/records')
  @ApiOperation({ summary: 'Registros de generación de una instalación' })
  async getRecords(
    @Param('id') id: string,
  ) {
    return this.generationRepo.find({
      where: { installationId: id },
      order: { timestamp: 'DESC' },
      take: 100,
    });
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Estadísticas de producción de una instalación' })
  async getStats(@Param('id') id: string) {
    const inst = await this.installationRepo.findOneBy({ id });
    if (!inst) throw new NotFoundException(`Installation #${id} not found`);

    // Producción de las últimas 24h
    const oneDayAgo = Math.floor(Date.now() / 1000) - 86400;
    const last24h = await this.generationRepo
      .createQueryBuilder('r')
      .select('SUM(CAST(r.kwh AS bigint))', 'total')
      .where('r.installationId = :id', { id })
      .andWhere('CAST(r.timestamp AS bigint) >= :from', { from: oneDayAgo })
      .getRawOne();

    // Producción de los últimos 30 días agrupada por día
    const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 86400;
    const dailyProduction = await this.generationRepo
      .createQueryBuilder('r')
      .select("to_timestamp(CAST(r.timestamp AS bigint))::date", 'date')
      .addSelect('SUM(CAST(r.kwh AS bigint))', 'kwh')
      .where('r.installationId = :id', { id })
      .andWhere('CAST(r.timestamp AS bigint) >= :from', { from: thirtyDaysAgo })
      .groupBy('date')
      .orderBy('date', 'ASC')
      .getRawMany();

    return {
      installationId: id,
      totalGeneratedAllTime: inst.totalGenerated,
      last24hKwh: last24h?.total ?? '0',
      co2AvoidedKg: Math.round(Number(inst.totalGenerated) * 0.233),
      dailyProduction,
    };
  }
}
