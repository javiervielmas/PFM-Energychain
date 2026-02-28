import { useEffect, useState } from 'react';
import { EnergyToken } from '../types';

interface Props {
  token: EnergyToken;
}

function AnimatedNumber({ value, decimals = 1 }: { value: number; decimals?: number }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (Math.abs(diff) < 0.01) return;
    const steps = 30;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const progress = step / steps;
      const ease = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + diff * ease);
      if (step >= steps) clearInterval(timer);
    }, 16);
    return () => clearInterval(timer);
  }, [value]);

  return <>{display.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

export function TokenPanel({ token }: Props) {
  const utilizationPct = Math.round((token.totalTransferred / token.totalMinted) * 100);
  const balancePct = Math.round((token.balance / token.totalMinted) * 100);

  return (
    <div className="chart-card token-card">
      <div className="card-header">
        <span className="card-label">TOKENS DE ENERGÍA</span>
        <span className="card-sub">ERC-20 · 1 token = 1 kWh</span>
      </div>

      {/* Main balance */}
      <div className="token-balance-wrapper">
        <div className="token-glow-ring">
          <div className="token-inner">
            <span className="token-symbol">⚡</span>
            <span className="token-value">
              <AnimatedNumber value={token.balance} />
            </span>
            <span className="token-unit">kWh disponibles</span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="token-progress-section">
        <div className="progress-label-row">
          <span>Balance actual</span>
          <span style={{ color: '#00ff88' }}>{balancePct}%</span>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${balancePct}%` }}
          />
        </div>
      </div>

      {/* Stats grid */}
      <div className="token-stats-grid">
        <div className="token-stat">
          <span className="stat-label">TOTAL MINTEADO</span>
          <span className="stat-value mint">
            <AnimatedNumber value={token.totalMinted} />
            <span className="stat-unit">kWh</span>
          </span>
        </div>
        <div className="token-stat">
          <span className="stat-label">TOTAL TRANSFERIDO</span>
          <span className="stat-value transfer">
            <AnimatedNumber value={token.totalTransferred} />
            <span className="stat-unit">kWh</span>
          </span>
        </div>
        <div className="token-stat">
          <span className="stat-label">UTILIZACIÓN</span>
          <span className="stat-value util">{utilizationPct}%</span>
        </div>
        <div className="token-stat">
          <span className="stat-label">ÚLTIMA ACTUALIZACIÓN</span>
          <span className="stat-value time">
            {new Date(token.lastUpdated).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
      </div>

      <div className="token-live-indicator">
        <span className="live-dot" />
        <span>Actualización automática cada 8s</span>
      </div>
    </div>
  );
}
