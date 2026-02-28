import { useState } from 'react';
import { useMarket } from '../hooks/useMarket';
import { TradeOrder, GreenCertificate } from '../types';
import { SyncBadge } from './StatusComponents';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function shortenAddr(addr: string) {
  return addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : '—';
}
function shortenHash(hash: string) {
  return hash ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : '—';
}
function weiToEth(wei: string): string {
  const eth = Number(BigInt(wei)) / 1e18;
  return eth.toFixed(6);
}
function formatDate(ts: string) {
  return new Date(ts).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Toast de notificación ────────────────────────────────────────────────────

function ActionToast({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) {
  return (
    <div className={`action-toast ${type}`}>
      <span>{type === 'success' ? '✓' : '✗'} {message}</span>
      <button onClick={onClose} className="toast-close">×</button>
    </div>
  );
}

// ─── Modal de confirmación de compra ─────────────────────────────────────────

interface ConfirmModalProps {
  order: TradeOrder;
  cert: GreenCertificate | undefined;
  onConfirm: () => void;
  onCancel: () => void;
  isBuying: boolean;
}

function ConfirmModal({ order, cert, onConfirm, onCancel, isBuying }: ConfirmModalProps) {
  const totalEth = weiToEth((BigInt(order.pricePerKwh) * BigInt(cert?.energyAmount ?? '0')).toString());

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">CONFIRMAR COMPRA</span>
          <button className="modal-close" onClick={onCancel}>×</button>
        </div>

        <div className="modal-body">
          <div className="modal-cert-info">
            <div className="modal-row">
              <span className="modal-label">Certificado</span>
              <span className="modal-value">#{order.certificateId}</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Energía</span>
              <span className="modal-value green">{Number(cert?.energyAmount ?? 0).toLocaleString('es-ES')} kWh</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Origen</span>
              <span className="modal-value">Instalación #{cert?.installationId ?? '—'}</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Estado</span>
              <span className="modal-value" style={{ color: '#00ff88' }}>{cert?.status ?? '—'}</span>
            </div>
            <div className="modal-row">
              <span className="modal-label">Vendedor</span>
              <span className="modal-value">{shortenAddr(order.seller)}</span>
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

          <p className="modal-note">
            ⚠ En producción, esta acción firmaría una transacción con tu wallet (MetaMask).
            El pago se realizaría en ETH y el certificado se transferiría automáticamente.
          </p>
        </div>

        <div className="modal-actions">
          <button className="modal-btn cancel" onClick={onCancel} disabled={isBuying}>
            Cancelar
          </button>
          <button className="modal-btn confirm" onClick={onConfirm} disabled={isBuying}>
            {isBuying ? <><span className="btn-spinner" /> Ejecutando tx…</> : '⚡ Confirmar compra'}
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
  onBuy: (order: TradeOrder) => void;
  onCancel: (orderId: string) => void;
  isCancelling: boolean;
}

function OrderCard({ order, cert, onBuy, onCancel, isCancelling }: OrderCardProps) {
  const pricePerKwhEth = weiToEth(order.pricePerKwh);
  const totalEth = cert
    ? weiToEth((BigInt(order.pricePerKwh) * BigInt(cert.energyAmount)).toString())
    : '—';

  return (
    <div className="order-card">
      {/* Header de la tarjeta */}
      <div className="order-card-header">
        <div>
          <span className="order-id">ORDEN #{order.id}</span>
          <span className="order-cert-ref">· Certificado #{order.certificateId}</span>
        </div>
        <span className="order-status-dot open">● ABIERTA</span>
      </div>

      {/* Datos del certificado asociado */}
      {cert && (
        <div className="order-cert-strip">
          <div className="cert-strip-item">
            <span className="strip-label">ENERGÍA</span>
            <span className="strip-value green">{Number(cert.energyAmount).toLocaleString('es-ES')} kWh</span>
          </div>
          <div className="cert-strip-item">
            <span className="strip-label">PERIODO</span>
            <span className="strip-value">{formatDate(new Date(Number(cert.periodStart) * 1000).toISOString())}</span>
          </div>
          <div className="cert-strip-item">
            <span className="strip-label">ESTADO</span>
            <span className="strip-value" style={{ color: '#00ff88' }}>{cert.status}</span>
          </div>
          <div className="cert-strip-item">
            <span className="strip-label">METADATOS</span>
            <span className="strip-value blue">{cert.metadataURI ? cert.metadataURI.slice(0, 20) + '…' : '—'}</span>
          </div>
        </div>
      )}

      {/* Precio */}
      <div className="order-price-row">
        <div className="order-price-block">
          <span className="price-label">PRECIO / kWh</span>
          <span className="price-value">{pricePerKwhEth} <span className="price-unit">ETH</span></span>
        </div>
        <div className="order-price-block total">
          <span className="price-label">TOTAL</span>
          <span className="price-value blue">{totalEth} <span className="price-unit">ETH</span></span>
        </div>
      </div>

      {/* Vendedor y tx */}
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

      {/* Acciones */}
      <div className="order-actions">
        <button className="order-btn buy" onClick={() => onBuy(order)}>
          ⚡ Comprar certificado
        </button>
        <button
          className="order-btn cancel-order"
          onClick={() => onCancel(order.id)}
          disabled={isCancelling}
        >
          {isCancelling ? <><span className="btn-spinner" /> Cancelando…</> : '✗ Cancelar orden'}
        </button>
      </div>
    </div>
  );
}

// ─── Panel de estadísticas del mercado ───────────────────────────────────────

function MarketStats({ orders, certs }: { orders: TradeOrder[]; certs: GreenCertificate[] }) {
  const totalKwhOnSale = orders.reduce((acc, o) => {
    const cert = certs.find(c => c.id === o.certificateId);
    return acc + Number(cert?.energyAmount ?? 0);
  }, 0);

  const avgPrice = orders.length > 0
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
        <span className="mstat-value">{totalKwhOnSale.toLocaleString('es-ES')}</span>
      </div>
      <div className="market-stat">
        <span className="mstat-label">PRECIO MEDIO / kWh</span>
        <span className="mstat-value blue">{weiToEth(Math.round(avgPrice).toString())} ETH</span>
      </div>
      <div className="market-stat">
        <span className="mstat-label">CERTIFICADOS VÁLIDOS</span>
        <span className="mstat-value purple">{certs.filter(c => c.status === 'Valid').length}</span>
      </div>
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export function MarketPanel() {
  const {
    orders, certificates, certMap,
    lastFetched, isLoading,
    actionState, executeBuy, cancelOrder, clearAction,
    refetch,
  } = useMarket();

  const [confirmOrder, setConfirmOrder] = useState<TradeOrder | null>(null);

  const activeOrders = orders.data ?? [];
  const allCerts     = certificates.data ?? [];

  const handleBuyClick = (order: TradeOrder) => setConfirmOrder(order);
  const handleConfirm  = async () => {
    if (!confirmOrder) return;
    setConfirmOrder(null);
    await executeBuy(confirmOrder.id);
  };

  return (
    <div className="market-panel">

      {/* Header del mercado */}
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

      {/* Stats strip */}
      <MarketStats orders={activeOrders} certs={allCerts} />

      {/* Toast de acción */}
      {(actionState.status === 'success' || actionState.status === 'error') && actionState.message && (
        <ActionToast
          message={actionState.message}
          type={actionState.status === 'success' ? 'success' : 'error'}
          onClose={clearAction}
        />
      )}

      {/* Overlay de carga inicial */}
      {isLoading && (
        <div className="market-loading">
          <div className="status-spinner" />
          <span>Cargando órdenes del contrato…</span>
        </div>
      )}

      {/* Lista de órdenes */}
      {!isLoading && activeOrders.length === 0 && (
        <div className="market-empty">
          <span className="empty-icon">◈</span>
          <p>No hay órdenes abiertas en este momento.</p>
          <p className="empty-sub">Las órdenes aparecen aquí cuando un productor llama a <code>createTradeOrder()</code> en el contrato.</p>
        </div>
      )}

      <div className="orders-grid">
        {activeOrders.map(order => (
          <OrderCard
            key={order.id}
            order={order}
            cert={certMap[order.certificateId]}
            onBuy={handleBuyClick}
            onCancel={cancelOrder}
            isCancelling={actionState.status === 'cancelling' && actionState.orderId === order.id}
          />
        ))}
      </div>

      {/* Modal de confirmación */}
      {confirmOrder && (
        <ConfirmModal
          order={confirmOrder}
          cert={certMap[confirmOrder.certificateId]}
          onConfirm={handleConfirm}
          onCancel={() => setConfirmOrder(null)}
          isBuying={actionState.status === 'buying'}
        />
      )}
    </div>
  );
}
