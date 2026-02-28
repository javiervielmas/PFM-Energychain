import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { api } from '../api/client';
import { TradeOrder, GreenCertificate, AsyncState } from '../types';

const POLL_INTERVAL = 10_000;

const idle    = <T,>(): AsyncState<T>                               => ({ data: null, state: 'idle',    error: null });
const loading = <T,>(prev: AsyncState<T>): AsyncState<T>           => ({ ...prev,    state: 'loading', error: null });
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
  /** Función que devuelve el contrato con signer de MetaMask */
  getContract: () => Promise<ethers.Contract>;
  /** Si la wallet está conectada y en la red correcta */
  walletReady: boolean;
}

export function useMarket({ getContract, walletReady }: UseMarketOptions) {
  const [orders,       setOrders]       = useState<AsyncState<TradeOrder[]>>(idle());
  const [certificates, setCertificates] = useState<AsyncState<GreenCertificate[]>>(idle());
  const [lastFetched,  setLastFetched]  = useState<Date | null>(null);
  const [actionState,  setActionState]  = useState<MarketActionState>({
    status: 'idle', orderId: null, txHash: null, message: null,
  });

  // ─── Fetch de datos desde la API ───────────────────────────────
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

  // ─── Ejecutar compra real con MetaMask ─────────────────────────
  const executeBuy = useCallback(async (order: TradeOrder, cert: GreenCertificate) => {
    if (!walletReady) {
      setActionState({ status: 'error', orderId: order.id, txHash: null, message: 'Conecta MetaMask primero' });
      return;
    }

    setActionState({ status: 'buying', orderId: order.id, txHash: null, message: null });

    try {
      const contract   = await getContract();

      // Calcular precio total: energyAmount (kWh) × pricePerKwh (wei)
      const totalPrice = BigInt(cert.energyAmount) * BigInt(order.pricePerKwh);

      // Llamar a executeTrade() enviando el ETH exacto
      const tx = await contract.executeTrade(order.id, { value: totalPrice });

      setActionState({
        status:  'buying',
        orderId: order.id,
        txHash:  tx.hash,
        message: 'Transacción enviada, esperando confirmación…',
      });

      // Esperar confirmación del bloque
      const receipt = await tx.wait();

      setActionState({
        status:  'success',
        orderId: order.id,
        txHash:  receipt.hash,
        message: `✓ Certificado comprado · Bloque #${receipt.blockNumber}`,
      });

      // Refrescar datos tras 3s
      setTimeout(() => {
        setActionState({ status: 'idle', orderId: null, txHash: null, message: null });
        fetchAll();
      }, 4000);

    } catch (err: any) {
      // Manejar errores específicos de MetaMask
      let msg = 'Error al ejecutar la compra';
      if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') {
        msg = 'Transacción rechazada por el usuario';
      } else if (err?.code === 'INSUFFICIENT_FUNDS') {
        msg = 'Fondos insuficientes en la wallet';
      } else if (err?.reason) {
        msg = err.reason;
      } else if (err?.message) {
        msg = err.message.slice(0, 120);
      }
      setActionState({ status: 'error', orderId: order.id, txHash: null, message: msg });
    }
  }, [walletReady, getContract, fetchAll]);

  // ─── Cancelar orden real con MetaMask ──────────────────────────
  const cancelOrder = useCallback(async (orderId: string) => {
    if (!walletReady) {
      setActionState({ status: 'error', orderId, txHash: null, message: 'Conecta MetaMask primero' });
      return;
    }

    setActionState({ status: 'cancelling', orderId, txHash: null, message: null });

    try {
      const contract = await getContract();
      const tx       = await contract.cancelTradeOrder(orderId);

      setActionState({ status: 'cancelling', orderId, txHash: tx.hash, message: 'Cancelando orden…' });

      const receipt = await tx.wait();

      setActionState({
        status:  'success',
        orderId,
        txHash:  receipt.hash,
        message: `✓ Orden #${orderId} cancelada · Bloque #${receipt.blockNumber}`,
      });

      setTimeout(() => {
        setActionState({ status: 'idle', orderId: null, txHash: null, message: null });
        fetchAll();
      }, 4000);

    } catch (err: any) {
      let msg = 'Error al cancelar la orden';
      if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') msg = 'Transacción rechazada por el usuario';
      else if (err?.reason)  msg = err.reason;
      else if (err?.message) msg = err.message.slice(0, 120);
      setActionState({ status: 'error', orderId, txHash: null, message: msg });
    }
  }, [walletReady, getContract, fetchAll]);

  const clearAction = () => setActionState({ status: 'idle', orderId: null, txHash: null, message: null });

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
