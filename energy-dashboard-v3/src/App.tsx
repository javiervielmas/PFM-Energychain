import { Header }            from './components/Header';
import { ProductionChart }   from './components/ProductionChart';
import { CertificatesPanel } from './components/CertificatesPanel';
import { TokenPanel }        from './components/TokenPanel';
import { LoadingScreen, ErrorScreen, SyncBadge } from './components/StatusComponents';
import { useDashboard }      from './hooks/useDashboard';
import './App.css';

// ID de instalación activa — en una app completa vendría de un selector o de la ruta
const INSTALLATION_ID = import.meta.env.VITE_INSTALLATION_ID ?? '1';

function StatCard({ label, value, unit, accent }: { label: string; value: string; unit?: string; accent?: string }) {
  return (
    <div className="stat-card">
      <span className="stat-card-label">{label}</span>
      <div className="stat-card-value" style={{ color: accent ?? '#fff' }}>
        {value}
        {unit && <span className="stat-card-unit">{unit}</span>}
      </div>
    </div>
  );
}

function App() {
  const { installation, records, stats, certificates, lastFetched, isLoading, hasError, refetch } =
    useDashboard(INSTALLATION_ID);

  // Pantalla de carga inicial (sin datos aún)
  if (isLoading) return <LoadingScreen />;

  // Si todos los módulos fallaron, mostrar error con hint
  if (hasError) {
    const err = installation.error ?? records.error ?? 'Error de conexión';
    return <ErrorScreen message={err} />;
  }

  const inst    = installation.data;
  const recs    = records.data ?? [];
  const st      = stats.data;
  const certs   = certificates.data ?? [];
  const total   = Number(inst?.totalGenerated ?? 0);
  const last24h = Number(st?.last24hKwh ?? 0);

  return (
    <div className="app">
      <Header installation={inst} lastFetched={lastFetched} isLoading={isLoading} />

      {/* KPI strip */}
      <div className="kpi-strip">
        <StatCard label="GENERADO HOY"         value={last24h.toFixed(1)}                        unit="kWh"  accent="#00ff88" />
        <StatCard label="TOTAL GENERADO"        value={total.toLocaleString('es-ES')}             unit="kWh"                  />
        <StatCard label="TOKENS MINTEADOS"      value={total.toLocaleString('es-ES')}             unit="kWh"  accent="#38bdf8" />
        <StatCard label="CERTIFICADOS EMITIDOS" value={certs.length.toString()}                               accent="#a78bfa" />
        <StatCard label="CO₂ EVITADO"           value={(st?.co2AvoidedKg ?? 0).toLocaleString()}  unit="kg"   accent="#fb923c" />
      </div>

      <main className="main-grid">
        <div className="col-wide">
          <ProductionChart records={recs} stats={st} />
          <CertificatesPanel certificates={certs} />
        </div>
        <div className="col-narrow">
          <TokenPanel installation={inst} />
        </div>
      </main>

      <footer className="dashboard-footer">
        <div className="dashboard-footer-left">
          <span>EnergyChain MVP · Máster en Blockchain · TFM 5</span>
          <span className="footer-sep">·</span>
          <span>Instalación #{INSTALLATION_ID} · Anvil Local</span>
          <span className="footer-sep">·</span>
          <SyncBadge lastFetched={lastFetched} isLoading={isLoading} />
        </div>
        <button className="refetch-btn" onClick={refetch}>↻ Refrescar ahora</button>
      </footer>
    </div>
  );
}

export default App;
