/**
 * ABI mínimo del contrato RenewableEnergy.sol
 * Incluye todos los eventos y las funciones que consume el backend.
 * Generado desde: forge build → out/RenewableEnergy.sol/RenewableEnergy.json
 */
export const RENEWABLE_ENERGY_ABI = [
  // ─── Eventos ──────────────────────────────────────────────────
  "event ActorRegistered(address indexed actorAddress, string name, string actorType)",
  "event ActorDeactivated(address indexed actorAddress)",

  "event InstallationRegistered(uint256 indexed installationId, address indexed owner, string name, uint8 energySource)",
  "event InstallationStatusUpdated(uint256 indexed installationId, bool isActive)",

  "event EnergyGenerated(uint256 indexed recordId, uint256 indexed installationId, uint256 kwh, uint256 timestamp)",
  "event EnergyTokensMinted(address indexed recipient, uint256 amount)",
  "event EnergyTokensTransferred(address indexed from, address indexed to, uint256 amount)",

  "event GreenCertificateIssued(uint256 indexed certificateId, uint256 indexed installationId, uint256 energyAmount, address indexed owner)",
  "event CertificateRetired(uint256 indexed certificateId, address indexed owner)",
  "event CertificateRevoked(uint256 indexed certificateId)",
  "event CertificateTransferred(uint256 indexed certificateId, address indexed from, address indexed to)",

  "event TradeOrderCreated(uint256 indexed orderId, address indexed seller, uint256 certificateId, uint256 pricePerKwh)",
  "event TradeExecuted(uint256 indexed orderId, address indexed buyer, address indexed seller, uint256 totalPrice)",
  "event TradeOrderCancelled(uint256 indexed orderId, address indexed seller)",

  // ─── Funciones de lectura (view) ──────────────────────────────
  "function admin() view returns (address)",
  "function getInstallation(uint256 _installationId) view returns (tuple(uint256 id, address owner, string name, string location, uint8 energySource, uint256 capacity, uint256 dateRegistered, uint256 totalGenerated, bool isActive))",
  "function getGenerationRecord(uint256 _recordId) view returns (tuple(uint256 id, uint256 installationId, uint256 kwh, uint256 timestamp, int256 temperature, string weatherConditions))",
  "function getCertificate(uint256 _certificateId) view returns (tuple(uint256 id, uint256 installationId, uint256 energyAmount, uint256 issuedDate, uint256 periodStart, uint256 periodEnd, uint8 status, address owner, string metadataURI))",
  "function getEnergyTokenBalance(address _owner) view returns (uint256)",
  "function getTotalGeneration(uint256 _installationId) view returns (uint256)",
  "function getActiveOrders() view returns (tuple(uint256 id, address seller, uint256 certificateId, uint256 pricePerKwh, uint8 status, uint256 createdAt)[])",
  "function verifyRenewableOrigin(uint256 _certificateId) view returns (bool)",
  "function totalEnergyTokens() view returns (uint256)",
  "function nextCertificateId() view returns (uint256)",
  "function nextOrderId() view returns (uint256)",

  // ─── Funciones de escritura ────────────────────────────────────
  "function registerActor(string _name, string _actorType)",
  "function registerInstallation(string _name, string _location, uint8 _source, uint256 _capacity) returns (uint256)",
  "function recordGeneration(uint256 _installationId, uint256 _kwh, int256 _temperature, string _weatherConditions) returns (uint256)",
  "function issueGreenCertificate(uint256 _installationId, uint256 _energyAmount, uint256 _periodStart, uint256 _periodEnd, string _metadataURI) returns (uint256)",
  "function retireCertificate(uint256 _certificateId)",
  "function transferCertificate(uint256 _certificateId, address _to)",
  "function createTradeOrder(uint256 _certificateId, uint256 _pricePerKwh) returns (uint256)",
  "function executeTrade(uint256 _orderId) payable",
  "function cancelTradeOrder(uint256 _orderId)",
] as const;
