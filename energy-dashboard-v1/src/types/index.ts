export type EnergySource = 'Solar' | 'Wind' | 'Hydro' | 'Biomass' | 'Geothermal';

export type CertificateStatus = 'Valid' | 'Retired' | 'Revoked';

export interface GenerationRecord {
  id: number;
  timestamp: number;
  kwh: number;
  source: EnergySource;
  weather: string;
  temperature: number;
}

export interface GreenCertificate {
  id: string;
  installationId: string;
  installationName: string;
  energyAmount: number;
  issuedDate: number;
  periodStart: number;
  periodEnd: number;
  status: CertificateStatus;
  owner: string;
  txHash: string;
  standard: 'I-REC' | 'GO' | 'REC';
}

export interface EnergyToken {
  balance: number;
  totalMinted: number;
  totalTransferred: number;
  lastUpdated: number;
}

export interface Installation {
  id: string;
  name: string;
  location: string;
  source: EnergySource;
  capacity: number;
  totalGenerated: number;
  isActive: boolean;
}
