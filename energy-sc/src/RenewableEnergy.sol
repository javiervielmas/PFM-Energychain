// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title RenewableEnergy - Plataforma Blockchain para Trazabilidad Energética y Certificados Verdes
/// @author TFM 5 · Máster en Blockchain
/// @notice Gestiona instalaciones renovables, registro de generación, tokens de energía,
///         certificados verdes verificables y un mercado P2P entre prosumidores.

contract RenewableEnergy {

    // ─────────────────────────────────────────────────────────────
    //  ENUMS
    // ─────────────────────────────────────────────────────────────

    enum EnergySource      { Solar, Wind, Hydro, Biomass, Geothermal }
    enum CertificateStatus { Valid, Retired, Revoked }
    enum OrderStatus       { Open, Filled, Cancelled }

    // ─────────────────────────────────────────────────────────────
    //  STRUCTS
    // ─────────────────────────────────────────────────────────────

    struct Installation {
        uint256      id;
        address      owner;
        string       name;
        string       location;
        EnergySource energySource;
        uint256      capacity;        // Capacidad instalada en kW
        uint256      dateRegistered;
        uint256      totalGenerated;  // Total kWh acumulados on-chain
        bool         isActive;
    }

    struct GenerationRecord {
        uint256 id;
        uint256 installationId;
        uint256 kwh;
        uint256 timestamp;
        int256  temperature;       // Temperatura ambiente × 10 (ej: 225 = 22.5°C)
        string  weatherConditions; // "Soleado", "Nublado", etc.
    }

    struct GreenCertificate {
        uint256           id;
        uint256           installationId;
        uint256           energyAmount;  // kWh certificados
        uint256           issuedDate;
        uint256           periodStart;
        uint256           periodEnd;
        CertificateStatus status;
        address           owner;
        string            metadataURI;  // IPFS con detalles del certificado
    }

    struct TradeOrder {
        uint256     id;
        address     seller;
        uint256     certificateId;
        uint256     pricePerKwh;   // Precio en wei por kWh
        OrderStatus status;
        uint256     createdAt;
    }

    struct Actor {
        address actorAddress;
        string  name;
        string  actorType;  // "Producer", "Consumer", "Prosumer"
        bool    isActive;
    }

    // ─────────────────────────────────────────────────────────────
    //  STATE VARIABLES
    // ─────────────────────────────────────────────────────────────

    address public admin;

    uint256 public nextInstallationId  = 1;
    uint256 public nextRecordId        = 1;
    uint256 public nextCertificateId   = 1;
    uint256 public nextOrderId         = 1;

    // Entidades
    mapping(uint256 => Installation)    public installations;
    mapping(uint256 => GenerationRecord) public generationRecords;
    mapping(uint256 => GreenCertificate) public certificates;
    mapping(uint256 => TradeOrder)       public tradeOrders;
    mapping(address => Actor)            public actors;

    // Índices auxiliares
    mapping(uint256 => uint256[]) public installationRecordIds; // installationId → recordIds[]
    mapping(address => uint256[]) public ownerInstallationIds;  // owner → installationIds[]
    mapping(address => uint256[]) public ownerCertificateIds;   // owner → certificateIds[]

    // Órdenes abiertas
    uint256[] private _openOrderIds;

    // Tokens ERC-20-like (1 token = 1 kWh)
    mapping(address => uint256) public energyTokenBalance;
    uint256 public totalEnergyTokens;

    // ─────────────────────────────────────────────────────────────
    //  EVENTS
    // ─────────────────────────────────────────────────────────────

    event ActorRegistered(
        address indexed actorAddress,
        string name,
        string actorType
    );
    event ActorDeactivated(address indexed actorAddress);

    event InstallationRegistered(
        uint256 indexed installationId,
        address indexed owner,
        string name,
        EnergySource energySource
    );
    event InstallationStatusUpdated(uint256 indexed installationId, bool isActive);

    event EnergyGenerated(
        uint256 indexed recordId,
        uint256 indexed installationId,
        uint256 kwh,
        uint256 timestamp
    );

    event EnergyTokensMinted(address indexed recipient, uint256 amount);
    event EnergyTokensTransferred(address indexed from, address indexed to, uint256 amount);

    event GreenCertificateIssued(
        uint256 indexed certificateId,
        uint256 indexed installationId,
        uint256 energyAmount,
        address indexed owner
    );
    event CertificateRetired(uint256 indexed certificateId, address indexed owner);
    event CertificateRevoked(uint256 indexed certificateId);
    event CertificateTransferred(
        uint256 indexed certificateId,
        address indexed from,
        address indexed to
    );

    event TradeOrderCreated(
        uint256 indexed orderId,
        address indexed seller,
        uint256 certificateId,
        uint256 pricePerKwh
    );
    event TradeExecuted(
        uint256 indexed orderId,
        address indexed buyer,
        address indexed seller,
        uint256 totalPrice
    );
    event TradeOrderCancelled(uint256 indexed orderId, address indexed seller);

    // ─────────────────────────────────────────────────────────────
    //  ERRORS
    // ─────────────────────────────────────────────────────────────

    error Unauthorized();
    error InstallationNotFound(uint256 id);
    error InstallationInactive(uint256 id);
    error CertificateNotFound(uint256 id);
    error CertificateNotValid(uint256 id);
    error CertificateNotOwned(uint256 id, address caller);
    error OrderNotFound(uint256 id);
    error OrderNotOpen(uint256 id);
    error OrderNotOwnedBySeller(uint256 id);
    error InsufficientPayment(uint256 required, uint256 sent);
    error InsufficientTokenBalance(uint256 available, uint256 requested);
    error InvalidPeriod();
    error ZeroAmount();
    error ZeroCapacity();
    error EmptyString();
    error ActorAlreadyRegistered(address actor);

    // ─────────────────────────────────────────────────────────────
    //  MODIFIERS
    // ─────────────────────────────────────────────────────────────

    modifier onlyAdmin() {
        if (msg.sender != admin) revert Unauthorized();
        _;
    }

    modifier onlyInstallationOwner(uint256 _installationId) {
        if (installations[_installationId].id == 0) revert InstallationNotFound(_installationId);
        if (installations[_installationId].owner != msg.sender) revert Unauthorized();
        _;
    }

    modifier installationExists(uint256 _installationId) {
        if (installations[_installationId].id == 0) revert InstallationNotFound(_installationId);
        _;
    }

    modifier installationActive(uint256 _installationId) {
        if (!installations[_installationId].isActive) revert InstallationInactive(_installationId);
        _;
    }

    modifier certificateExists(uint256 _certificateId) {
        if (certificates[_certificateId].id == 0) revert CertificateNotFound(_certificateId);
        _;
    }

    // ─────────────────────────────────────────────────────────────
    //  CONSTRUCTOR
    // ─────────────────────────────────────────────────────────────

    constructor() {
        admin = msg.sender;
    }

    // ─────────────────────────────────────────────────────────────
    //  GESTIÓN DE ACTORES
    // ─────────────────────────────────────────────────────────────

    /// @notice Registra un nuevo actor en el sistema (Producer, Consumer, Prosumer)
    function registerActor(string memory _name, string memory _actorType) external {
        if (bytes(_name).length == 0) revert EmptyString();
        if (bytes(_actorType).length == 0) revert EmptyString();
        if (actors[msg.sender].actorAddress != address(0)) revert ActorAlreadyRegistered(msg.sender);

        actors[msg.sender] = Actor({
            actorAddress: msg.sender,
            name: _name,
            actorType: _actorType,
            isActive: true
        });

        emit ActorRegistered(msg.sender, _name, _actorType);
    }

    /// @notice Retorna los datos de un actor dado su dirección
    function getActor(address _actorAddress) external view returns (Actor memory) {
        return actors[_actorAddress];
    }

    /// @notice El admin puede desactivar un actor
    function deactivateActor(address _actorAddress) external onlyAdmin {
        actors[_actorAddress].isActive = false;
        emit ActorDeactivated(_actorAddress);
    }

    // ─────────────────────────────────────────────────────────────
    //  GESTIÓN DE INSTALACIONES
    // ─────────────────────────────────────────────────────────────

    /// @notice Registra una nueva instalación renovable
    /// @return installationId ID asignado a la instalación
    function registerInstallation(
        string memory _name,
        string memory _location,
        EnergySource  _source,
        uint256       _capacity
    ) external returns (uint256) {
        if (bytes(_name).length == 0)     revert EmptyString();
        if (bytes(_location).length == 0) revert EmptyString();
        if (_capacity == 0)               revert ZeroCapacity();

        uint256 id = nextInstallationId++;

        installations[id] = Installation({
            id:             id,
            owner:          msg.sender,
            name:           _name,
            location:       _location,
            energySource:   _source,
            capacity:       _capacity,
            dateRegistered: block.timestamp,
            totalGenerated: 0,
            isActive:       true
        });

        ownerInstallationIds[msg.sender].push(id);

        emit InstallationRegistered(id, msg.sender, _name, _source);
        return id;
    }

    /// @notice Retorna los datos de una instalación
    function getInstallation(uint256 _installationId)
        external view
        installationExists(_installationId)
        returns (Installation memory)
    {
        return installations[_installationId];
    }

    /// @notice El propietario puede activar/desactivar su instalación
    function updateInstallationStatus(uint256 _installationId, bool _isActive)
        external
        onlyInstallationOwner(_installationId)
    {
        installations[_installationId].isActive = _isActive;
        emit InstallationStatusUpdated(_installationId, _isActive);
    }

    /// @notice Retorna los IDs de instalaciones que pertenecen a un propietario
    function getOwnerInstallations(address _owner) external view returns (uint256[] memory) {
        return ownerInstallationIds[_owner];
    }

    // ─────────────────────────────────────────────────────────────
    //  REGISTRO DE GENERACIÓN
    // ─────────────────────────────────────────────────────────────

    /// @notice Registra una lectura de generación energética on-chain
    ///         y mintea los tokens de energía correspondientes al propietario
    /// @return recordId ID del registro creado
    function recordGeneration(
        uint256 _installationId,
        uint256 _kwh,
        int256  _temperature,
        string memory _weatherConditions
    )
        external
        onlyInstallationOwner(_installationId)
        installationActive(_installationId)
        returns (uint256)
    {
        uint256 id = nextRecordId++;

        generationRecords[id] = GenerationRecord({
            id:                id,
            installationId:    _installationId,
            kwh:               _kwh,
            timestamp:         block.timestamp,
            temperature:       _temperature,
            weatherConditions: _weatherConditions
        });

        installationRecordIds[_installationId].push(id);
        installations[_installationId].totalGenerated += _kwh;

        // Minteo automático de tokens si se generó energía
        if (_kwh > 0) {
            _mintEnergyTokens(msg.sender, _kwh);
        }

        emit EnergyGenerated(id, _installationId, _kwh, block.timestamp);
        return id;
    }

    /// @notice Retorna un registro de generación por su ID
    function getGenerationRecord(uint256 _recordId) external view returns (GenerationRecord memory) {
        return generationRecords[_recordId];
    }

    /// @notice Retorna todos los registros de generación de una instalación
    function getInstallationRecords(uint256 _installationId)
        external view
        installationExists(_installationId)
        returns (GenerationRecord[] memory)
    {
        uint256[] memory ids = installationRecordIds[_installationId];
        GenerationRecord[] memory records = new GenerationRecord[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            records[i] = generationRecords[ids[i]];
        }
        return records;
    }

    /// @notice Retorna el total de kWh generados por una instalación
    function getTotalGeneration(uint256 _installationId)
        external view
        installationExists(_installationId)
        returns (uint256)
    {
        return installations[_installationId].totalGenerated;
    }

    // ─────────────────────────────────────────────────────────────
    //  TOKENS DE ENERGÍA (ERC-20-like interno)
    // ─────────────────────────────────────────────────────────────

    /// @dev Función interna de minteo, llamada automáticamente al registrar generación
    function _mintEnergyTokens(address _recipient, uint256 _amount) internal {
        energyTokenBalance[_recipient] += _amount;
        totalEnergyTokens += _amount;
        emit EnergyTokensMinted(_recipient, _amount);
    }

    /// @notice El admin puede mintear tokens manualmente (p.ej. ajustes o migraciones)
    function mintEnergyTokens(address _recipient, uint256 _amount) external onlyAdmin {
        if (_amount == 0) revert ZeroAmount();
        _mintEnergyTokens(_recipient, _amount);
    }

    /// @notice Transfiere tokens de energía entre direcciones
    function transferEnergyTokens(address _to, uint256 _amount) external {
        if (_amount == 0) revert ZeroAmount();
        uint256 balance = energyTokenBalance[msg.sender];
        if (balance < _amount) revert InsufficientTokenBalance(balance, _amount);

        energyTokenBalance[msg.sender] -= _amount;
        energyTokenBalance[_to] += _amount;

        emit EnergyTokensTransferred(msg.sender, _to, _amount);
    }

    /// @notice Retorna el balance de tokens de un propietario
    function getEnergyTokenBalance(address _owner) external view returns (uint256) {
        return energyTokenBalance[_owner];
    }

    // ─────────────────────────────────────────────────────────────
    //  CERTIFICADOS VERDES
    // ─────────────────────────────────────────────────────────────

    /// @notice Emite un certificado verde para un periodo de generación dado
    /// @return certificateId ID del certificado emitido
    function issueGreenCertificate(
        uint256 _installationId,
        uint256 _energyAmount,
        uint256 _periodStart,
        uint256 _periodEnd,
        string memory _metadataURI
    )
        external
        onlyInstallationOwner(_installationId)
        returns (uint256)
    {
        if (_energyAmount == 0)          revert ZeroAmount();
        if (_periodEnd <= _periodStart)  revert InvalidPeriod();

        uint256 id = nextCertificateId++;

        certificates[id] = GreenCertificate({
            id:             id,
            installationId: _installationId,
            energyAmount:   _energyAmount,
            issuedDate:     block.timestamp,
            periodStart:    _periodStart,
            periodEnd:      _periodEnd,
            status:         CertificateStatus.Valid,
            owner:          msg.sender,
            metadataURI:    _metadataURI
        });

        ownerCertificateIds[msg.sender].push(id);

        emit GreenCertificateIssued(id, _installationId, _energyAmount, msg.sender);
        return id;
    }

    /// @notice Retira un certificado verde (lo marca como consumido/usado)
    function retireCertificate(uint256 _certificateId) external certificateExists(_certificateId) {
        GreenCertificate storage cert = certificates[_certificateId];
        if (cert.owner != msg.sender)                   revert CertificateNotOwned(_certificateId, msg.sender);
        if (cert.status != CertificateStatus.Valid)     revert CertificateNotValid(_certificateId);

        cert.status = CertificateStatus.Retired;
        emit CertificateRetired(_certificateId, msg.sender);
    }

    /// @notice Solo el admin puede revocar un certificado
    function revokeCertificate(uint256 _certificateId)
        external
        onlyAdmin
        certificateExists(_certificateId)
    {
        certificates[_certificateId].status = CertificateStatus.Revoked;
        emit CertificateRevoked(_certificateId);
    }

    /// @notice Transfiere la propiedad de un certificado válido a otra dirección
    function transferCertificate(uint256 _certificateId, address _to)
        external
        certificateExists(_certificateId)
    {
        GreenCertificate storage cert = certificates[_certificateId];
        if (cert.owner != msg.sender)               revert CertificateNotOwned(_certificateId, msg.sender);
        if (cert.status != CertificateStatus.Valid) revert CertificateNotValid(_certificateId);

        address from = cert.owner;
        cert.owner = _to;
        ownerCertificateIds[_to].push(_certificateId);

        emit CertificateTransferred(_certificateId, from, _to);
    }

    /// @notice Retorna los datos de un certificado
    function getCertificate(uint256 _certificateId)
        external view
        certificateExists(_certificateId)
        returns (GreenCertificate memory)
    {
        return certificates[_certificateId];
    }

    /// @notice Retorna los IDs de certificados de un propietario
    function getOwnerCertificates(address _owner) external view returns (uint256[] memory) {
        return ownerCertificateIds[_owner];
    }

    // ─────────────────────────────────────────────────────────────
    //  MERCADO P2P
    // ─────────────────────────────────────────────────────────────

    /// @notice El vendedor crea una orden de venta para un certificado válido
    /// @return orderId ID de la orden creada
    function createTradeOrder(uint256 _certificateId, uint256 _pricePerKwh)
        external
        certificateExists(_certificateId)
        returns (uint256)
    {
        GreenCertificate storage cert = certificates[_certificateId];
        if (cert.owner != msg.sender)               revert CertificateNotOwned(_certificateId, msg.sender);
        if (cert.status != CertificateStatus.Valid) revert CertificateNotValid(_certificateId);
        if (_pricePerKwh == 0)                      revert ZeroAmount();

        uint256 id = nextOrderId++;

        tradeOrders[id] = TradeOrder({
            id:           id,
            seller:       msg.sender,
            certificateId: _certificateId,
            pricePerKwh:  _pricePerKwh,
            status:       OrderStatus.Open,
            createdAt:    block.timestamp
        });

        _openOrderIds.push(id);

        emit TradeOrderCreated(id, msg.sender, _certificateId, _pricePerKwh);
        return id;
    }

    /// @notice El comprador ejecuta una orden pagando el precio total
    function executeTrade(uint256 _orderId) external payable {
        TradeOrder storage order = tradeOrders[_orderId];
        if (order.id == 0)                          revert OrderNotFound(_orderId);
        if (order.status != OrderStatus.Open)       revert OrderNotOpen(_orderId);

        GreenCertificate storage cert = certificates[order.certificateId];
        uint256 totalPrice = cert.energyAmount * order.pricePerKwh;

        if (msg.value < totalPrice) revert InsufficientPayment(totalPrice, msg.value);

        // Marcar orden como completada
        order.status = OrderStatus.Filled;
        _removeOpenOrder(_orderId);

        // Transferir certificado al comprador
        address seller = order.seller;
        cert.owner = msg.sender;
        ownerCertificateIds[msg.sender].push(order.certificateId);

        // Pagar al vendedor
        (bool sent, ) = payable(seller).call{value: totalPrice}("");
        require(sent, "ETH transfer failed");

        // Devolver exceso al comprador si pagó de más
        if (msg.value > totalPrice) {
            (bool refunded, ) = payable(msg.sender).call{value: msg.value - totalPrice}("");
            require(refunded, "Refund failed");
        }

        emit TradeExecuted(_orderId, msg.sender, seller, totalPrice);
        emit CertificateTransferred(order.certificateId, seller, msg.sender);
    }

    /// @notice El vendedor puede cancelar su propia orden abierta
    function cancelTradeOrder(uint256 _orderId) external {
        TradeOrder storage order = tradeOrders[_orderId];
        if (order.id == 0)                    revert OrderNotFound(_orderId);
        if (order.seller != msg.sender)       revert OrderNotOwnedBySeller(_orderId);
        if (order.status != OrderStatus.Open) revert OrderNotOpen(_orderId);

        order.status = OrderStatus.Cancelled;
        _removeOpenOrder(_orderId);

        emit TradeOrderCancelled(_orderId, msg.sender);
    }

    /// @notice Retorna todas las órdenes actualmente abiertas
    function getActiveOrders() external view returns (TradeOrder[] memory) {
        TradeOrder[] memory result = new TradeOrder[](_openOrderIds.length);
        for (uint256 i = 0; i < _openOrderIds.length; i++) {
            result[i] = tradeOrders[_openOrderIds[i]];
        }
        return result;
    }

    // ─────────────────────────────────────────────────────────────
    //  FUNCIONES AUXILIARES / VERIFICACIÓN
    // ─────────────────────────────────────────────────────────────

    /// @notice Verifica que el origen de un certificado es renovable (siempre true si existe y es válido)
    function verifyRenewableOrigin(uint256 _certificateId) external view returns (bool) {
        GreenCertificate storage cert = certificates[_certificateId];
        if (cert.id == 0) return false;
        return cert.status == CertificateStatus.Valid;
    }

    /// @notice Calcula el valor total de un certificado dado un precio por kWh
    function calculateCertificateValue(uint256 _certificateId, uint256 _pricePerKwh)
        external view
        certificateExists(_certificateId)
        returns (uint256)
    {
        return certificates[_certificateId].energyAmount * _pricePerKwh;
    }

    /// @dev Elimina un ID de la lista de órdenes abiertas (swap & pop)
    function _removeOpenOrder(uint256 _orderId) internal {
        uint256 len = _openOrderIds.length;
        for (uint256 i = 0; i < len; i++) {
            if (_openOrderIds[i] == _orderId) {
                _openOrderIds[i] = _openOrderIds[len - 1];
                _openOrderIds.pop();
                break;
            }
        }
    }

    // ─────────────────────────────────────────────────────────────
    //  RECEIVE / FALLBACK
    // ─────────────────────────────────────────────────────────────

    receive() external payable {}
}
