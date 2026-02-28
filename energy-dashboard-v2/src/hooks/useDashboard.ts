import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import {
  Installation, GenerationRecord, GreenCertificate,
  InstallationStats, AsyncState,
} from '../types';

const POLL_INTERVAL = 15_000; // refresco cada 15s

export interface DashboardData {
  installation: AsyncState<Installation>;
  records: AsyncState<GenerationRecord[]>;
  stats: AsyncState<InstallationStats>;
  certificates: AsyncState<GreenCertificate[]>;
  lastFetched: Date | null;
}

const idle = <T>(): AsyncState<T> => ({ data: null, state: 'idle', error: null });
const loading = <T>(prev: AsyncState<T>): AsyncState<T> => ({ ...prev, state: 'loading', error: null });
const success = <T>(data: T): AsyncState<T> => ({ data, state: 'success', error: null });
const failure = <T>(prev: AsyncState<T>, err: string): AsyncState<T> => ({ ...prev, state: 'error', error: err });

/**
 * Hook principal del dashboard.
 * Recibe el ID de la instalación activa y refresca los datos cada 15 segundos.
 * Mantiene los datos anteriores visibles mientras recarga (no muestra spinners agresivos).
 */
export function useDashboard(installationId: string) {
  const [installation, setInstallation] = useState<AsyncState<Installation>>(idle());
  const [records, setRecords]           = useState<AsyncState<GenerationRecord[]>>(idle());
  const [stats, setStats]               = useState<AsyncState<InstallationStats>>(idle());
  const [certificates, setCertificates] = useState<AsyncState<GreenCertificate[]>>(idle());
  const [lastFetched, setLastFetched]   = useState<Date | null>(null);

  const fetchAll = useCallback(async () => {
    // Ponemos estado loading sin borrar datos anteriores
    setInstallation(prev => loading(prev));
    setRecords(prev => loading(prev));
    setStats(prev => loading(prev));
    setCertificates(prev => loading(prev));

    await Promise.allSettled([
      api.installations.get(installationId)
        .then(d  => setInstallation(success(d)))
        .catch(e => setInstallation(prev => failure(prev, e.message))),

      api.installations.records(installationId)
        .then(d  => setRecords(success(d)))
        .catch(e => setRecords(prev => failure(prev, e.message))),

      api.installations.stats(installationId)
        .then(d  => setStats(success(d)))
        .catch(e => setStats(prev => failure(prev, e.message))),

      api.certificates.list()
        .then(d  => setCertificates(success(d)))
        .catch(e => setCertificates(prev => failure(prev, e.message))),
    ]);

    setLastFetched(new Date());
  }, [installationId]);

  // Carga inicial
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Polling cada 15s
  useEffect(() => {
    const timer = setInterval(fetchAll, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [fetchAll]);

  const isLoading = [installation, records, stats, certificates]
    .some(s => s.state === 'loading' && s.data === null);

  const hasError = [installation, records, stats, certificates]
    .every(s => s.state === 'error');

  return { installation, records, stats, certificates, lastFetched, isLoading, hasError, refetch: fetchAll };
}
