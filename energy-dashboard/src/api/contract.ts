/**
 * ABI mínimo del contrato RenewableEnergy para uso desde el frontend.
 * Solo incluye las funciones que el usuario firma con MetaMask.
 */
export const CONTRACT_ABI = [
  // Mercado P2P
  "function executeTrade(uint256 _orderId) payable",
  "function cancelTradeOrder(uint256 _orderId)",
  "function createTradeOrder(uint256 _certificateId, uint256 _pricePerKwh) returns (uint256)",

  // Certificados
  "function retireCertificate(uint256 _certificateId)",
  "function transferCertificate(uint256 _certificateId, address _to)",

  // Tokens
  "function transferEnergyTokens(address _to, uint256 _amount)",

  // Lectura (para calcular precios antes de firmar)
  "function getCertificate(uint256 _certificateId) view returns (tuple(uint256 id, uint256 installationId, uint256 energyAmount, uint256 issuedDate, uint256 periodStart, uint256 periodEnd, uint8 status, address owner, string metadataURI))",
  "function getEnergyTokenBalance(address _owner) view returns (uint256)",

  // Eventos relevantes
  "event TradeExecuted(uint256 indexed orderId, address indexed buyer, address indexed seller, uint256 totalPrice)",
  "event TradeOrderCancelled(uint256 indexed orderId, address indexed seller)",
] as const;

export const ANVIL_CHAIN_ID = parseInt(import.meta.env.VITE_CHAIN_ID ?? '31337');
export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS ?? '';

/** Configuración de la red Anvil para añadir a MetaMask */
export const ANVIL_NETWORK = {
  chainId:          `0x${ANVIL_CHAIN_ID.toString(16)}`,
  chainName:        'Anvil Local',
  nativeCurrency:   { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls:          ['http://127.0.0.1:8545'],
  blockExplorerUrls: [],
};
