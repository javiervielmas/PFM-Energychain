import { useEffect, useRef } from 'react';
import { getDailyProduction } from '../data/mockData';
import { GenerationRecord } from '../types';

interface Props {
  records: GenerationRecord[];
}

export function ProductionChart({ records }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const daily = getDailyProduction(records);
  const last14 = daily.slice(-14);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const PAD = { top: 20, right: 20, bottom: 50, left: 55 };
    const chartW = W - PAD.left - PAD.right;
    const chartH = H - PAD.top - PAD.bottom;

    ctx.clearRect(0, 0, W, H);

    const maxKwh = Math.max(...last14.map((d) => d.kwh)) * 1.1;
    const minKwh = 0;

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + chartH - (i / 4) * chartH;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(PAD.left + chartW, y);
      ctx.stroke();

      // Y labels
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round((minKwh + (i / 4) * (maxKwh - minKwh)))} kWh`, PAD.left - 8, y + 4);
    }

    // Gradient fill
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + chartH);
    grad.addColorStop(0, 'rgba(0, 255, 136, 0.25)');
    grad.addColorStop(1, 'rgba(0, 255, 136, 0.0)');

    const getX = (i: number) => PAD.left + (i / (last14.length - 1)) * chartW;
    const getY = (kwh: number) => PAD.top + chartH - ((kwh - minKwh) / (maxKwh - minKwh)) * chartH;

    // Area fill
    ctx.beginPath();
    ctx.moveTo(getX(0), getY(last14[0].kwh));
    for (let i = 1; i < last14.length; i++) {
      const x0 = getX(i - 1), y0 = getY(last14[i - 1].kwh);
      const x1 = getX(i), y1 = getY(last14[i].kwh);
      const cpx = (x0 + x1) / 2;
      ctx.bezierCurveTo(cpx, y0, cpx, y1, x1, y1);
    }
    ctx.lineTo(getX(last14.length - 1), PAD.top + chartH);
    ctx.lineTo(getX(0), PAD.top + chartH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.moveTo(getX(0), getY(last14[0].kwh));
    for (let i = 1; i < last14.length; i++) {
      const x0 = getX(i - 1), y0 = getY(last14[i - 1].kwh);
      const x1 = getX(i), y1 = getY(last14[i].kwh);
      const cpx = (x0 + x1) / 2;
      ctx.bezierCurveTo(cpx, y0, cpx, y1, x1, y1);
    }
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Dots + X labels
    last14.forEach((d, i) => {
      const x = getX(i);
      const y = getY(d.kwh);

      // Dot
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#00ff88';
      ctx.shadowColor = '#00ff88';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;

      // X label (every other)
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(d.date, x, PAD.top + chartH + 18);
      }
    });

    // Hover tooltip via last point highlight
    const lastX = getX(last14.length - 1);
    const lastY = getY(last14[last14.length - 1].kwh);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.shadowBlur = 0;

  }, [records]);

  return (
    <div className="chart-card">
      <div className="card-header">
        <span className="card-label">PRODUCCIÓN HISTÓRICA</span>
        <span className="card-sub">Últimos 14 días · kWh/día</span>
      </div>
      <canvas ref={canvasRef} style={{ width: '100%', height: '240px', display: 'block' }} />
    </div>
  );
}
