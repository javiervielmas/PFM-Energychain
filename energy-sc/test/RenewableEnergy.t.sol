// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/RenewableEnergy.sol";

contract RenewableEnergyTest is Test {
    RenewableEnergy public re;

    // Actores de prueba
    address public admin = address(1);
    address public producer = address(2);
    address public consumer = address(3);
    address public prosumer = address(4);
    address public other = address(5);

    // Helpers de tiempo
    uint256 constant DAY = 86400;
    uint256 constant WEEK = 7 * DAY;

    // Defaults para instalaciones
    string constant INST_NAME = "Planta Solar Almocita";
    string constant INST_LOCATION = "Almeria, Espana";
    uint256 constant INST_CAPACITY = 50; // kW

    // ─────────────────────────────────────────────────────────────
    //  SETUP
    // ─────────────────────────────────────────────────────────────

    function setUp() public {
        vm.startPrank(admin);
        re = new RenewableEnergy();
        vm.stopPrank();

        // Ubicamos el timestamp en el futuro para que las restas de períodos
        // en los certificados no provoquen underflow en los tests.  Elegimos
        // un valor suficientemente grande (> 1 año) para cubrir todos los
        // casos de prueba.
        vm.warp(365 days);

        // Financiar cuentas de prueba
        vm.deal(consumer, 100 ether);
        vm.deal(prosumer, 100 ether);
        vm.deal(producer, 10 ether);
    }

    // ─────────────────────────────────────────────────────────────
    //  HELPERS INTERNOS
    // ─────────────────────────────────────────────────────────────

    function _registerProducer() internal {
        vm.prank(producer);
        re.registerActor("Productor Solar", "Producer");
    }

    function _registerConsumer() internal {
        vm.prank(consumer);
        re.registerActor("Consumidor Norte", "Consumer");
    }

    function _registerProsumer() internal {
        vm.prank(prosumer);
        re.registerActor("Prosumidor Centro", "Prosumer");
    }

    function _registerInstallation() internal returns (uint256) {
        vm.prank(producer);
        return
            re.registerInstallation(
                INST_NAME,
                INST_LOCATION,
                RenewableEnergy.EnergySource.Solar,
                INST_CAPACITY
            );
    }

    function _recordGeneration(
        uint256 installId,
        uint256 kwh
    ) internal returns (uint256) {
        vm.prank(producer);
        return re.recordGeneration(installId, kwh, 225, "Soleado");
    }

    function _issueCertificate(
        uint256 installId,
        uint256 kwh
    ) internal returns (uint256) {
        // Aseguramos que el timestamp sea alto antes de calcular periodos para
        // no arriesgarnos a underflow aunque ya lo llevemos al futuro en setUp.
        vm.warp(block.timestamp + WEEK);
        vm.prank(producer);
        return
            re.issueGreenCertificate(
                installId,
                kwh,
                block.timestamp - WEEK,
                block.timestamp,
                "ipfs://QmFakeHash"
            );
    }

    function _createOrder(
        uint256 certId,
        uint256 pricePerKwh
    ) internal returns (uint256) {
        vm.prank(producer);
        return re.createTradeOrder(certId, pricePerKwh);
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: ACTORES
    // ─────────────────────────────────────────────────────────────

    function testRegisterProducer() public {
        _registerProducer();
        RenewableEnergy.Actor memory actor = re.getActor(producer);
        assertEq(actor.name, "Productor Solar");
        assertEq(actor.actorType, "Producer");
        assertTrue(actor.isActive);
        assertEq(actor.actorAddress, producer);
    }

    function testRegisterConsumer() public {
        _registerConsumer();
        RenewableEnergy.Actor memory actor = re.getActor(consumer);
        assertEq(actor.actorType, "Consumer");
        assertTrue(actor.isActive);
    }

    function testRegisterProsumer() public {
        _registerProsumer();
        RenewableEnergy.Actor memory actor = re.getActor(prosumer);
        assertEq(actor.actorType, "Prosumer");
        assertTrue(actor.isActive);
    }

    function testDeactivateActor() public {
        _registerProducer();
        vm.prank(admin);
        re.deactivateActor(producer);
        assertFalse(re.getActor(producer).isActive);
    }

    function testDeactivateActorOnlyAdmin() public {
        _registerProducer();
        vm.prank(other);
        vm.expectRevert(RenewableEnergy.Unauthorized.selector);
        re.deactivateActor(producer);
    }

    function testCannotRegisterActorTwice() public {
        _registerProducer();
        vm.prank(producer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.ActorAlreadyRegistered.selector,
                producer
            )
        );
        re.registerActor("Otro nombre", "Producer");
    }

    function testRegisterActorEmptyNameReverts() public {
        vm.prank(producer);
        vm.expectRevert(RenewableEnergy.EmptyString.selector);
        re.registerActor("", "Producer");
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: INSTALACIONES
    // ─────────────────────────────────────────────────────────────

    function testRegisterSolarInstallation() public {
        uint256 id = _registerInstallation();
        assertEq(id, 1);
        RenewableEnergy.Installation memory inst = re.getInstallation(1);
        assertEq(inst.name, INST_NAME);
        assertEq(inst.location, INST_LOCATION);
        assertEq(inst.capacity, INST_CAPACITY);
        assertEq(
            uint8(inst.energySource),
            uint8(RenewableEnergy.EnergySource.Solar)
        );
        assertEq(inst.owner, producer);
        assertTrue(inst.isActive);
        assertEq(inst.totalGenerated, 0);
    }

    function testRegisterWindInstallation() public {
        vm.prank(producer);
        uint256 id = re.registerInstallation(
            "Parque Eolico",
            "Zaragoza",
            RenewableEnergy.EnergySource.Wind,
            100
        );
        assertEq(
            uint8(re.getInstallation(id).energySource),
            uint8(RenewableEnergy.EnergySource.Wind)
        );
    }

    function testRegisterHydroInstallation() public {
        vm.prank(producer);
        uint256 id = re.registerInstallation(
            "Mini Hidro",
            "Pirineos",
            RenewableEnergy.EnergySource.Hydro,
            20
        );
        assertEq(
            uint8(re.getInstallation(id).energySource),
            uint8(RenewableEnergy.EnergySource.Hydro)
        );
    }

    function testInstallationIdIncrementation() public {
        uint256 id1 = _registerInstallation();
        vm.prank(producer);
        uint256 id2 = re.registerInstallation(
            "Segunda",
            "Madrid",
            RenewableEnergy.EnergySource.Solar,
            10
        );
        assertEq(id1, 1);
        assertEq(id2, 2);
    }

    function testGetInstallation() public {
        _registerInstallation();
        RenewableEnergy.Installation memory inst = re.getInstallation(1);
        assertEq(inst.id, 1);
    }

    function testUpdateInstallationStatus() public {
        _registerInstallation();
        vm.prank(producer);
        re.updateInstallationStatus(1, false);
        assertFalse(re.getInstallation(1).isActive);

        vm.prank(producer);
        re.updateInstallationStatus(1, true);
        assertTrue(re.getInstallation(1).isActive);
    }

    function testGetOwnerInstallations() public {
        _registerInstallation();
        vm.prank(producer);
        re.registerInstallation(
            "Segunda",
            "Sevilla",
            RenewableEnergy.EnergySource.Wind,
            30
        );
        uint256[] memory ids = re.getOwnerInstallations(producer);
        assertEq(ids.length, 2);
        assertEq(ids[0], 1);
        assertEq(ids[1], 2);
    }

    function testRegisterInstallationZeroCapacityReverts() public {
        vm.prank(producer);
        vm.expectRevert(RenewableEnergy.ZeroCapacity.selector);
        re.registerInstallation(
            "Bad",
            "Somewhere",
            RenewableEnergy.EnergySource.Solar,
            0
        );
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: REGISTRO DE GENERACIÓN
    // ─────────────────────────────────────────────────────────────

    function testRecordGeneration() public {
        _registerInstallation();
        uint256 recId = _recordGeneration(1, 100);
        assertEq(recId, 1);
        RenewableEnergy.GenerationRecord memory rec = re.getGenerationRecord(1);
        assertEq(rec.kwh, 100);
        assertEq(rec.installationId, 1);
    }

    function testRecordGenerationWithTemperature() public {
        _registerInstallation();
        vm.prank(producer);
        re.recordGeneration(1, 50, -50, "Frio");
        RenewableEnergy.GenerationRecord memory rec = re.getGenerationRecord(1);
        assertEq(rec.temperature, -50);
    }

    function testRecordGenerationWithWeather() public {
        _registerInstallation();
        vm.prank(producer);
        re.recordGeneration(1, 30, 200, "Nublado");
        assertEq(re.getGenerationRecord(1).weatherConditions, "Nublado");
    }

    function testGetGenerationRecord() public {
        _registerInstallation();
        _recordGeneration(1, 75);
        RenewableEnergy.GenerationRecord memory rec = re.getGenerationRecord(1);
        assertEq(rec.id, 1);
        assertEq(rec.kwh, 75);
    }

    function testGetInstallationRecords() public {
        _registerInstallation();
        _recordGeneration(1, 10);
        _recordGeneration(1, 20);
        RenewableEnergy.GenerationRecord[] memory recs = re
            .getInstallationRecords(1);
        assertEq(recs.length, 2);
        assertEq(recs[0].kwh, 10);
        assertEq(recs[1].kwh, 20);
    }

    function testGetTotalGeneration() public {
        _registerInstallation();
        _recordGeneration(1, 100);
        _recordGeneration(1, 50);
        assertEq(re.getTotalGeneration(1), 150);
    }

    function testGenerationUpdatesInstallationTotal() public {
        _registerInstallation();
        _recordGeneration(1, 200);
        assertEq(re.getInstallation(1).totalGenerated, 200);
    }

    function testOnlyOwnerCanRecordGeneration() public {
        _registerInstallation();
        vm.prank(other);
        vm.expectRevert(RenewableEnergy.Unauthorized.selector);
        re.recordGeneration(1, 100, 0, "");
    }

    function testCannotRecordGenerationForNonExistentInstallation() public {
        vm.prank(producer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.InstallationNotFound.selector,
                999
            )
        );
        re.recordGeneration(999, 100, 0, "");
    }

    function testInactiveInstallationCannotRecordGeneration() public {
        _registerInstallation();
        vm.prank(producer);
        re.updateInstallationStatus(1, false);

        vm.prank(producer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.InstallationInactive.selector,
                1
            )
        );
        re.recordGeneration(1, 100, 0, "");
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: TOKENS DE ENERGÍA
    // ─────────────────────────────────────────────────────────────

    function testMintEnergyTokens() public {
        vm.prank(admin);
        re.mintEnergyTokens(producer, 500);
        assertEq(re.getEnergyTokenBalance(producer), 500);
    }

    function testAutoMintOnGeneration() public {
        _registerInstallation();
        _recordGeneration(1, 100);
        assertEq(re.getEnergyTokenBalance(producer), 100);
    }

    function testTransferEnergyTokens() public {
        vm.prank(admin);
        re.mintEnergyTokens(producer, 200);
        vm.prank(producer);
        re.transferEnergyTokens(consumer, 80);
        assertEq(re.getEnergyTokenBalance(producer), 120);
        assertEq(re.getEnergyTokenBalance(consumer), 80);
    }

    function testGetEnergyTokenBalance() public {
        vm.prank(admin);
        re.mintEnergyTokens(consumer, 300);
        assertEq(re.getEnergyTokenBalance(consumer), 300);
    }

    function testCannotTransferMoreThanBalance() public {
        vm.prank(admin);
        re.mintEnergyTokens(producer, 50);
        vm.prank(producer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.InsufficientTokenBalance.selector,
                50,
                100
            )
        );
        re.transferEnergyTokens(consumer, 100);
    }

    function testTotalEnergyTokensTracking() public {
        vm.prank(admin);
        re.mintEnergyTokens(producer, 100);
        vm.prank(admin);
        re.mintEnergyTokens(consumer, 200);
        assertEq(re.totalEnergyTokens(), 300);
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: CERTIFICADOS VERDES
    // ─────────────────────────────────────────────────────────────

    function testIssueGreenCertificate() public {
        _registerInstallation();
        uint256 certId = _issueCertificate(1, 500);
        assertEq(certId, 1);
        RenewableEnergy.GreenCertificate memory cert = re.getCertificate(1);
        assertEq(cert.energyAmount, 500);
        assertEq(cert.installationId, 1);
        assertEq(cert.owner, producer);
        assertEq(
            uint8(cert.status),
            uint8(RenewableEnergy.CertificateStatus.Valid)
        );
    }

    function testCertificateIdIncrementation() public {
        _registerInstallation();
        uint256 id1 = _issueCertificate(1, 100);
        uint256 id2 = _issueCertificate(1, 200);
        assertEq(id1, 1);
        assertEq(id2, 2);
    }

    function testGetCertificate() public {
        _registerInstallation();
        _issueCertificate(1, 750);
        RenewableEnergy.GreenCertificate memory cert = re.getCertificate(1);
        assertEq(cert.id, 1);
        assertEq(cert.energyAmount, 750);
    }

    function testRetireCertificate() public {
        _registerInstallation();
        _issueCertificate(1, 300);
        vm.prank(producer);
        re.retireCertificate(1);
        assertEq(
            uint8(re.getCertificate(1).status),
            uint8(RenewableEnergy.CertificateStatus.Retired)
        );
    }

    function testCannotRetireAlreadyRetired() public {
        _registerInstallation();
        _issueCertificate(1, 300);
        vm.prank(producer);
        re.retireCertificate(1);
        vm.prank(producer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.CertificateNotValid.selector,
                1
            )
        );
        re.retireCertificate(1);
    }

    function testTransferCertificate() public {
        _registerInstallation();
        _issueCertificate(1, 400);
        vm.prank(producer);
        re.transferCertificate(1, consumer);
        assertEq(re.getCertificate(1).owner, consumer);
    }

    function testGetOwnerCertificates() public {
        _registerInstallation();
        _issueCertificate(1, 100);
        _issueCertificate(1, 200);
        uint256[] memory ids = re.getOwnerCertificates(producer);
        assertEq(ids.length, 2);
    }

    function testOnlyOwnerCanTransferCertificate() public {
        _registerInstallation();
        _issueCertificate(1, 300);
        vm.prank(other);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.CertificateNotOwned.selector,
                1,
                other
            )
        );
        re.transferCertificate(1, other);
    }

    function testCannotIssueDecertificateForNonExistentInstallation() public {
        vm.prank(producer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.InstallationNotFound.selector,
                99
            )
        );
        re.issueGreenCertificate(
            99,
            100,
            block.timestamp - WEEK,
            block.timestamp,
            ""
        );
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: MERCADO P2P
    // ─────────────────────────────────────────────────────────────

    function _setupForTrade()
        internal
        returns (uint256 orderId, uint256 certId, uint256 pricePerKwh)
    {
        _registerInstallation();
        certId = _issueCertificate(1, 100); // 100 kWh
        pricePerKwh = 1e15; // 0.001 ETH por kWh → total = 0.1 ETH
        orderId = _createOrder(certId, pricePerKwh);
    }

    function testCreateTradeOrder() public {
        (uint256 orderId, uint256 certId, uint256 price) = _setupForTrade();
        // public mapping accessor returns tuple of components, not a struct
        (
            uint256 id,
            address seller,
            uint256 certificateId,
            uint256 pricePerKwh,
            RenewableEnergy.OrderStatus status,

        ) = /*uint256 createdAt*/
            re.tradeOrders(orderId);
        assertEq(id, orderId);
        assertEq(seller, producer);
        assertEq(certificateId, certId);
        assertEq(pricePerKwh, price);
        assertEq(uint8(status), uint8(RenewableEnergy.OrderStatus.Open));
    }

    function testExecuteTrade() public {
        (uint256 orderId, uint256 certId, uint256 price) = _setupForTrade();
        uint256 totalCost = 100 * price; // 100 kWh * price

        uint256 sellerBefore = producer.balance;

        vm.prank(consumer);
        re.executeTrade{value: totalCost}(orderId);

        // Certificado ahora es del comprador
        assertEq(re.getCertificate(certId).owner, consumer);
        // Orden cerrada
        {
            (, , , , RenewableEnergy.OrderStatus status, ) = re.tradeOrders(
                orderId
            );
            assertEq(uint8(status), uint8(RenewableEnergy.OrderStatus.Filled));
        }
        // Vendedor cobró
        assertEq(producer.balance, sellerBefore + totalCost);
    }

    function testTradePayment() public {
        (uint256 orderId, , uint256 price) = _setupForTrade();
        uint256 totalCost = 100 * price;
        uint256 extra = 1 ether;

        uint256 consumerBefore = consumer.balance;

        vm.prank(consumer);
        re.executeTrade{value: totalCost + extra}(orderId);

        // Devuelve el exceso
        assertEq(consumer.balance, consumerBefore - totalCost);
    }

    function testCancelTradeOrder() public {
        (uint256 orderId, , ) = _setupForTrade();
        vm.prank(producer);
        re.cancelTradeOrder(orderId);
        {
            (, , , , RenewableEnergy.OrderStatus status, ) = re.tradeOrders(
                orderId
            );
            assertEq(
                uint8(status),
                uint8(RenewableEnergy.OrderStatus.Cancelled)
            );
        }
    }

    function testGetActiveOrders() public {
        _setupForTrade();
        RenewableEnergy.TradeOrder[] memory orders = re.getActiveOrders();
        assertEq(orders.length, 1);
    }

    function testCannotExecuteCancelledOrder() public {
        (uint256 orderId, , uint256 price) = _setupForTrade();
        vm.prank(producer);
        re.cancelTradeOrder(orderId);
        vm.prank(consumer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.OrderNotOpen.selector,
                orderId
            )
        );
        re.executeTrade{value: 100 * price}(orderId);
    }

    function testCannotExecuteFilledOrder() public {
        (uint256 orderId, , uint256 price) = _setupForTrade();
        uint256 totalCost = 100 * price;
        vm.prank(consumer);
        re.executeTrade{value: totalCost}(orderId);
        vm.prank(prosumer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.OrderNotOpen.selector,
                orderId
            )
        );
        re.executeTrade{value: totalCost}(orderId);
    }

    function testTradeTransfersCertificate() public {
        (uint256 orderId, uint256 certId, uint256 price) = _setupForTrade();
        vm.prank(consumer);
        re.executeTrade{value: 100 * price}(orderId);
        assertEq(re.getCertificate(certId).owner, consumer);
    }

    function testOnlySellerCanCancelOrder() public {
        (uint256 orderId, , ) = _setupForTrade();
        vm.prank(other);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.OrderNotOwnedBySeller.selector,
                orderId
            )
        );
        re.cancelTradeOrder(orderId);
    }

    function testInsufficientPaymentReverts() public {
        (uint256 orderId, , uint256 price) = _setupForTrade();
        vm.prank(consumer);
        vm.expectRevert(
            abi.encodeWithSelector(
                RenewableEnergy.InsufficientPayment.selector,
                100 * price,
                1
            )
        );
        re.executeTrade{value: 1}(orderId);
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: VERIFICACIÓN
    // ─────────────────────────────────────────────────────────────

    function testVerifyRenewableOrigin() public {
        _registerInstallation();
        _issueCertificate(1, 200);
        assertTrue(re.verifyRenewableOrigin(1));
    }

    function testVerifyRenewableOriginFalseIfRetired() public {
        _registerInstallation();
        _issueCertificate(1, 200);
        vm.prank(producer);
        re.retireCertificate(1);
        assertFalse(re.verifyRenewableOrigin(1));
    }

    function testVerifyRenewableOriginFalseIfNotExists() public view {
        assertFalse(re.verifyRenewableOrigin(999));
    }

    function testCalculateCertificateValue() public {
        _registerInstallation();
        _issueCertificate(1, 500); // 500 kWh
        uint256 val = re.calculateCertificateValue(1, 2e15); // 0.002 ETH/kWh
        assertEq(val, 500 * 2e15);
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: EDGE CASES
    // ─────────────────────────────────────────────────────────────

    function testRecordZeroGeneration() public {
        _registerInstallation();
        vm.prank(producer);
        uint256 recId = re.recordGeneration(1, 0, 100, "Noche");
        assertEq(re.getGenerationRecord(recId).kwh, 0);
        // No debe mintear tokens con 0 kWh
        assertEq(re.getEnergyTokenBalance(producer), 0);
    }

    function testNegativeTemperature() public {
        _registerInstallation();
        vm.prank(producer);
        re.recordGeneration(1, 10, -150, "Helada");
        assertEq(re.getGenerationRecord(1).temperature, -150);
    }

    function testMultipleGenerationsSameDay() public {
        _registerInstallation();
        _recordGeneration(1, 10);
        _recordGeneration(1, 20);
        _recordGeneration(1, 30);
        assertEq(re.getTotalGeneration(1), 60);
        assertEq(re.getInstallationRecords(1).length, 3);
    }

    function testCertificateForMultiplePeriods() public {
        _registerInstallation();
        vm.prank(producer);
        uint256 c1 = re.issueGreenCertificate(
            1,
            100,
            block.timestamp - 30 days,
            block.timestamp - 20 days,
            "ipfs://1"
        );
        vm.prank(producer);
        uint256 c2 = re.issueGreenCertificate(
            1,
            200,
            block.timestamp - 20 days,
            block.timestamp - 10 days,
            "ipfs://2"
        );
        assertEq(c1, 1);
        assertEq(c2, 2);
        assertEq(re.getCertificate(1).energyAmount, 100);
        assertEq(re.getCertificate(2).energyAmount, 200);
    }

    function testMultipleCertificatesForSameInstallation() public {
        _registerInstallation();
        for (uint256 i = 0; i < 5; i++) {
            vm.prank(producer);
            re.issueGreenCertificate(
                1,
                100,
                block.timestamp - uint256(10 - i) * WEEK,
                block.timestamp - uint256(9 - i) * WEEK,
                "ipfs://x"
            );
        }
        assertEq(re.getOwnerCertificates(producer).length, 5);
    }

    function testInvalidPeriodReverts() public {
        _registerInstallation();
        vm.prank(producer);
        vm.expectRevert(RenewableEnergy.InvalidPeriod.selector);
        re.issueGreenCertificate(
            1,
            100,
            block.timestamp,
            block.timestamp - 1,
            ""
        );
    }

    // ─────────────────────────────────────────────────────────────
    //  TESTS: FLUJOS COMPLETOS
    // ─────────────────────────────────────────────────────────────

    function testCompleteSolarEnergyFlow() public {
        // 1. Registrar actor
        _registerProducer();

        // 2. Registrar instalación
        uint256 installId = _registerInstallation();

        // 3. Registrar generación (simula 3 horas de producción)
        _recordGeneration(installId, 45);
        _recordGeneration(installId, 48);
        _recordGeneration(installId, 42);

        // 4. Verificar total y tokens
        assertEq(re.getTotalGeneration(installId), 135);
        assertEq(re.getEnergyTokenBalance(producer), 135);

        // 5. Emitir certificado verde
        uint256 certId = _issueCertificate(installId, 135);
        assertTrue(re.verifyRenewableOrigin(certId));

        // 6. Retirar certificado (consumo propio)
        vm.prank(producer);
        re.retireCertificate(certId);
        assertFalse(re.verifyRenewableOrigin(certId));
    }

    function testCompleteP2PTradingFlow() public {
        // Setup
        _registerProducer();
        _registerConsumer();
        uint256 installId = _registerInstallation();
        _recordGeneration(installId, 500);

        // Emitir certificado
        uint256 certId = _issueCertificate(installId, 500);

        // Crear orden de venta
        uint256 pricePerKwh = 1e14; // 0.0001 ETH/kWh
        uint256 orderId = _createOrder(certId, pricePerKwh);

        // Verificar orden activa
        assertEq(re.getActiveOrders().length, 1);

        // Consumidor compra
        uint256 totalCost = 500 * pricePerKwh;
        uint256 sellerBefore = producer.balance;

        vm.prank(consumer);
        re.executeTrade{value: totalCost}(orderId);

        // Verificar resultado
        assertEq(re.getCertificate(certId).owner, consumer);
        assertEq(re.getActiveOrders().length, 0);
        assertEq(producer.balance, sellerBefore + totalCost);
    }

    function testCommunityEnergyProject() public {
        // Tres productores registran instalaciones
        address prod2 = address(10);
        address prod3 = address(11);
        vm.deal(prod2, 1 ether);
        vm.deal(prod3, 1 ether);

        vm.prank(producer);
        uint256 inst1 = re.registerInstallation(
            "Solar A",
            "Almeria",
            RenewableEnergy.EnergySource.Solar,
            50
        );
        vm.prank(prod2);
        uint256 inst2 = re.registerInstallation(
            "Eolico B",
            "Zaragoza",
            RenewableEnergy.EnergySource.Wind,
            80
        );
        vm.prank(prod3);
        uint256 inst3 = re.registerInstallation(
            "Hidro C",
            "Pirineos",
            RenewableEnergy.EnergySource.Hydro,
            30
        );

        // Cada uno registra generación
        vm.prank(producer);
        re.recordGeneration(inst1, 200, 250, "Soleado");
        vm.prank(prod2);
        re.recordGeneration(inst2, 320, 180, "Ventoso");
        vm.prank(prod3);
        re.recordGeneration(inst3, 150, 120, "Normal");

        // Verificar tokens de cada uno
        assertEq(re.getEnergyTokenBalance(producer), 200);
        assertEq(re.getEnergyTokenBalance(prod2), 320);
        assertEq(re.getEnergyTokenBalance(prod3), 150);

        // Total del sistema
        assertEq(re.totalEnergyTokens(), 670);
    }

    function testMonthlyGenerationAndCertification() public {
        _registerInstallation();

        // Simula 30 días de generación (una lectura por día)
        uint256 totalKwh = 0;
        for (uint256 day = 0; day < 30; day++) {
            uint256 kwh = 100 + (day % 10) * 5; // entre 100 y 145 kWh
            vm.prank(producer);
            re.recordGeneration(1, kwh, 220, "Soleado");
            totalKwh += kwh;
        }

        // Verificar total acumulado
        assertEq(re.getTotalGeneration(1), totalKwh);
        assertEq(re.getInstallationRecords(1).length, 30);

        // Emitir certificado mensual
        vm.prank(producer);
        uint256 certId = re.issueGreenCertificate(
            1,
            totalKwh,
            block.timestamp - 30 days,
            block.timestamp,
            "ipfs://monthly-cert"
        );

        assertEq(re.getCertificate(certId).energyAmount, totalKwh);
        assertTrue(re.verifyRenewableOrigin(certId));
    }
}
