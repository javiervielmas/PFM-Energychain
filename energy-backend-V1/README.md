# EnergyChain Backend — TFM 5

Backend NestJS que sincroniza eventos del smart contract `RenewableEnergy.sol` con PostgreSQL y expone una API REST.

## Stack
- **NestJS** (framework Node.js)
- **TypeORM** + **PostgreSQL** (persistencia)
- **ethers.js v6** (conexión con Anvil / EVM)
- **Swagger** (documentación automática de la API)
- **@nestjs/schedule** (crons para indexer + IoT simulator)

## Arquitectura

```
src/
├── blockchain/
│   ├── abi.ts                  # ABI del contrato RenewableEnergy.sol
│   ├── blockchain.service.ts   # Conexión ethers.js (provider + signer)
│   ├── event-indexer.service.ts # Escucha y persiste eventos on-chain
│   ├── iot-simulator.service.ts # Simula sensor IoT → recordGeneration()
│   └── blockchain.module.ts
│
├── installations/
│   ├── installation.entity.ts
│   └── installations.controller.ts
│
├── generation/
│   └── generation-record.entity.ts
│
├── certificates/
│   ├── green-certificate.entity.ts
│   └── certificates.controller.ts
│
├── orders/
│   ├── trade-order.entity.ts
│   └── orders.controller.ts
│
├── database/
│   └── indexer-state.entity.ts  # Último bloque procesado
│
├── app.module.ts
└── main.ts
```

## Configuración

```bash
cp .env.example .env
# Editar .env con las direcciones de tu despliegue local
```

Variables clave:
| Variable | Descripción |
|---|---|
| `RPC_URL` | RPC de Anvil (`http://localhost:8545`) |
| `CONTRACT_ADDRESS` | Address del contrato desplegado |
| `RELAYER_PRIVATE_KEY` | Clave privada del relayer (cuenta 0 de Anvil) |
| `START_BLOCK` | Bloque desde el que empezar a indexar |
| `IOT_INSTALLATION_ID` | ID de la instalación que simula el IoT |

## Arranque rápido

```bash
# 1. Levantar PostgreSQL con Docker
docker-compose up -d postgres

# 2. Instalar dependencias
npm install

# 3. Arrancar Anvil (en otra terminal, desde el proyecto energy-sc)
anvil

# 4. Desplegar el contrato (en otra terminal, desde energy-sc)
forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast

# 5. Copiar la address del contrato al .env
#    cat energy-sc/deployments/latest.json

# 6. Arrancar el backend
npm run start:dev
```

## API Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/v1/installations` | Todas las instalaciones |
| GET | `/api/v1/installations/:id` | Instalación por ID |
| GET | `/api/v1/installations/:id/records` | Registros de generación |
| GET | `/api/v1/installations/:id/stats` | Estadísticas (24h, 30d) |
| GET | `/api/v1/certificates` | Todos los certificados |
| GET | `/api/v1/certificates?status=Valid` | Filtrar por estado |
| GET | `/api/v1/certificates/:id` | Certificado por ID |
| GET | `/api/v1/certificates/:id/verify` | Verificar on-chain |
| GET | `/api/v1/orders` | Todas las órdenes P2P |
| GET | `/api/v1/orders/active` | Órdenes abiertas |
| GET | `/api/v1/orders/:id` | Orden por ID |

**Swagger UI:** http://localhost:3000/api/docs

## Cómo funciona el indexer

1. Al arrancar, `EventIndexerService` lee el último bloque procesado desde la tabla `indexer_state`.
2. Procesa los bloques pendientes en lotes de 500 bloques.
3. Cada 10 segundos (cron) verifica si hay bloques nuevos.
4. Paralelamente, registra listeners en tiempo real para eventos futuros.
5. Los manejadores son idempotentes (verifican si el registro ya existe antes de insertar).

## IoT Simulator

`IotSimulatorService` ejecuta un cron cada minuto que:
1. Calcula la producción solar simulada según la hora (curva senoidal día/noche).
2. Llama a `recordGeneration()` en el smart contract firmando con la clave del relayer.
3. El `EventIndexerService` detecta el evento `EnergyGenerated` y lo persiste en PostgreSQL.
