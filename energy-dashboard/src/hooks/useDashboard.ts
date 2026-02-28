import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../api/client';
import {
  Installation, GenerationRecord, GreenCertificate,
  InstallationStats, AsyncState,
} from '../types';

const POLL_INTERVAL = 10_000; // 10 segundos

const idle    = <T,>(): AsyncState<T>                               => ({ data: null, state: 'idle',    error: null });
const success = <T,>(data: T): AsyncState<T>                       => ({ data,       state: 'success', error: null });
const failure = <T,>(prev: AsyncState<T>, err: string): AsyncState<T> => ({ ...prev,  state: 'error',   error: err });

export function useDashboard(installationId: string) {
  const [installation, setInstallation] = useState<AsyncState<Installation>>(idle());
  const [records,      setRecords]      = useState<AsyncState<GenerationRecord[]>>(idle());
  const [stats,        setStats]        = useState<AsyncState<InstallationStats>>(idle());
  const [certificates, setCertificates] = useState<AsyncState<GreenCertificate[]>>(idle());
  const [lastFetched,  setLastFetched]  = useState<Date | null>(null);
  const [tick,         setTick]         = useState(0); // fuerza re-fetch

  // Guardar installationId en ref para usarlo dentro del intervalo sin re-crear el efecto
  const idRef = useRef(installationId);
  idRef.current = installationId;

  const fetchAll = useCallback(async () => {
    const id = idRef.current;

    const [instRes, recsRes, statsRes, certsRes] = await Promise.allSettled([
      api.installations.get(id),
      api.installations.records(id),
      api.installations.stats(id),
      api.certificates.list(),
    ]);

    if (instRes.status  === 'fulfilled') setInstallation(success(instRes.value));
    else setInstallation(prev => failure(prev, instRes.reason?.message ?? 'Error'));

    if (recsRes.status  === 'fulfilled') setRecords(success(recsRes.value));
    else setRecords(prev => failure(prev, recsRes.reason?.message ?? 'Error'));

    if (statsRes.status === 'fulfilled') setStats(success(statsRes.value));
    else setStats(prev => failure(prev, statsRes.reason?.message ?? 'Error'));

    if (certsRes.status === 'fulfilled') setCertificates(success(certsRes.value));
    else setCertificates(prev => failure(prev, certsRes.reason?.message ?? 'Error'));

    setLastFetched(new Date());
  }, []); // sin dependencias — usa idRef internamente

  // Carga inicial + cada vez que tick cambia (polling manual)
  useEffect(() => {
    fetchAll();
  }, [fetchAll, tick]);

  // Intervalo que incrementa tick cada 10s → dispara el efecto anterior
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), POLL_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  const isLoading = installation.state === 'idle' || (installation.state === 'loading' && installation.data === null);
  const hasError  = installation.state === 'error' && installation.data === null;

  const refetch = () => {
    setTick(t => t + 1);
  };

  return { installation, records, stats, certificates, lastFetched, isLoading, hasError, refetch };
}
