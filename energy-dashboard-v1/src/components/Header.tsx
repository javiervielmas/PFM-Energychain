import { mockInstallation } from '../data/mockData';

interface Props {
  lastBlock: number;
}

export function Header({ lastBlock }: Props) {
  const inst = mockInstallation;

  return (
    <header className="dashboard-header">
      <div className="header-left">
        <div className="header-logo">
          <span className="logo-icon">◈</span>
          <div>
            <h1 className="logo-title">ENERGYCHAIN</h1>
            <p className="logo-sub">Trazabilidad Energética · Blockchain</p>
          </div>
        </div>
      </div>

      <div className="header-center">
        <div className="installation-info">
          <span className="inst-name">{inst.name}</span>
          <span className="inst-location">📍 {inst.location}</span>
        </div>
        <div className="inst-badges">
          <span className="inst-badge source">{inst.source.toUpperCase()}</span>
          <span className="inst-badge capacity">{inst.capacity} kW cap.</span>
          <span className={`inst-badge status ${inst.isActive ? 'active' : 'inactive'}`}>
            {inst.isActive ? '● ACTIVO' : '○ INACTIVO'}
          </span>
        </div>
      </div>

      <div className="header-right">
        <div className="block-info">
          <span className="block-label">ÚLTIMO BLOQUE</span>
          <span className="block-number">#{lastBlock.toLocaleString()}</span>
          <span className="network-badge">Anvil · Local</span>
        </div>
      </div>
    </header>
  );
}
