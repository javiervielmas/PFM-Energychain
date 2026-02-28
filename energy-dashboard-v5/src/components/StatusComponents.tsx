interface Props {
  message?: string;
}

export function LoadingScreen({ message = 'Conectando con la blockchain…' }: Props) {
  return (
    <div className="status-screen">
      <div className="status-spinner" />
      <p className="status-msg">{message}</p>
    </div>
  );
}

export function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="status-screen error">
      <span className="status-icon">⚠</span>
      <p className="status-msg">No se pudo conectar con el backend</p>
      <p className="status-detail">{message}</p>
      <p className="status-hint">
        Asegúrate de que el backend está corriendo en{' '}
        <code>{import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}</code>
      </p>
    </div>
  );
}

export function SyncBadge({ lastFetched, isLoading }: { lastFetched: Date | null; isLoading: boolean }) {
  if (!lastFetched) return null;
  return (
    <div className="sync-badge">
      {isLoading
        ? <><span className="sync-dot syncing" />Sincronizando…</>
        : <><span className="sync-dot live" />Actualizado {lastFetched.toLocaleTimeString('es-ES')}</>
      }
    </div>
  );
}
