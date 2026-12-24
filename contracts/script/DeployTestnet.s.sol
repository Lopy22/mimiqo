// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {Bay} from "../src/Bay.sol";
import {Distributor} from "../src/Distributor.sol";
import {Mimiq} from "../src/Mimiq.sol";
import {MimiqWallet} from "../src/MimiqWallet.sol";
import {MontraFeeAdapter} from "../src/MontraFeeAdapter.sol";
import {PoolPriceOracle} from "../src/oracle/PoolPriceOracle.sol";
import {Router} from "../src/Router.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockLaunchHook} from "../src/mocks/MockLaunchHook.sol";
import {MockVenue} from "../src/mocks/MockVenue.sol";

/// @notice Deploys Mimiqo to a supported testnet: Ink Sepolia (763373) or Elysium Testnet (99801).
///         Reverts on every other chain, including Ink mainnet 57073 and Elysium mainnet 99901.
///         Run through script/deploy-testnet.mjs so a missing key never reaches this broadcast.
contract DeployTestnet is Script {
    function run() external {
        require(
            block.chainid == 763373 || block.chainid == 99801,
            "Refusing to deploy: testnet scripts allow Ink Sepolia 763373 or Elysium Testnet 99801 only"
        );

        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(pk);
        uint256 defaultSeed = block.chainid == 763373 ? uint256(0.001 ether) : uint256(0.2 ether);
        uint256 seed = vm.envOr("SEED_NATIVE_WEI", vm.envOr("SEED_HYPE_WEI", defaultSeed));
        require(seed > 0, "seed");
        uint256 defaultUsd = block.chainid == 763373 ? uint256(3000) : uint256(20);
        uint256 nativeUsd = vm.envOr("NATIVE_USD", defaultUsd);
        require(nativeUsd > 0, "native usd");

        vm.startBroadcast(pk);

        MockERC20 echoToken = new MockERC20("Mimiqo", "MIMQ", deployer);
        MockERC20 stable = new MockERC20("Test USD", "USDC", deployer);
        Distributor distributor = new Distributor();
        MockVenue venue = new MockVenue(address(distributor), deployer);
        Mimiq echoNft = new Mimiq();
        MimiqWallet implementation = new MimiqWallet();
        PoolPriceOracle oracle = new PoolPriceOracle(address(venue), address(stable), 1 days, 1e18, 1_000_000e18);
        Bay bay = new Bay(
            address(echoNft),
            address(echoToken),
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

        MockLaunchHook hook = new MockLaunchHook();
        MontraFeeAdapter adapter = new MontraFeeAdapter(address(distributor), address(hook), deployer);

        // $MIMQ pool: equal native coin and MIMQ, so 1 MIMQ starts at 1 native. The stable pool prices the native coin.
        // Log keys stay ECHO_TOKEN and ECHO_NFT so they match deployments/<chainId>.json.
        echoToken.mint(deployer, 1_000_000 ether);
        echoToken.approve(address(venue), type(uint256).max);
        venue.list(address(echoToken), deployer, 100, 100);
        venue.addLiquidity{value: seed}(address(echoToken), seed);

        // Stable pool used by the native/USD oracle. seed native against seed * nativeUsd USDC
        // keeps the practice price at nativeUsd dollars. Elysium stays $20. Ink Sepolia uses $3,000.
        uint256 stableTokens = seed * nativeUsd;
        stable.mint(deployer, stableTokens);
        stable.approve(address(venue), type(uint256).max);
        venue.list(address(stable), deployer, 0, 0);
        venue.addLiquidity{value: seed}(address(stable), stableTokens);
        oracle.poke();
        bay.checkpointPrice();

        // A few meme coins the engine can watch. Creator is the deployer, not a future holder.
        address kelp = _seedMeme(venue, "Kelp", "KELP", deployer, seed);
        address drift = _seedMeme(venue, "Drift", "DRIFT", deployer, seed);
        address glass = _seedMeme(venue, "Glass", "GLASS", deployer, seed);

        vm.stopBroadcast();

        console2.log("CHAIN", block.chainid);
        console2.log("DEPLOYER", deployer);
        console2.log("ECHO_TOKEN", address(echoToken));
        console2.log("STABLE", address(stable));
        console2.log("ORACLE", address(oracle));
        console2.log("VENUE", address(venue));
        console2.log("ECHO_NFT", address(echoNft));
        console2.log("WALLET_IMPL", address(implementation));
        console2.log("BAY", address(bay));
        console2.log("DISTRIBUTOR", address(distributor));
        console2.log("ROUTER", address(router));
        console2.log("HOOK", address(hook));
        console2.log("ADAPTER", address(adapter));
        console2.log("MEME_KELP", kelp);
        console2.log("MEME_DRIFT", drift);
        console2.log("MEME_GLASS", glass);
        console2.log("SEED", seed);
        console2.log("NATIVE_USD", nativeUsd);
    }

    function _seedMeme(MockVenue venue, string memory name, string memory symbol, address creator, uint256 seed)
        internal
        returns (address token)
    {
        token = venue.launch(name, symbol, creator, 100, 100);
        venue.mintMeme(token, creator, 1_000_000 ether);
        MockERC20(token).approve(address(venue), type(uint256).max);
        venue.addLiquidity{value: seed}(token, 1_000_000 ether);
    }
}
