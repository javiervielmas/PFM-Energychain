# EnergyChain Dashboard — TFM 5

Dashboard frontend para la Plataforma Blockchain de Trazabilidad Energética y Certificados Verdes.

## Stack
- **React 18** + **TypeScript**
- **Vite 5** (bundler y dev server)
- Canvas API nativo (sin dependencias de charting)
- Datos mock simulados (sin conexión a blockchain)

## Estructura

```
src/
├── types/          # Interfaces TypeScript
├── data/           # Datos mock + helpers
├── hooks/          # useLiveData (simulación en tiempo real)
└── components/
    ├── Header.tsx           # Cabecera con info de instalación y bloque
    ├── ProductionChart.tsx  # Gráfica de línea histórica (Canvas)
    ├── CertificatesPanel.tsx # Tabla de certificados verdes
    └── TokenPanel.tsx       # Panel de tokens de energía con animaciones
```

## Uso

```bash
npm install
npm run dev
```

Abre http://localhost:5173

## Próximos pasos
- [ ] Conectar con smart contract via ethers.js / viem
- [ ] WebSocket para datos en tiempo real desde el backend
- [ ] Módulo de mercado P2P (compra/venta de certificados)
- [ ] Autenticación con wallet (MetaMask / WalletConnect)
