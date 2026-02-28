import { useEffect, useState } from 'react';
import { Installation } from '../types';

interface Props { installation: Installation | null }

function AnimatedNumber({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const diff = value - display;
    if (Math.abs(diff) < 0.1) return;
    let step = 0; const steps = 30;
    const timer = setInterval(() => {
      step++;
      setDisplay(prev => prev + diff * (step / steps - (step - 1) / steps) * (1 - Math.pow(1 - step / steps, 3) + Math.pow(1 - (step-1) / steps, 3)));
      if (step >= steps) { setDisplay(value); clearInterval(timer); }
    }, 16);
    return () => clearInterval(timer);
  }, [value]);
  return <>{display.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

export function TokenPanel({ installation }: Props) {
  const totalGenerated = Number(installation?.totalGenerated ?? 0);
  const capacity       = Number(installation?.capacity ?? 1);
  // Sin mercado implementado aún, mostramos el total generado como balance
  const balancePct     = Math.min(100, Math.round((totalGenerated / (capacity * 24 * 30)) * 100));

  return (
    <div className="chart-card token-card">
      <div className="card-header">
        <span className="card-label">TOKENS DE ENERGÍA</span>
        <span className="card-sub">ERC-20 · 1 token = 1 kWh</span>
      </div>

      <div className="token-balance-wrapper">
        <div className="token-glow-ring">
          <div className="token-inner">
            <span className="token-symbol">⚡</span>
            <span className="token-value">
              <AnimatedNumber value={totalGenerated} />
            </span>
            <span className="token-unit">kWh minteados</span>
          </div>
        </div>
      </div>

      <div className="token-progress-section">
        <div className="progress-label-row">
          <span>Utilización de capacidad</span>
          <span style={{ color: '#00ff88' }}>{balancePct}%</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${balancePct}%` }} />
        </div>
      </div>

      <div className="token-stats-grid">
        <div className="token-stat">
          <span className="stat-label">TOTAL GENERADO</span>
          <span className="stat-value mint">
            <AnimatedNumber value={totalGenerated} />
            <span className="stat-unit">kWh</span>
          </span>
        </div>
        <div className="token-stat">
          <span className="stat-label">CAPACIDAD</span>
          <span className="stat-value transfer">{capacity}<span className="stat-unit">kW</span></span>
        </div>
        <div className="token-stat">
          <span className="stat-label">CO₂ EVITADO</span>
          <span className="stat-value util">
            {Math.round(totalGenerated * 0.233).toLocaleString('es-ES')}
            <span className="stat-unit">kg</span>
          </span>
        </div>
        <div className="token-stat">
          <span className="stat-label">ESTADO</span>
          <span className="stat-value time" style={{ color: installation?.isActive ? '#00ff88' : '#ef4444' }}>
            {installation?.isActive ? '● ACTIVO' : '○ INACTIVO'}
          </span>
        </div>
      </div>

      <div className="token-live-indicator">
        <span className="live-dot" />
        <span>Sincronizado con blockchain · Refresco 15s</span>
      </div>
    </div>
  );
}
