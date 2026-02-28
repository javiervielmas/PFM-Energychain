import { useState } from 'react';
import { useMarket } from '../hooks/useMarket';
import { TradeOrder, GreenCertificate } from '../types';
import { SyncBadge } from './StatusComponents';
import { WalletState } from '../hooks/useWallet';
import { ethers } from 'ethers';

interface Props {
  wallet: WalletState;
  getContract: () => Promise<ethers.Contract>;
  onConnectWallet: () => void;
}

function shortenAddr(addr: string) { return addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : '—'; }
function shortenHash(hash: string) { return hash ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : '—'; }
function weiToEth(wei: string): string {
  try { return (Number(BigInt(wei)) / 1e18).toFixed(6); } catch { return '—'; }
}
function formatDate(isoOrUnix: string) {
  const n = Number(isoOrUnix);
  const d = n > 1e9 ? new Date(n * 1000) : new Date(isoOrUnix);
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function ActionToast({ message, type, txHash, onClose }: {
  message: string; type: 'success' | 'error'; txHash: string | null; onClose: () => void;
}) {
  return (
    <div className={`action-toast ${type}`}>
      <div>
        <span>{type === 'success' ? '✓' : '✗'} {message}</span>
        {txHash && (
          <div style={{ fontSize: '10px', marginTop: 4, opacity: 0.7 }}>
            TX: {shortenHash(txHash)}
          </div>
        )}
      </div>
      <button onClick={onClose} className="toast-close">×</button>
    </div>
  );
}

// ─── Banner de wallet no conectada ────────────────────────────────────────────
function WalletRequiredBanner({ onConnect }: { onConnect: () => void }) {
  return (
    <div className="wallet-required-banner">
      <span className="wallet-icon" style={{ fontSize: 24 }}>🦊</span>
      <div>
        <p className="banner-title">Conecta tu wallet para operar</p>
        <p className="banner-sub">Necesitas MetaMask conectado a Anvil para comprar o cancelar órdenes.</p>
      </div>
      <button className="wallet-btn connect" onClick={onConnect}>Conectar MetaMask</button>
    </div>
  );
}

// ─── Modal de confirmación ────────────────────────────────────────────────────
interface ConfirmModalProps {
  order: TradeOrder;
  cert: GreenCertificate | undefined;
  walletAddress: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  isBuying: boolean;
  txHash: string | null;
}

function ConfirmModal({ order, cert, walletAddress, onConfirm, onCancel, isBuying, txHash }: ConfirmModalProps) {
  const energyAmount = cert?.energyAmount ?? '0';
  const totalWei     = (BigInt(order.pricePerKwh) * BigInt(energyAmount)).toString();
  const totalEth     = weiToEth(totalWei);

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">CONFIRMAR COMPRA CON METAMASK</span>
          <button className="modal-close" onClick={onCancel}>×</button>
        </div>

        <div className="modal-body">
          <div className="modal-cert-info">
            <div className="modal-row">
              <span className="modal-label">Certificado</span>
              <span className="modal-value">#{order.certificateId}</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Energía certificada</span>
              <span className="modal-value green">{Number(energyAmount).toLocaleString('es-ES')} kWh</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Vendedor</span>
              <span className="modal-value">{shortenAddr(order.seller)}</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Tu wallet</span>
              <span className="modal-value" style={{ color: '#a78bfa' }}>{shortenAddr(walletAddress ?? '')}</span>
            </div>
            <div className="modal-divider" />
            <div className="modal-row">
              <span className="modal-label">Precio / kWh</span>
              <span className="modal-value">{weiToEth(order.pricePerKwh)} ETH</span>
            </div>
            <div className="modal-row total">
              <span className="modal-label">TOTAL A PAGAR</span>
              <span className="modal-value blue">{totalEth} ETH</span>
            </div>
          </div>

          {txHash && (
            <div className="tx-pending-box">
              <span className="btn-spinner" style={{ width: 14, height: 14 }} />
              <div>
                <p style={{ fontWeight: 600 }}>Transacción enviada</p>
                <p style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>TX: {shortenHash(txHash)}</p>
                <p style={{ fontSize: 10, opacity: 0.7 }}>Esperando confirmación del bloque…</p>
              </div>
            </div>
          )}

          {!txHash && (
            <p className="modal-note">
              🦊 MetaMask abrirá una ventana para que firmes la transacción.
              Enviarás <strong>{totalEth} ETH</strong> y recibirás el certificado #{order.certificateId}.
            </p>
          )}
        </div>

        <div className="modal-actions">
          <button className="modal-btn cancel" onClick={onCancel} disabled={isBuying}>Cancelar</button>
          <button className="modal-btn confirm" onClick={onConfirm} disabled={isBuying}>
            {isBuying
              ? <><span className="btn-spinner" /> {txHash ? 'Confirmando…' : 'Firmando…'}</>
              : '🦊 Firmar con MetaMask'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tarjeta de orden ─────────────────────────────────────────────────────────
interface OrderCardProps {
  order: TradeOrder;
  cert: GreenCertificate | undefined;
  walletAddress: string | null;
  walletReady: boolean;
  onBuy: (order: TradeOrder) => void;
  onCancel: (orderId: string) => void;
  isCancelling: boolean;
  isBuying: boolean;
}

function OrderCard({ order, cert, walletAddress, walletReady, onBuy, onCancel, isCancelling, isBuying }: OrderCardProps) {
  const energyAmount = cert?.energyAmount ?? '0';
  const totalWei     = (BigInt(order.pricePerKwh) * BigInt(energyAmount)).toString();
  const isOwnOrder   = walletAddress && order.seller.toLowerCase() === walletAddress.toLowerCase();

  return (
    <div className="order-card">
      <div className="order-card-header">
        <div>
          <span className="order-id">ORDEN #{order.id}</span>
          <span className="order-cert-ref"> · Certificado #{order.certificateId}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isOwnOrder && <span className="own-order-badge">TU ORDEN</span>}
          <span className="order-status-dot open">● ABIERTA</span>
        </div>
      </div>

      {cert && (
        <div className="order-cert-strip">
          <div className="cert-strip-item">
            <span className="strip-label">ENERGÍA</span>
            <span className="strip-value green">{Number(energyAmount).toLocaleString('es-ES')} kWh</span>
          </div>
          <div className="cert-strip-item">
            <span className="strip-label">PERIODO</span>
            <span className="strip-value">{formatDate(cert.periodStart)}</span>
          </div>
          <div className="cert-strip-item">
            <span className="strip-label">ESTADO</span>
            <span className="strip-value" style={{ color: '#00ff88' }}>{cert.status}</span>
          </div>
          <div className="cert-strip-item">
            <span className="strip-label">INSTALACIÓN</span>
            <span className="strip-value blue">#{cert.installationId}</span>
          </div>
        </div>
      )}

      <div className="order-price-row">
        <div className="order-price-block">
          <span className="price-label">PRECIO / kWh</span>
          <span className="price-value">{weiToEth(order.pricePerKwh)} <span className="price-unit">ETH</span></span>
        </div>
        <div className="order-price-block total">
          <span className="price-label">TOTAL</span>
          <span className="price-value blue">{weiToEth(totalWei)} <span className="price-unit">ETH</span></span>
        </div>
      </div>

      <div className="order-meta-row">
        <span className="order-meta-item">
          <span className="meta-label">VENDEDOR</span>
          <span className="meta-value">{shortenAddr(order.seller)}</span>
        </span>
        <span className="order-meta-item">
          <span className="meta-label">TX HASH</span>
          <span className="meta-value blue">{shortenHash(order.txHash)}</span>
        </span>
        <span className="order-meta-item">
          <span className="meta-label">BLOQUE</span>
          <span className="meta-value">#{order.createdAtBlock}</span>
        </span>
      </div>

      <div className="order-actions">
        {!isOwnOrder && (
          <button
            className="order-btn buy"
            onClick={() => onBuy(order)}
            disabled={!walletReady || isBuying}
            title={!walletReady ? 'Conecta MetaMask para comprar' : undefined}
          >
            {isBuying
              ? <><span className="btn-spinner" /> Comprando…</>
              : '⚡ Comprar certificado'}
          </button>
        )}
        {isOwnOrder && (
          <button
            className="order-btn cancel-order"
            onClick={() => onCancel(order.id)}
            disabled={!walletReady || isCancelling}
            style={{ flex: 1 }}
          >
            {isCancelling
              ? <><span className="btn-spinner" /> Cancelando…</>
              : '✗ Cancelar mi orden'}
          </button>
        )}
        {!walletReady && (
          <span className="order-wallet-hint">Conecta MetaMask para operar</span>
        )}
      </div>
    </div>
  );
}

// ─── Stats ────────────────────────────────────────────────────────────────────
function MarketStats({ orders, certs }: { orders: TradeOrder[]; certs: GreenCertificate[] }) {
  const totalKwh = orders.reduce((acc, o) => {
    const c = certs.find(c => c.id === o.certificateId);
    return acc + Number(c?.energyAmount ?? 0);
  }, 0);
  const avgPrice = orders.length
    ? orders.reduce((acc, o) => acc + Number(o.pricePerKwh), 0) / orders.length
    : 0;

  return (
    <div className="market-stats-strip">
      <div className="market-stat">
        <span className="mstat-label">ÓRDENES ABIERTAS</span>
        <span className="mstat-value" style={{ color: '#00ff88' }}>{orders.length}</span>
      </div>
      <div className="market-stat">
        <span className="mstat-label">TOTAL kWh EN VENTA</span>
        <span className="mstat-value">{totalKwh.toLocaleString('es-ES')}</span>
      </div>
      <div className="market-stat">
        <span className="mstat-label">PRECIO MEDIO / kWh</span>
        <span className="mstat-value blue">{avgPrice > 0 ? weiToEth(Math.round(avgPrice).toString()) : '—'} ETH</span>
      </div>
      <div className="market-stat">
        <span className="mstat-label">CERTIFICADOS VÁLIDOS</span>
        <span className="mstat-value purple">{certs.filter(c => c.status === 'Valid').length}</span>
      </div>
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export function MarketPanel({ wallet, getContract, onConnectWallet }: Props) {
  const walletReady = wallet.status === 'connected';

  const { orders, certificates, certMap, lastFetched, isLoading, actionState, executeBuy, cancelOrder, clearAction, refetch } =
    useMarket({ getContract, walletReady });

  const [confirmOrder, setConfirmOrder] = useState<TradeOrder | null>(null);

  const activeOrders = orders.data ?? [];
  const allCerts     = certificates.data ?? [];

  const handleBuyClick    = (order: TradeOrder) => setConfirmOrder(order);
  const handleConfirm     = async () => {
    if (!confirmOrder) return;
    const cert = certMap[confirmOrder.certificateId];
    await executeBuy(confirmOrder, cert);
    setConfirmOrder(null);
  };

  return (
    <div className="market-panel">
      <div className="market-header">
        <div>
          <h2 className="market-title">MERCADO P2P</h2>
          <p className="market-sub">Compraventa de certificados verdes entre prosumidores</p>
        </div>
        <div className="market-header-right">
          <SyncBadge lastFetched={lastFetched} isLoading={isLoading} />
          <button className="refetch-btn" onClick={refetch}>↻ Refrescar</button>
        </div>
      </div>

      <MarketStats orders={activeOrders} certs={allCerts} />

      {!walletReady && <WalletRequiredBanner onConnect={onConnectWallet} />}

      {(actionState.status === 'success' || actionState.status === 'error') && actionState.message && (
        <ActionToast
          message={actionState.message}
          type={actionState.status === 'success' ? 'success' : 'error'}
          txHash={actionState.txHash}
          onClose={clearAction}
        />
      )}

      {isLoading && (
        <div className="market-loading">
          <div className="status-spinner" />
          <span>Cargando órdenes del contrato…</span>
        </div>
      )}

      {!isLoading && activeOrders.length === 0 && (
        <div className="market-empty">
          <span className="empty-icon">◈</span>
          <p>No hay órdenes abiertas en este momento.</p>
          <p className="empty-sub">Las órdenes aparecen cuando un productor llama a <code>createTradeOrder()</code> en el contrato.</p>
        </div>
      )}

      <div className="orders-grid">
        {activeOrders.map(order => (
          <OrderCard
            key={order.id}
            order={order}
            cert={certMap[order.certificateId]}
            walletAddress={wallet.address}
            walletReady={walletReady}
            onBuy={handleBuyClick}
            onCancel={cancelOrder}
            isCancelling={actionState.status === 'cancelling' && actionState.orderId === order.id}
            isBuying={actionState.status === 'buying' && actionState.orderId === order.id}
          />
        ))}
      </div>

      {confirmOrder && (
        <ConfirmModal
          order={confirmOrder}
          cert={certMap[confirmOrder.certificateId]}
          walletAddress={wallet.address}
          onConfirm={handleConfirm}
          onCancel={() => setConfirmOrder(null)}
          isBuying={actionState.status === 'buying'}
          txHash={actionState.txHash}
        />
      )}
    </div>
  );
}
