import { GenerationRecord, GreenCertificate, EnergyToken, Installation } from '../types';

// Genera 30 días de producción solar realista
function generateSolarData(): GenerationRecord[] {
  const records: GenerationRecord[] = [];
  const now = Date.now();
  const DAY = 86400000;
  const HOUR = 3600000;

  for (let day = 29; day >= 0; day--) {
    const dayStart = now - day * DAY;
    const weathers = ['Sunny', 'Partly Cloudy', 'Cloudy', 'Sunny', 'Sunny'];
    const weather = weathers[Math.floor(Math.random() * weathers.length)];
    const cloudFactor = weather === 'Sunny' ? 1 : weather === 'Partly Cloudy' ? 0.65 : 0.3;

    // 24 registros por día (cada hora)
    for (let hour = 0; hour < 24; hour++) {
      let kwh = 0;
      // Curva solar realista
      if (hour >= 6 && hour <= 20) {
        const peak = Math.sin(((hour - 6) / 14) * Math.PI);
        kwh = peak * 45 * cloudFactor * (0.85 + Math.random() * 0.3);
      }
      records.push({
        id: records.length + 1,
        timestamp: dayStart + hour * HOUR,
        kwh: Math.round(kwh * 10) / 10,
        source: 'Solar',
        weather,
        temperature: Math.round((18 + Math.sin((hour / 24) * Math.PI) * 10 + Math.random() * 3) * 10) / 10,
      });
    }
  }
  return records;
}

// Agrupa por día para la gráfica de línea
export function getDailyProduction(records: GenerationRecord[]) {
  const daily: Record<string, number> = {};
  records.forEach((r) => {
    const date = new Date(r.timestamp).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
    daily[date] = (daily[date] || 0) + r.kwh;
  });
  return Object.entries(daily).map(([date, kwh]) => ({
    date,
    kwh: Math.round(kwh * 10) / 10,
  }));
}

export const mockInstallation: Installation = {
  id: 'SOLAR-ES-001',
  name: 'Planta Solar Almócita',
  location: 'Almócita, Almería, España',
  source: 'Solar',
  capacity: 50,
  totalGenerated: 12480.5,
  isActive: true,
};

export const mockGenerationRecords: GenerationRecord[] = generateSolarData();

export const mockCertificates: GreenCertificate[] = [
  {
    id: 'CERT-GREEN-2025-001',
    installationId: 'SOLAR-ES-001',
    installationName: 'Planta Solar Almócita',
    energyAmount: 1240.5,
    issuedDate: Date.now() - 2 * 86400000,
    periodStart: Date.now() - 32 * 86400000,
    periodEnd: Date.now() - 2 * 86400000,
    status: 'Valid',
    owner: '0xA1b2...C3d4',
    txHash: '0x9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    standard: 'I-REC',
  },
  {
    id: 'CERT-GREEN-2025-002',
    installationId: 'SOLAR-ES-001',
    installationName: 'Planta Solar Almócita',
    energyAmount: 980.0,
    issuedDate: Date.now() - 35 * 86400000,
    periodStart: Date.now() - 65 * 86400000,
    periodEnd: Date.now() - 35 * 86400000,
    status: 'Retired',
    owner: '0xB5c6...D7e8',
    txHash: '0xabc123def456789abcdef0123456789abcdef0123456789abcdef0123456789ab',
    standard: 'I-REC',
  },
  {
    id: 'CERT-GREEN-2025-003',
    installationId: 'SOLAR-ES-001',
    installationName: 'Planta Solar Almócita',
    energyAmount: 1560.8,
    issuedDate: Date.now() - 68 * 86400000,
    periodStart: Date.now() - 98 * 86400000,
    periodEnd: Date.now() - 68 * 86400000,
    status: 'Valid',
    owner: '0xA1b2...C3d4',
    txHash: '0xdeadbeef1234567890abcdef1234567890abcdef1234567890abcdef12345678',
    standard: 'GO',
  },
  {
    id: 'CERT-GREEN-2024-012',
    installationId: 'SOLAR-ES-001',
    installationName: 'Planta Solar Almócita',
    energyAmount: 2100.3,
    issuedDate: Date.now() - 100 * 86400000,
    periodStart: Date.now() - 130 * 86400000,
    periodEnd: Date.now() - 100 * 86400000,
    status: 'Retired',
    owner: '0xC9d0...E1f2',
    txHash: '0xcafe1234567890abcdef1234567890abcdef1234567890abcdef1234567890ab',
    standard: 'REC',
  },
  {
    id: 'CERT-GREEN-2024-011',
    installationId: 'SOLAR-ES-001',
    installationName: 'Planta Solar Almócita',
    energyAmount: 890.2,
    issuedDate: Date.now() - 135 * 86400000,
    periodStart: Date.now() - 165 * 86400000,
    periodEnd: Date.now() - 135 * 86400000,
    status: 'Revoked',
    owner: '0xD3e4...F5a6',
    txHash: '0xbabe9876543210fedcba9876543210fedcba9876543210fedcba9876543210fe',
    standard: 'I-REC',
  },
];

export const mockEnergyToken: EnergyToken = {
  balance: 4823.6,
  totalMinted: 12480.5,
  totalTransferred: 7656.9,
  lastUpdated: Date.now() - 3600000,
};
