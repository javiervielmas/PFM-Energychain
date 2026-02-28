# EnergyChain Smart Contracts · TFM 5

Smart contract `RenewableEnergy.sol` para trazabilidad energética y certificados verdes en blockchain.

## Requisitos

- [Foundry](https://book.getfoundry.sh/getting-started/installation) instalado
- Solidity `^0.8.24`

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

## Estructura

```
energy-sc/
├── src/
│   └── RenewableEnergy.sol    # Contrato principal
├── test/
│   └── RenewableEnergy.t.sol  # 60+ tests completos
├── script/
│   └── Deploy.s.sol           # Script de despliegue
├── deployments/               # JSON con address desplegada
└── foundry.toml
```

## Comandos principales

```bash
# Instalar dependencias de Foundry
forge install

# Compilar
forge build

# Ejecutar todos los tests
forge test

# Tests con output detallado (ver logs)
forge test -vvv

# Tests con nombre específico
forge test --match-test testCompleteP2PTradingFlow -vvv

# Cobertura de tests
forge coverage

# Arrancar nodo local Anvil
anvil

# Desplegar en Anvil (local)
cp .env.example .env   # editar PRIVATE_KEY con clave de Anvil
forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast
```

## Funcionalidades del contrato

### Actores
- `registerActor(name, actorType)` — Registro como Producer, Consumer o Prosumer
- `deactivateActor(address)` — Solo admin

### Instalaciones
- `registerInstallation(name, location, source, capacity)` — Registra instalación renovable
- `updateInstallationStatus(id, active)` — Activar/desactivar
- `getOwnerInstallations(owner)` — Instalaciones de un propietario

### Generación (mintea tokens automáticamente)
- `recordGeneration(installId, kwh, temp, weather)` — Registro on-chain + mint de tokens
- `getInstallationRecords(installId)` — Histórico de lecturas

### Tokens ERC-20-like (1 token = 1 kWh)
- `transferEnergyTokens(to, amount)` — Transferencia entre usuarios
- `getEnergyTokenBalance(owner)` — Consulta saldo

### Certificados Verdes
- `issueGreenCertificate(installId, kwh, start, end, metadataURI)` — Emite certificado
- `retireCertificate(id)` — Retira (consumes) el certificado
- `transferCertificate(id, to)` — Transfiere propiedad
- `verifyRenewableOrigin(id)` — Verificación on-chain del origen renovable

### Mercado P2P
- `createTradeOrder(certId, pricePerKwh)` — Pone a la venta un certificado
- `executeTrade(orderId)` — Compra pagando en ETH (con refund de exceso)
- `cancelTradeOrder(orderId)` — Cancela una orden propia
- `getActiveOrders()` — Lista órdenes abiertas

## Variables de entorno (.env)

```
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
RPC_URL=http://localhost:8545
```

> La clave del ejemplo es la cuenta 0 de Anvil (sólo para desarrollo local).
