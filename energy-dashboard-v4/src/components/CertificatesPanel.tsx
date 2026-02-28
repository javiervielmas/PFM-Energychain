import { GreenCertificate } from '../types';

interface Props { certificates: GreenCertificate[] }

function formatDate(ts: string) {
  return new Date(Number(ts) * 1000).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}
function shortenHash(hash: string) { return `${hash.slice(0, 10)}...${hash.slice(-6)}`; }
function shortenAddress(addr: string) { return `${addr.slice(0, 6)}...${addr.slice(-4)}`; }

const STATUS_CONFIG: Record<GreenCertificate['status'], { color: string; bg: string; label: string }> = {
  Valid:   { color: '#00ff88', bg: 'rgba(0,255,136,0.08)',  label: 'VÁLIDO'   },
  Retired: { color: '#facc15', bg: 'rgba(250,204,21,0.08)', label: 'RETIRADO' },
  Revoked: { color: '#ef4444', bg: 'rgba(239,68,68,0.08)',  label: 'REVOCADO' },
};

export function CertificatesPanel({ certificates }: Props) {
  const totalValid   = certificates.filter(c => c.status === 'Valid').reduce((s, c) => s + Number(c.energyAmount), 0);
  const totalRetired = certificates.filter(c => c.status === 'Retired').reduce((s, c) => s + Number(c.energyAmount), 0);

  return (
    <div className="chart-card">
      <div className="card-header">
        <span className="card-label">CERTIFICADOS VERDES</span>
        <span className="card-sub">{certificates.length} certificados emitidos</span>
      </div>

      <div className="cert-summary">
        <div className="cert-pill" style={{ borderColor: '#00ff88', color: '#00ff88' }}>
          <span className="pill-dot" style={{ background: '#00ff88' }} />
          <span>{certificates.filter(c => c.status === 'Valid').length} Válidos</span>
          <span className="pill-kwh">{totalValid.toLocaleString('es-ES')} kWh</span>
        </div>
        <div className="cert-pill" style={{ borderColor: '#facc15', color: '#facc15' }}>
          <span className="pill-dot" style={{ background: '#facc15' }} />
          <span>{certificates.filter(c => c.status === 'Retired').length} Retirados</span>
          <span className="pill-kwh">{totalRetired.toLocaleString('es-ES')} kWh</span>
        </div>
        <div className="cert-pill" style={{ borderColor: '#ef4444', color: '#ef4444' }}>
          <span className="pill-dot" style={{ background: '#ef4444' }} />
          <span>{certificates.filter(c => c.status === 'Revoked').length} Revocados</span>
        </div>
      </div>

      {certificates.length === 0 ? (
        <div className="chart-empty">No hay certificados emitidos aún…</div>
      ) : (
        <div className="cert-table-wrapper">
          <table className="cert-table">
            <thead>
              <tr><th>ID</th><th>kWh</th><th>Emisión</th><th>Propietario</th><th>Estado</th><th>TX Hash</th></tr>
            </thead>
            <tbody>
              {certificates.map(cert => {
                const cfg = STATUS_CONFIG[cert.status];
                return (
                  <tr key={cert.id}>
                    <td className="cert-id">#{cert.id}</td>
                    <td className="cert-kwh">{Number(cert.energyAmount).toLocaleString('es-ES')}</td>
                    <td className="cert-date">{formatDate(cert.issuedDate)}</td>
                    <td className="cert-owner">{shortenAddress(cert.owner)}</td>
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
      )}
    </div>
  );
}
