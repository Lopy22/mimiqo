// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {Bay} from "../src/Bay.sol";
import {Distributor} from "../src/Distributor.sol";
import {InkVenue} from "../src/InkVenue.sol";
import {Mimiq} from "../src/Mimiq.sol";
import {MimiqWallet} from "../src/MimiqWallet.sol";
import {Router} from "../src/Router.sol";
import {SpotPriceOracle} from "../src/oracle/SpotPriceOracle.sol";

/// @notice Deploys Mimiqo to Ink mainnet 57073 against an existing Hookit $MIMQ token.
///         Does not deploy a mock token or mock meme pools. Refuses every other chain.
///         Run only through script/deploy-ink-mainnet.mjs. This script never broadcasts by itself
///         unless the wrapper is given INK_MAINNET_BROADCAST=1.
contract DeployInkMainnet is Script {
    function run() external {
        require(block.chainid == 57073, "Refusing to deploy: Ink mainnet 57073 only");

        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(pk);
        address mimq = vm.envAddress("MIMQ_TOKEN");
        require(mimq != address(0), "MIMQ_TOKEN");
        require(mimq.code.length > 0, "MIMQ_TOKEN code");

        address hookitRouter = vm.envOr("HOOKIT_ROUTER", address(0x163e77A0Ac77dC88c918527038feac6E8AEB80E8));
        address factory = vm.envOr("HOOKIT_FACTORY", address(0x8098eD381d8145682618Eb2de779dB0d06d4050a));
        uint256 launchId = vm.envUint("MIMQ_LAUNCH_ID");
        require(launchId > 0, "MIMQ_LAUNCH_ID");
        uint256 nativeUsd = vm.envOr("NATIVE_USD", uint256(0));
        require(nativeUsd > 0, "NATIVE_USD");
        uint256 liquidity = vm.envOr("MIMQ_LIQUIDITY_WEI", uint256(0));
        address creator = vm.envOr("MIMQ_CREATOR", deployer);

        vm.startBroadcast(pk);

        Distributor distributor = new Distributor();
        InkVenue venue = new InkVenue(hookitRouter, factory);
        Mimiq echoNft = new Mimiq();
        MimiqWallet implementation = new MimiqWallet();
        SpotPriceOracle oracle = new SpotPriceOracle(nativeUsd * 1e18);
        Bay bay = new Bay(
            address(echoNft),
            mimq,
            address(oracle),
            address(venue),
            address(implementation),
            address(distributor),
            deployer
        );
        echoNft.setBay(address(bay));
        distributor.setBay(address(bay));
        Router router = new Router(address(venue));
        bay.setAllowedTarget(address(router), true);
        venue.setMarket(mimq, creator, launchId, liquidity, 500, true);

        vm.stopBroadcast();

        console2.log("CHAIN", block.chainid);
        console2.log("DEPLOYER", deployer);
        console2.log("ECHO_TOKEN", mimq);
        console2.log("ORACLE", address(oracle));
        console2.log("VENUE", address(venue));
        console2.log("ECHO_NFT", address(echoNft));
        console2.log("WALLET_IMPL", address(implementation));
        console2.log("BAY", address(bay));
        console2.log("DISTRIBUTOR", address(distributor));
        console2.log("ROUTER", address(router));
        console2.log("HOOKIT_ROUTER", hookitRouter);
        console2.log("HOOKIT_FACTORY", factory);
        console2.log("MIMQ_LAUNCH_ID", launchId);
        console2.log("NATIVE_USD", nativeUsd);
    }
}
