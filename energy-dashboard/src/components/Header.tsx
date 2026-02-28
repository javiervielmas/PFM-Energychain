import { Installation } from '../types';
import { WalletButton } from './WalletButton';
import { WalletState } from '../hooks/useWallet';

interface Props {
  installation: Installation | null;
  lastFetched: Date | null;
  isLoading: boolean;
  wallet: WalletState;
  onConnect: () => void;
  onDisconnect: () => void;
  onSwitchNetwork: () => void;
}

export function Header({ installation, lastFetched, isLoading, wallet, onConnect, onDisconnect, onSwitchNetwork }: Props) {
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
        {installation ? (
          <>
            <div className="installation-info">
              <span className="inst-name">{installation.name}</span>
              <span className="inst-location">📍 {installation.location}</span>
            </div>
            <div className="inst-badges">
              <span className="inst-badge source">{installation.energySource.toUpperCase()}</span>
              <span className="inst-badge capacity">{installation.capacity} kW cap.</span>
              <span className={`inst-badge status ${installation.isActive ? 'active' : 'inactive'}`}>
                {installation.isActive ? '● ACTIVO' : '○ INACTIVO'}
              </span>
            </div>
          </>
        ) : (
          <span className="inst-name" style={{ opacity: 0.4 }}>Cargando instalación…</span>
        )}
      </div>

      <div className="header-right">
        <WalletButton
          wallet={wallet}
          onConnect={onConnect}
          onDisconnect={onDisconnect}
          onSwitchNetwork={onSwitchNetwork}
        />
      </div>
    </header>
  );
}
