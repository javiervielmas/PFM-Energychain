import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity('indexer_state')
export class IndexerStateEntity {
  /** Clave única para identificar el indexer (p.ej. "main") */
  @PrimaryColumn()
  key: string;

  /** Último bloque procesado correctamente */
  @Column({ type: 'bigint', default: '0' })
  lastProcessedBlock: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
