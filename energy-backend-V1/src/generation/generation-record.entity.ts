import {
  Entity, PrimaryColumn, Column, CreateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { InstallationEntity } from '../installations/installation.entity';

@Entity('generation_records')
export class GenerationRecordEntity {
  @PrimaryColumn({ type: 'bigint' })
  id: string;

  @Column({ type: 'bigint' })
  installationId: string;

  /** kWh generados en este registro */
  @Column({ type: 'bigint' })
  kwh: string;

  /** Timestamp del bloque (unix seconds) */
  @Column({ type: 'bigint' })
  timestamp: string;

  /** Temperatura × 10 (permite decimales sin float) */
  @Column({ type: 'bigint' })
  temperature: string;

  @Column({ nullable: true })
  weatherConditions: string;

  @Column({ type: 'bigint' })
  blockNumber: string;

  @Column()
  txHash: string;

  @CreateDateColumn()
  indexedAt: Date;

  @ManyToOne(() => InstallationEntity, (i) => i.generationRecords)
  @JoinColumn({ name: 'installationId' })
  installation: InstallationEntity;
}
