import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { TradeOrder, GreenCertificate, AsyncState } from '../types';

const POLL_INTERVAL = 10_000;

const idle    = <T,>(): AsyncState<T>                          => ({ data: null,  state: 'idle',    error: null });
const loading = <T,>(prev: AsyncState<T>): AsyncState<T>      => ({ ...prev,     state: 'loading', error: null });
const success = <T,>(data: T): AsyncState<T>                  => ({ data,        state: 'success', error: null });
const failure = <T,>(prev: AsyncState<T>, e: string): AsyncState<T> => ({ ...prev, state: 'error', error: e });

export type MarketAction = 'idle' | 'buying' | 'cancelling' | 'success' | 'error';

export interface MarketActionState {
  status: MarketAction;
  orderId: string | null;
  message: string | null;
}

export function useMarket() {
  const [orders,       setOrders]       = useState<AsyncState<TradeOrder[]>>(idle());
  const [certificates, setCertificates] = useState<AsyncState<GreenCertificate[]>>(idle());
  const [lastFetched,  setLastFetched]  = useState<Date | null>(null);
  const [actionState,  setActionState]  = useState<MarketActionState>({ status: 'idle', orderId: null, message: null });

  const fetchAll = useCallback(async () => {
    setOrders(prev      => loading(prev));
    setCertificates(prev => loading(prev));

    await Promise.allSettled([
      api.orders.active()
        .then(d  => setOrders(success(d)))
        .catch(e => setOrders(prev => failure(prev, e.message))),

      api.certificates.list()
        .then(d  => setCertificates(success(d)))
        .catch(e => setCertificates(prev => failure(prev, e.message))),
    ]);

    setLastFetched(new Date());
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => {
    const t = setInterval(fetchAll, POLL_INTERVAL);
    return () => clearInterval(t);
  }, [fetchAll]);

  /** Simula ejecutar una compra — en producción firmaría la tx con MetaMask */
  const executeBuy = useCallback(async (orderId: string) => {
    setActionState({ status: 'buying', orderId, message: null });
    try {
      // Aquí iría: await contract.executeTrade(orderId, { value: totalPrice })
      // Por ahora simulamos el delay de una tx
      await new Promise(r => setTimeout(r, 2000));
      setActionState({ status: 'success', orderId, message: `Orden #${orderId} ejecutada correctamente` });
      setTimeout(() => {
        setActionState({ status: 'idle', orderId: null, message: null });
        fetchAll();
      }, 3000);
    } catch (e: any) {
      setActionState({ status: 'error', orderId, message: e.message ?? 'Error al ejecutar la compra' });
    }
  }, [fetchAll]);

  /** Simula cancelar una orden propia */
  const cancelOrder = useCallback(async (orderId: string) => {
    setActionState({ status: 'cancelling', orderId, message: null });
    try {
      await new Promise(r => setTimeout(r, 1500));
      setActionState({ status: 'success', orderId, message: `Orden #${orderId} cancelada` });
      setTimeout(() => {
        setActionState({ status: 'idle', orderId: null, message: null });
        fetchAll();
      }, 3000);
    } catch (e: any) {
      setActionState({ status: 'error', orderId, message: e.message ?? 'Error al cancelar' });
    }
  }, [fetchAll]);

  const clearAction = () => setActionState({ status: 'idle', orderId: null, message: null });

  // Certificados indexados por ID para lookup rápido
  const certMap = (certificates.data ?? []).reduce<Record<string, GreenCertificate>>((acc, c) => {
    acc[c.id] = c;
    return acc;
  }, {});

  const isLoading = orders.state === 'loading' && orders.data === null;

  return {
    orders, certificates, certMap,
    lastFetched, isLoading,
    actionState, executeBuy, cancelOrder, clearAction,
    refetch: fetchAll,
  };
}
