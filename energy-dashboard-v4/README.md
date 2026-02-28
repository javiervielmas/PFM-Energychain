# EnergyChain Dashboard — TFM 5

Dashboard frontend para la Plataforma Blockchain de Trazabilidad Energética y Certificados Verdes.

## Stack
- **React 18** + **TypeScript**
- **Vite 5** (bundler y dev server)
- Canvas API nativo (sin dependencias de charting)
- Conectado a la **API REST del backend NestJS**

## Estructura

```
src/
├── api/
│   └── client.ts              # Cliente HTTP centralizado hacia el backend
├── types/                     # Interfaces TypeScript (alineadas con la API)
├── hooks/
│   └── useDashboard.ts        # Hook principal con polling automático cada 15s
└── components/
    ├── Header.tsx              # Cabecera con info de instalación y último bloque
    ├── ProductionChart.tsx     # Gráfica histórica de producción (Canvas)
    ├── CertificatesPanel.tsx   # Tabla de certificados verdes indexados
    ├── TokenPanel.tsx          # Panel de tokens ERC-20 con estadísticas
    └── StatusComponents.tsx    # Pantallas de carga, error y badge de sincronización
```

## Configuración

```bash
cp .env.example .env
```

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `VITE_API_URL` | URL base del backend NestJS | `http://localhost:3000/api/v1` |
| `VITE_INSTALLATION_ID` | ID on-chain de la instalación a mostrar | `1` |

## Arranque

```bash
# Requisito: el backend debe estar corriendo primero
# Ver README del proyecto energy-backend

npm install
npm run dev
```

Abre http://localhost:5173

## Arquitectura del proyecto completo

El dashboard es la capa de presentación de un sistema de tres partes:

```
┌─────────────────────────────────────────────────────────┐
│  Frontend (este proyecto)                                │
│  React + Vite · Puerto 5173                              │
│  Polling cada 15s → API REST                             │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP / JSON
┌───────────────────────▼─────────────────────────────────┐
│  Backend (energy-backend)                                │
│  NestJS · Puerto 3000                                    │
│  API REST + Event Indexer + IoT Simulator                │
│  PostgreSQL para persistencia                            │
└───────────────────────┬─────────────────────────────────┘
                        │ ethers.js v6 / RPC
┌───────────────────────▼─────────────────────────────────┐
│  Blockchain (energy-sc)                                  │
│  Anvil (local) · Puerto 8545                             │
│  Contrato RenewableEnergy.sol                            │
│  IoT Simulator → recordGeneration() cada minuto          │
└─────────────────────────────────────────────────────────┘
```

## Funcionalidades implementadas

- **Producción histórica** — Gráfica de línea con los últimos 14 días de generación, construida desde la API `/installations/:id/stats`.
- **Certificados verdes** — Tabla completa con estado (Válido / Retirado / Revocado), propietario, hash de transacción y resumen por estado.
- **Tokens de energía** — Panel con total minteado on-chain, capacidad de la instalación, CO₂ evitado y estado activo/inactivo.
- **KPI strip** — 5 métricas en tiempo real: generado hoy, total acumulado, tokens minteados, certificados emitidos y CO₂ evitado.
- **Polling automático** — Refresco de datos cada 15 segundos sin recargar la página.
- **Refresco manual** — Botón "↻ Refrescar ahora" en el footer para forzar una actualización inmediata.
- **Estados de carga y error** — Pantalla de carga al inicio, pantalla de error con instrucciones si el backend no responde.
- **Badge de sincronización** — Indicador en el footer que muestra la hora del último sync y si está sincronizando.
