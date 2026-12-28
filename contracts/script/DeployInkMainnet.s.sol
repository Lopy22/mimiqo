// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {Bay} from "../src/Bay.sol";
import {Distributor} from "../src/Distributor.sol";
import {InkVenue} from "../src/InkVenue.sol";
import {Mimiq} from "../src/Mimiq.sol";
import {MimiqWallet} from "../src/MimiqWallet.sol";
import {Router} from "../src/Router.sol";
import {FeedPriceOracle} from "../src/oracle/FeedPriceOracle.sol";
import {SpotPriceOracle} from "../src/oracle/SpotPriceOracle.sol";

/// @notice Deploys Mimiqo to Ink mainnet 57073 against an existing Hookit $MIMQ token.
///         Does not deploy a mock token or mock meme pools. Refuses every other chain.
contract DeployInkMainnet is Script {
    function run() external {
        require(block.chainid == 57073, "Refusing to deploy: Ink mainnet 57073 only");

        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address owner_ = vm.envAddress("OWNER_ADDRESS");
        address operator_ = vm.envAddress("OPERATOR_ADDRESS");
        require(owner_ != address(0) && operator_ != address(0), "owner/operator");
        require(owner_ != operator_, "owner==operator");

        address mimq = vm.envAddress("MIMQ_TOKEN");
        require(mimq != address(0) && mimq.code.length > 0, "MIMQ_TOKEN");

        address hookitRouter = vm.envOr("HOOKIT_ROUTER", address(0x163e77A0Ac77dC88c918527038feac6E8AEB80E8));
        address factory = vm.envOr("HOOKIT_FACTORY", address(0x8098eD381d8145682618Eb2de779dB0d06d4050a));
        address stateView = vm.envOr("INK_STATE_VIEW", address(0x76fd297e2d437cd7f76d50f01afe6160f86e9990));
        address weth = vm.envOr("WETH", address(0x4200000000000000000000000000000000000006));
        require(hookitRouter.code.length > 0, "HOOKIT_ROUTER code");
        require(factory.code.length > 0, "HOOKIT_FACTORY code");
        require(stateView.code.length > 0, "INK_STATE_VIEW code");
        require(weth.code.length > 0, "WETH code");

        uint256 launchId = vm.envUint("MIMQ_LAUNCH_ID");
        require(launchId > 0, "MIMQ_LAUNCH_ID");
        uint8 market = uint8(vm.envOr("MIMQ_MARKET", uint256(0)));
        bytes32 poolId = vm.envOr("MIMQ_POOL_ID", bytes32(0));
        uint256 nativeUsd = vm.envOr("NATIVE_USD", uint256(0));
        require(nativeUsd > 0, "NATIVE_USD");
        uint256 liquidity = vm.envOr("MIMQ_LIQUIDITY_WEI", uint256(0));
        address creator = vm.envOr("MIMQ_CREATOR", owner_);
        address feed = vm.envOr("ETH_USD_FEED", address(0x963d5d3aD2Dfd3fe759d376fF62A0963176DBdF5));
        address sequencer = vm.envOr("SEQUENCER_FEED", address(0xFB6acA74A4069b69C4383e8BE8f7D34e4aFeC3Fb));
        uint256 heartbeat = vm.envOr("ETH_USD_MAX_STALE", uint256(7200));
        require(sequencer != address(0) && sequencer.code.length > 0, "SEQUENCER_FEED code");

        vm.startBroadcast(pk);

        Distributor distributor = new Distributor();
        InkVenue venue = new InkVenue(hookitRouter, factory, stateView, weth);
        Mimiq echoNft = new Mimiq();
        MimiqWallet implementation = new MimiqWallet();
        address oracleAddr;
        if (feed != address(0)) {
            require(feed.code.length > 0, "ETH_USD_FEED code");
            FeedPriceOracle feedOracle = new FeedPriceOracle(feed, heartbeat, 100e18, 100_000e18, sequencer, 1 hours);
            oracleAddr = address(feedOracle);
            feedOracle.transferOwnership(owner_);
        } else {
            SpotPriceOracle spot = new SpotPriceOracle(nativeUsd * 1e18, 1 hours, 100e18, 100_000e18);
            spot.setKeeper(operator_);
            oracleAddr = address(spot);
            spot.transferOwnership(owner_);
        }
        Bay bay = new Bay(
            address(echoNft),
            mimq,
            oracleAddr,
            address(venue),
            address(implementation),
            address(distributor),
            operator_
        );
        echoNft.setBay(address(bay));
        distributor.setBay(address(bay));
        distributor.setWinnerShareBps(2000);
        require(distributor.winnerShareBps() == 2000, "winnerShareBps");
        Router router = new Router(address(venue));
        bay.setAllowedTarget(address(router), true);
        bay.setTokenTreasury(owner_);
        venue.setMarket(mimq, creator, launchId, market, poolId, false, liquidity, 500, true);
        venue.setSwapRouter(address(router));
        uint256 attested = vm.envOr("MIMQ_PRICE_WEI", uint256(0));
        if (attested > 0) venue.attestPrice(mimq, attested);
        if (venue.spotPriceHype(mimq) > 0) bay.checkpointPrice();

        distributor.transferOwnership(owner_);
        venue.transferOwnership(owner_);
        router.transferOwnership(owner_);
        bay.transferOwnership(owner_);

        vm.stopBroadcast();

        console2.log("CHAIN", block.chainid);
        console2.log("OWNER", owner_);
        console2.log("OPERATOR", operator_);
        console2.log("ECHO_TOKEN", mimq);
        console2.log("ORACLE", oracleAddr);
        console2.log("ETH_USD_FEED", feed);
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
        console2.log("WINNER_SHARE_BPS", distributor.winnerShareBps());
        require(distributor.winnerShareBps() == 2000, "winnerShareBps");
    }
}
