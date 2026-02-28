import {
  Installation, GenerationRecord, GreenCertificate,
  TradeOrder, InstallationStats, CertificateStatus,
} from '../types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// ─── Installations ────────────────────────────────────────────────────────────

export const api = {
  installations: {
    list: ()                    => get<Installation[]>('/installations'),
    get: (id: string)           => get<Installation>(`/installations/${id}`),
    records: (id: string)       => get<GenerationRecord[]>(`/installations/${id}/records`),
    stats: (id: string)         => get<InstallationStats>(`/installations/${id}/stats`),
  },

  // ─── Certificates ───────────────────────────────────────────────────────────
  certificates: {
    list: (status?: CertificateStatus) =>
      get<GreenCertificate[]>(`/certificates${status ? `?status=${status}` : ''}`),
    get: (id: string) => get<GreenCertificate>(`/certificates/${id}`),
    verify: (id: string) =>
      get<{ certificateId: string; onChainValid: boolean; dbStatus: string; consistent: boolean }>(
        `/certificates/${id}/verify`,
      ),
  },

  // ─── Orders ─────────────────────────────────────────────────────────────────
  orders: {
    list: ()          => get<TradeOrder[]>('/orders'),
    active: ()        => get<TradeOrder[]>('/orders/active'),
    get: (id: string) => get<TradeOrder>(`/orders/${id}`),
  },
};
