import { GreenCertificate } from '../types';
import { mockCertificates } from '../data/mockData';

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

function shortenHash(hash: string) {
  return `${hash.slice(0, 10)}...${hash.slice(-6)}`;
}

const STATUS_CONFIG: Record<GreenCertificate['status'], { color: string; bg: string; label: string }> = {
  Valid:   { color: '#00ff88', bg: 'rgba(0,255,136,0.08)',   label: 'VÁLIDO'   },
  Retired: { color: '#facc15', bg: 'rgba(250,204,21,0.08)',  label: 'RETIRADO' },
  Revoked: { color: '#ef4444', bg: 'rgba(239,68,68,0.08)',   label: 'REVOCADO' },
};

export function CertificatesPanel() {
  const certs = mockCertificates;

  const totalValid   = certs.filter(c => c.status === 'Valid').reduce((s, c) => s + c.energyAmount, 0);
  const totalRetired = certs.filter(c => c.status === 'Retired').reduce((s, c) => s + c.energyAmount, 0);

  return (
    <div className="chart-card">
      <div className="card-header">
        <span className="card-label">CERTIFICADOS VERDES</span>
        <span className="card-sub">{certs.length} certificados emitidos</span>
      </div>

      {/* Summary pills */}
      <div className="cert-summary">
        <div className="cert-pill" style={{ borderColor: '#00ff88', color: '#00ff88' }}>
          <span className="pill-dot" style={{ background: '#00ff88' }} />
          <span>{certs.filter(c => c.status === 'Valid').length} Válidos</span>
          <span className="pill-kwh">{totalValid.toLocaleString('es-ES', { maximumFractionDigits: 1 })} kWh</span>
        </div>
        <div className="cert-pill" style={{ borderColor: '#facc15', color: '#facc15' }}>
          <span className="pill-dot" style={{ background: '#facc15' }} />
          <span>{certs.filter(c => c.status === 'Retired').length} Retirados</span>
          <span className="pill-kwh">{totalRetired.toLocaleString('es-ES', { maximumFractionDigits: 1 })} kWh</span>
        </div>
        <div className="cert-pill" style={{ borderColor: '#ef4444', color: '#ef4444' }}>
          <span className="pill-dot" style={{ background: '#ef4444' }} />
          <span>{certs.filter(c => c.status === 'Revoked').length} Revocados</span>
        </div>
      </div>

      {/* Table */}
      <div className="cert-table-wrapper">
        <table className="cert-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>kWh</th>
              <th>Estándar</th>
              <th>Emisión</th>
              <th>Propietario</th>
              <th>Estado</th>
              <th>TX Hash</th>
            </tr>
          </thead>
          <tbody>
            {certs.map(cert => {
              const cfg = STATUS_CONFIG[cert.status];
              return (
                <tr key={cert.id}>
                  <td className="cert-id">{cert.id}</td>
                  <td className="cert-kwh">{cert.energyAmount.toLocaleString('es-ES')}</td>
                  <td><span className="standard-badge">{cert.standard}</span></td>
                  <td className="cert-date">{formatDate(cert.issuedDate)}</td>
                  <td className="cert-owner">{cert.owner}</td>
                  <td>
                    <span className="status-badge" style={{ color: cfg.color, background: cfg.bg, borderColor: cfg.color }}>
                      {cfg.label}
                    </span>
                  </td>
                  <td className="cert-hash">{shortenHash(cert.txHash)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
