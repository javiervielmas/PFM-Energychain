// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/RenewableEnergy.sol";

contract DeployRenewableEnergy is Script {
    function run() external {
        // Usa la clave privada del entorno (PRIVATE_KEY en .env)
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console.log("=== EnergyChain Deployment ===");
        console.log("Deployer:", deployer);
        console.log("Chain ID:", block.chainid);

        vm.startBroadcast(deployerKey);

        RenewableEnergy re = new RenewableEnergy();

        console.log("RenewableEnergy deployed at:", address(re));
        console.log("Admin:", re.admin());

        // Seed inicial: registrar una instalacion de demo
        re.registerInstallation(
            "Planta Solar Almocita",
            "Almocita, Almeria, Espana",
            RenewableEnergy.EnergySource.Solar,
            50
        );
        console.log("Demo installation registered (ID=1)");

        vm.stopBroadcast();

        // Guardar address del contrato en un archivo JSON
        string memory json = string(
            abi.encodePacked(
                '{"RenewableEnergy":"',
                vm.toString(address(re)),
                '","deployer":"',
                vm.toString(deployer),
                '","chainId":',
                vm.toString(block.chainid),
                "}"
            )
        );
        vm.writeFile("./deployments/latest.json", json);
        console.log("Deployment info saved to deployments/latest.json");
    }
}
