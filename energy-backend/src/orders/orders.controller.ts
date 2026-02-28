import { Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TradeOrderEntity, OrderStatusEnum } from './trade-order.entity';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(
    @InjectRepository(TradeOrderEntity)
    private readonly orderRepo: Repository<TradeOrderEntity>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar órdenes del mercado P2P' })
  @ApiQuery({ name: 'status', enum: OrderStatusEnum, required: false })
  @ApiQuery({ name: 'seller', required: false })
  async findAll(
    @Query('status') status?: OrderStatusEnum,
    @Query('seller') seller?: string,
  ) {
    const where: any = {};
    if (status) where.status = status;
    if (seller) where.seller = seller.toLowerCase();
    return this.orderRepo.find({ where, order: { indexedAt: 'DESC' } });
  }

  @Get('active')
  @ApiOperation({ summary: 'Órdenes actualmente abiertas' })
  async getActive() {
    return this.orderRepo.find({
      where: { status: OrderStatusEnum.Open },
      order: { indexedAt: 'DESC' },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener orden por ID' })
  async findOne(@Param('id') id: string) {
    const order = await this.orderRepo.findOneBy({ id });
    if (!order) throw new NotFoundException(`Order #${id} not found`);
    return order;
  }
}
