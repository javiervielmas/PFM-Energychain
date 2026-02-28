import {
  Entity, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany,
} from 'typeorm';
import { GenerationRecordEntity } from '../generation/generation-record.entity';
import { GreenCertificateEntity } from '../certificates/green-certificate.entity';

export enum EnergySourceEnum {
  Solar      = 'Solar',
  Wind       = 'Wind',
  Hydro      = 'Hydro',
  Biomass    = 'Biomass',
  Geothermal = 'Geothermal',
}

@Entity('installations')
export class InstallationEntity {
  /** ID on-chain de la instalación */
  @PrimaryColumn({ type: 'bigint' })
  id: string;

  @Column()
  owner: string;

  @Column()
  name: string;

  @Column()
  location: string;

  @Column({ type: 'enum', enum: EnergySourceEnum })
  energySource: EnergySourceEnum;

  /** Capacidad en kW */
  @Column({ type: 'bigint' })
  capacity: string;

  @Column({ type: 'bigint', default: '0' })
  totalGenerated: string;

  @Column({ default: true })
  isActive: boolean;

  /** Timestamp del bloque en que fue registrada */
  @Column({ type: 'bigint' })
  dateRegistered: string;

  /** Número del bloque en que se emitió el evento */
  @Column({ type: 'bigint' })
  blockNumber: string;

  /** Hash de la transacción de registro */
  @Column()
  txHash: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => GenerationRecordEntity, (r) => r.installation)
  generationRecords: GenerationRecordEntity[];

  @OneToMany(() => GreenCertificateEntity, (c) => c.installation)
  certificates: GreenCertificateEntity[];
}
