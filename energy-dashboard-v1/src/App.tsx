import { Header } from './components/Header';
import { ProductionChart } from './components/ProductionChart';
import { CertificatesPanel } from './components/CertificatesPanel';
import { TokenPanel } from './components/TokenPanel';
import { useLiveData } from './hooks/useLiveData';
import { mockInstallation } from './data/mockData';
import './App.css';

function StatCard({ label, value, unit, accent }: { label: string; value: string; unit?: string; accent?: string }) {
  return (
    <div className="stat-card">
      <span className="stat-card-label">{label}</span>
      <div className="stat-card-value" style={{ color: accent || '#fff' }}>
        {value}
        {unit && <span className="stat-card-unit">{unit}</span>}
      </div>
    </div>
  );
}

function App() {
  const { token, records, lastBlock } = useLiveData();
  const inst = mockInstallation;

  const totalToday = records
    .filter(r => {
      const d = new Date(r.timestamp);
      const today = new Date();
      return d.toDateString() === today.toDateString();
    })
    .reduce((s, r) => s + r.kwh, 0);

  return (
    <div className="app">
      <Header lastBlock={lastBlock} />

      {/* KPI strip */}
      <div className="kpi-strip">
        <StatCard label="GENERADO HOY" value={totalToday.toFixed(1)} unit="kWh" accent="#00ff88" />
        <StatCard label="TOTAL GENERADO" value={inst.totalGenerated.toLocaleString('es-ES')} unit="kWh" />
        <StatCard label="TOKENS DISPONIBLES" value={token.balance.toLocaleString('es-ES')} unit="kWh" accent="#38bdf8" />
        <StatCard label="CERTIFICADOS EMITIDOS" value="5" accent="#a78bfa" />
        <StatCard label="CO₂ EVITADO" value={(inst.totalGenerated * 0.233).toFixed(0)} unit="kg" accent="#fb923c" />
      </div>

      {/* Main grid */}
      <main className="main-grid">
        <div className="col-wide">
          <ProductionChart records={records} />
          <CertificatesPanel />
        </div>
        <div className="col-narrow">
          <TokenPanel token={token} />
        </div>
      </main>

      <footer className="dashboard-footer">
        <span>EnergyChain MVP · Máster en Blockchain · TFM 5</span>
        <span className="footer-sep">·</span>
        <span>Datos simulados · Sin conexión real a blockchain</span>
      </footer>
    </div>
  );
}

export default App;
