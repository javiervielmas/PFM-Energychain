// ─── Tipos que vienen del backend (strings porque son bigint on-chain) ────────

export type EnergySource = 'Solar' | 'Wind' | 'Hydro' | 'Biomass' | 'Geothermal';
export type CertificateStatus = 'Valid' | 'Retired' | 'Revoked';
export type OrderStatus = 'Open' | 'Filled' | 'Cancelled';

export interface Installation {
  id: string;
  owner: string;
  name: string;
  location: string;
  energySource: EnergySource;
  capacity: string;
  totalGenerated: string;
  isActive: boolean;
  dateRegistered: string;
  blockNumber: string;
  txHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenerationRecord {
  id: string;
  installationId: string;
  kwh: string;
  timestamp: string;
  temperature: string;
  weatherConditions: string;
  blockNumber: string;
  txHash: string;
  indexedAt: string;
}

export interface GreenCertificate {
  id: string;
  installationId: string;
  energyAmount: string;
  issuedDate: string;
  periodStart: string;
  periodEnd: string;
  status: CertificateStatus;
  owner: string;
  metadataURI: string;
  blockNumber: string;
  txHash: string;
  indexedAt: string;
  updatedAt: string;
}

export interface TradeOrder {
  id: string;
  seller: string;
  buyer: string | null;
  certificateId: string;
  pricePerKwh: string;
  totalPrice: string | null;
  status: OrderStatus;
  createdAtBlock: string;
  closedAtBlock: string | null;
  txHash: string;
  indexedAt: string;
}

export interface InstallationStats {
  installationId: string;
  totalGeneratedAllTime: string;
  last24hKwh: string;
  co2AvoidedKg: number;
  dailyProduction: { date: string; kwh: string }[];
}

export type LoadState = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncState<T> {
  data: T | null;
  state: LoadState;
  error: string | null;
}
