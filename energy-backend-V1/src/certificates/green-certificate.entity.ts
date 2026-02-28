import {
  Entity, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { InstallationEntity } from '../installations/installation.entity';

export enum CertificateStatusEnum {
  Valid   = 'Valid',
  Retired = 'Retired',
  Revoked = 'Revoked',
}

@Entity('green_certificates')
export class GreenCertificateEntity {
  @PrimaryColumn({ type: 'bigint' })
  id: string;

  @Column({ type: 'bigint' })
  installationId: string;

  @Column({ type: 'bigint' })
  energyAmount: string;

  @Column({ type: 'bigint' })
  issuedDate: string;

  @Column({ type: 'bigint' })
  periodStart: string;

  @Column({ type: 'bigint' })
  periodEnd: string;

  @Column({
    type: 'enum',
    enum: CertificateStatusEnum,
    default: CertificateStatusEnum.Valid,
  })
  status: CertificateStatusEnum;

  @Column()
  owner: string;

  @Column({ nullable: true })
  metadataURI: string;

  @Column({ type: 'bigint' })
  blockNumber: string;

  @Column()
  txHash: string;

  @CreateDateColumn()
  indexedAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => InstallationEntity, (i) => i.certificates)
  @JoinColumn({ name: 'installationId' })
  installation: InstallationEntity;
}
