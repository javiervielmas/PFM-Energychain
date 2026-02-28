# EnergyChain Dashboard — TFM 5

Dashboard frontend para la Plataforma Blockchain de Trazabilidad Energética y Certificados Verdes.

## Stack
- **React 18** + **TypeScript**
- **Vite 5** (bundler y dev server)
- **ethers.js v6** (conexión con MetaMask y firma de transacciones)
- Canvas API nativo (gráficas sin dependencias de charting)
- Conectado a la **API REST del backend NestJS**

## Estructura

```
src/
├── api/
│   ├── client.ts              # Cliente HTTP centralizado hacia el backend
│   └── contract.ts            # ABI del contrato + config de red Anvil
├── types/                     # Interfaces TypeScript (alineadas con la API)
├── hooks/
│   ├── useDashboard.ts        # Datos de producción/certificados con polling 15s
│   ├── useMarket.ts           # Órdenes P2P + transacciones reales con MetaMask
│   └── useWallet.ts           # Gestión completa de MetaMask
└── components/
    ├── Header.tsx              # Cabecera con info de instalación + WalletButton
    ├── WalletButton.tsx        # Botón de conexión MetaMask con todos sus estados
    ├── ProductionChart.tsx     # Gráfica histórica de producción (Canvas)
    ├── CertificatesPanel.tsx   # Tabla de certificados verdes indexados
    ├── TokenPanel.tsx          # Panel de tokens ERC-20 con estadísticas
    ├── MarketPanel.tsx         # Mercado P2P completo con firma de transacciones
    └── StatusComponents.tsx    # Pantallas de carga, error y badge de sincronización
```

## Configuración

```bash
cp .env.example .env
# Editar con la address del contrato desplegado
```

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `VITE_API_URL` | URL base del backend NestJS | `http://localhost:3000/api/v1` |
| `VITE_INSTALLATION_ID` | ID on-chain de la instalación a mostrar | `1` |
| `VITE_CONTRACT_ADDRESS` | Address del contrato en Anvil | Ver `energy-sc/deployments/latest.json` |
| `VITE_CHAIN_ID` | Chain ID de la red (Anvil = 31337) | `31337` |

## Configurar MetaMask para Anvil

1. Abre MetaMask → Añadir red → Añadir red manualmente
2. Rellena estos datos:
   - **Nombre de red:** Anvil Local
   - **URL RPC:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Símbolo:** ETH
3. Importar una cuenta de Anvil (tienen 10.000 ETH de prueba):
   - En MetaMask → Importar cuenta → Clave privada
   - Pegar la clave privada de la cuenta 0 de Anvil:
     `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`

> ⚠ Esta clave es pública y solo sirve para desarrollo local. Nunca la uses en mainnet.

## Arranque

```bash
npm install
npm run dev
```

Abre http://localhost:5173

## Funcionalidades implementadas

- **Dashboard de producción** — Gráfica histórica de 14 días, KPIs, certificados y tokens.
- **Mercado P2P real** — Compra y cancelación de órdenes firmando transacciones con MetaMask.
- **Conexión MetaMask** — Detección automática, solicitud de permisos, cambio de red a Anvil, reconexión automática entre sesiones, escucha de cambios de cuenta y red.
- **Firma de transacciones** — `executeTrade()` y `cancelTradeOrder()` se firman directamente desde el navegador con la wallet del usuario.
- **Estados de la wallet** — No instalada / desconectada / conectando / red incorrecta / conectada.
- **Distinción propietario** — Las órdenes propias muestran "Cancelar mi orden" en lugar de "Comprar".
- **TX hash en tiempo real** — El modal muestra el hash de la transacción mientras espera la confirmación del bloque.
- **Polling automático** — Dashboard refresca cada 15s, mercado cada 10s.
- **Refresco manual** — Botón "↻ Refrescar ahora" en el footer.

## Arquitectura del proyecto completo

```
┌─────────────────────────────────────────────────────────┐
│  Frontend (este proyecto)                                │
│  React + Vite + ethers.js · Puerto 5173                  │
│  MetaMask → firma txs directamente en el contrato        │
│  Polling cada 10-15s → API REST para datos indexados     │
└─────────────┬───────────────────────┬───────────────────┘
              │ HTTP/JSON             │ ethers.js (MetaMask)
┌─────────────▼──────────┐  ┌────────▼───────────────────┐
│  Backend (energy-backend)│  │  Blockchain (energy-sc)    │
│  NestJS · Puerto 3000   │  │  Anvil · Puerto 8545        │
│  API REST + Indexer     │  │  RenewableEnergy.sol        │
│  IoT Simulator          │  │  IoT Simulator → txs        │
│  PostgreSQL             │  │                             │
└─────────────────────────┘  └────────────────────────────┘
```
