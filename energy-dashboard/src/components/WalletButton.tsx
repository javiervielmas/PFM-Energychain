import { WalletState } from '../hooks/useWallet';

interface Props {
  wallet: WalletState;
  onConnect: () => void;
  onDisconnect: () => void;
  onSwitchNetwork: () => void;
}

function shortenAddr(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function WalletButton({ wallet, onConnect, onDisconnect, onSwitchNetwork }: Props) {
  const { status, address, balance, error } = wallet;

  if (status === 'not_installed') {
    return (
      <a
        href="https://metamask.io/download/"
        target="_blank"
        rel="noopener noreferrer"
        className="wallet-btn not-installed"
      >
        <span className="wallet-icon">🦊</span>
        Instalar MetaMask
      </a>
    );
  }

  if (status === 'connecting') {
    return (
      <button className="wallet-btn connecting" disabled>
        <span className="btn-spinner" />
        Conectando…
      </button>
    );
  }

  if (status === 'wrong_network') {
    return (
      <button className="wallet-btn wrong-network" onClick={onSwitchNetwork}>
        <span className="wallet-warn">⚠</span>
        Red incorrecta · Cambiar a Anvil
      </button>
    );
  }

  if (status === 'connected' && address) {
    return (
      <div className="wallet-connected-group">
        <div className="wallet-info">
          <span className="wallet-addr">{shortenAddr(address)}</span>
          <span className="wallet-balance">{balance} ETH</span>
        </div>
        <button className="wallet-btn disconnect" onClick={onDisconnect} title="Desconectar wallet">
          ✕
        </button>
      </div>
    );
  }

  // disconnected
  return (
    <div className="wallet-disconnected-group">
      {error && <span className="wallet-error-hint" title={error}>⚠</span>}
      <button className="wallet-btn connect" onClick={onConnect}>
        <span className="wallet-icon">🦊</span>
        Conectar MetaMask
      </button>
    </div>
  );
}
