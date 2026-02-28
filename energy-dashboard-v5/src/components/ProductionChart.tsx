import { useEffect, useRef } from 'react';
import { GenerationRecord, InstallationStats } from '../types';

interface Props {
  records: GenerationRecord[];
  stats: InstallationStats | null;
}

interface DailyPoint { date: string; kwh: number }

function buildDailyData(records: GenerationRecord[], stats: InstallationStats | null): DailyPoint[] {
  if (stats?.dailyProduction?.length) {
    return stats.dailyProduction
      .slice(-14)
      .map(d => ({ date: d.date, kwh: Number(d.kwh) }));
  }
  const daily: Record<string, number> = {};
  records.forEach(r => {
    const d = new Date(Number(r.timestamp) * 1000).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
    daily[d] = (daily[d] ?? 0) + Number(r.kwh);
  });
  return Object.entries(daily).slice(-14).map(([date, kwh]) => ({ date, kwh: Math.round(kwh * 10) / 10 }));
}

export function ProductionChart({ records, stats }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const daily = buildDailyData(records, stats);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || daily.length < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width, H = rect.height;
    const PAD = { top: 20, right: 20, bottom: 50, left: 60 };
    const cW = W - PAD.left - PAD.right, cH = H - PAD.top - PAD.bottom;
    ctx.clearRect(0, 0, W, H);

    const maxKwh = Math.max(...daily.map(d => d.kwh)) * 1.1 || 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + cH - (i / 4) * cH;
      ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left + cW, y); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round((i / 4) * maxKwh)}`, PAD.left - 8, y + 4);
    }

    const getX = (i: number) => PAD.left + (i / (daily.length - 1)) * cW;
    const getY = (kwh: number) => PAD.top + cH - (kwh / maxKwh) * cH;

    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + cH);
    grad.addColorStop(0, 'rgba(0,255,136,0.22)');
    grad.addColorStop(1, 'rgba(0,255,136,0.0)');

    ctx.beginPath();
    ctx.moveTo(getX(0), getY(daily[0].kwh));
    for (let i = 1; i < daily.length; i++) {
      const cpx = (getX(i - 1) + getX(i)) / 2;
      ctx.bezierCurveTo(cpx, getY(daily[i-1].kwh), cpx, getY(daily[i].kwh), getX(i), getY(daily[i].kwh));
    }
    ctx.lineTo(getX(daily.length - 1), PAD.top + cH);
    ctx.lineTo(getX(0), PAD.top + cH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(getX(0), getY(daily[0].kwh));
    for (let i = 1; i < daily.length; i++) {
      const cpx = (getX(i - 1) + getX(i)) / 2;
      ctx.bezierCurveTo(cpx, getY(daily[i-1].kwh), cpx, getY(daily[i].kwh), getX(i), getY(daily[i].kwh));
    }
    ctx.strokeStyle = '#00ff88'; ctx.lineWidth = 2;
    ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;

    daily.forEach((d, i) => {
      const x = getX(i), y = getY(d.kwh);
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#00ff88'; ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
        const label = d.date.includes('-') ? new Date(d.date + 'T12:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : d.date;
        ctx.fillText(label, x, PAD.top + cH + 18);
      }
    });

    const lx = getX(daily.length - 1), ly = getY(daily[daily.length - 1].kwh);
    ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#00ff88'; ctx.lineWidth = 2;
    ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 20; ctx.stroke(); ctx.shadowBlur = 0;
  }, [daily]);

  return (
    <div className="chart-card">
      <div className="card-header">
        <span className="card-label">PRODUCCIÓN HISTÓRICA</span>
        <span className="card-sub">{daily.length > 0 ? `Últimos ${daily.length} días · kWh/día` : 'Sin datos aún'}</span>
      </div>
      {daily.length < 2
        ? <div className="chart-empty">Esperando datos de generación del contrato…</div>
        : <canvas ref={canvasRef} style={{ width: '100%', height: '240px', display: 'block' }} />
      }
    </div>
  );
}
