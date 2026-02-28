import {
  Entity, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn,
} from 'typeorm';

export enum OrderStatusEnum {
  Open      = 'Open',
  Filled    = 'Filled',
  Cancelled = 'Cancelled',
}

@Entity('trade_orders')
export class TradeOrderEntity {
  @PrimaryColumn({ type: 'bigint' })
  id: string;

  @Column()
  seller: string;

  @Column({ nullable: true })
  buyer: string;

  @Column({ type: 'bigint' })
  certificateId: string;

  @Column({ type: 'bigint' })
  pricePerKwh: string;

  /** Precio total pagado (en wei), sólo si status = Filled */
  @Column({ type: 'bigint', nullable: true })
  totalPrice: string;

  @Column({
    type: 'enum',
    enum: OrderStatusEnum,
    default: OrderStatusEnum.Open,
  })
  status: OrderStatusEnum;

  @Column({ type: 'bigint' })
  createdAtBlock: string;

  @Column({ type: 'bigint', nullable: true })
  closedAtBlock: string;

  @Column()
  txHash: string;

  @CreateDateColumn()
  indexedAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
