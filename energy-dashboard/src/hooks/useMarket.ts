import { useState, useEffect, useRef, useCallback } from 'react';
import { ethers } from 'ethers';
import { api } from '../api/client';
import { TradeOrder, GreenCertificate, AsyncState } from '../types';

const POLL_INTERVAL = 8_000; // 8 segundos

const idle    = <T,>(): AsyncState<T>                               => ({ data: null, state: 'idle',    error: null });
const success = <T,>(data: T): AsyncState<T>                       => ({ data,       state: 'success', error: null });
const failure = <T,>(prev: AsyncState<T>, e: string): AsyncState<T> => ({ ...prev,   state: 'error',   error: e   });

export type MarketAction = 'idle' | 'buying' | 'cancelling' | 'success' | 'error';

export interface MarketActionState {
  status:  MarketAction;
  orderId: string | null;
  txHash:  string | null;
  message: string | null;
}

interface UseMarketOptions {
  getContract: () => Promise<ethers.Contract>;
  walletReady: boolean;
}

export function useMarket({ getContract, walletReady }: UseMarketOptions) {
  const [orders,       setOrders]       = useState<AsyncState<TradeOrder[]>>(idle());
  const [certificates, setCertificates] = useState<AsyncState<GreenCertificate[]>>(idle());
  const [lastFetched,  setLastFetched]  = useState<Date | null>(null);
  const [tick,         setTick]         = useState(0);
  const [actionState,  setActionState]  = useState<MarketActionState>({
    status: 'idle', orderId: null, txHash: null, message: null,
  });

  const fetchAll = useCallback(async () => {
    const [ordersRes, certsRes] = await Promise.allSettled([
      api.orders.active(),
      api.certificates.list(),
    ]);

    if (ordersRes.status === 'fulfilled') setOrders(success(ordersRes.value));
    else setOrders(prev => failure(prev, ordersRes.reason?.message ?? 'Error'));

    if (certsRes.status === 'fulfilled') setCertificates(success(certsRes.value));
    else setCertificates(prev => failure(prev, certsRes.reason?.message ?? 'Error'));

    setLastFetched(new Date());
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll, tick]);
  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), POLL_INTERVAL);
    return () => clearInterval(t);
  }, []);

  // ─── Compra real con MetaMask ──────────────────────────────────
  const executeBuy = useCallback(async (order: TradeOrder, cert: GreenCertificate) => {
    if (!walletReady) {
      setActionState({ status: 'error', orderId: order.id, txHash: null, message: 'Conecta MetaMask primero' });
      return;
    }
    setActionState({ status: 'buying', orderId: order.id, txHash: null, message: null });
    try {
      const contract   = await getContract();
      const totalPrice = BigInt(cert.energyAmount) * BigInt(order.pricePerKwh);
      const tx         = await contract.executeTrade(order.id, { value: totalPrice });
      setActionState({ status: 'buying', orderId: order.id, txHash: tx.hash, message: 'Esperando confirmación…' });
      const receipt = await tx.wait();
      setActionState({ status: 'success', orderId: order.id, txHash: receipt.hash, message: `✓ Compra confirmada · Bloque #${receipt.blockNumber}` });
      setTimeout(() => { setActionState({ status: 'idle', orderId: null, txHash: null, message: null }); setTick(n => n + 1); }, 4000);
    } catch (err: any) {
      let msg = 'Error al ejecutar la compra';
      if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') msg = 'Transacción rechazada por el usuario';
      else if (err?.code === 'INSUFFICIENT_FUNDS') msg = 'Fondos insuficientes en la wallet';
      else if (err?.reason)  msg = err.reason;
      else if (err?.message) msg = err.message.slice(0, 120);
      setActionState({ status: 'error', orderId: order.id, txHash: null, message: msg });
    }
  }, [walletReady, getContract]);

  // ─── Cancelar orden real con MetaMask ─────────────────────────
  const cancelOrder = useCallback(async (orderId: string) => {
    if (!walletReady) {
      setActionState({ status: 'error', orderId, txHash: null, message: 'Conecta MetaMask primero' });
      return;
    }
    setActionState({ status: 'cancelling', orderId, txHash: null, message: null });
    try {
      const contract = await getContract();
      const tx       = await contract.cancelTradeOrder(orderId);
      setActionState({ status: 'cancelling', orderId, txHash: tx.hash, message: 'Cancelando…' });
      const receipt  = await tx.wait();
      setActionState({ status: 'success', orderId, txHash: receipt.hash, message: `✓ Orden #${orderId} cancelada · Bloque #${receipt.blockNumber}` });
      setTimeout(() => { setActionState({ status: 'idle', orderId: null, txHash: null, message: null }); setTick(n => n + 1); }, 4000);
    } catch (err: any) {
      let msg = 'Error al cancelar';
      if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') msg = 'Transacción rechazada';
      else if (err?.reason)  msg = err.reason;
      else if (err?.message) msg = err.message.slice(0, 120);
      setActionState({ status: 'error', orderId, txHash: null, message: msg });
    }
  }, [walletReady, getContract]);

  const clearAction = () => setActionState({ status: 'idle', orderId: null, txHash: null, message: null });

  const certMap = (certificates.data ?? []).reduce<Record<string, GreenCertificate>>((acc, c) => {
    acc[c.id] = c;
    return acc;
  }, {});

  const isLoading = orders.state === 'idle' || (orders.state === 'loading' && orders.data === null);

  return {
    orders, certificates, certMap,
    lastFetched, isLoading,
    actionState, executeBuy, cancelOrder, clearAction,
    refetch: () => setTick(n => n + 1),
  };
}
