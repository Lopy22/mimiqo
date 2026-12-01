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

/// @notice Deploys Mimiqo to Elysium testnet (chain 99801) only.
///         Reverts on every other chain, including mainnet 99901.
///         Run through script/deploy-testnet.mjs so a missing key never reaches this broadcast.
contract DeployTestnet is Script {
    function run() external {
        require(block.chainid == 99801, "Refusing to deploy: Mimiqo phase 1 is Elysium testnet 99801 only");

        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(pk);
        uint256 seed = vm.envOr("SEED_HYPE_WEI", uint256(0.2 ether));
        require(seed > 0, "seed");

        vm.startBroadcast(pk);

        MockERC20 echoToken = new MockERC20("Mimiqo", "MIMQ", deployer);
        MockERC20 stable = new MockERC20("Test USD", "USDC", deployer);
        Distributor distributor = new Distributor();
        MockVenue venue = new MockVenue(address(distributor), deployer);
        Mimiq echoNft = new Mimiq();
        MimiqWallet implementation = new MimiqWallet();
        PoolPriceOracle oracle = new PoolPriceOracle(address(venue), address(stable));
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

        // $MIMQ pool: equal HYPE and MIMQ, so 1 MIMQ starts at 1 HYPE. The stable pool prices HYPE at $20.
        // Log keys stay ECHO_TOKEN and ECHO_NFT so they match deployments/99801.json.
        echoToken.mint(deployer, 1_000_000 ether);
        echoToken.approve(address(venue), type(uint256).max);
        venue.list(address(echoToken), deployer, 100, 100);
        venue.addLiquidity{value: seed}(address(echoToken), seed);

        // Stable pool used by the HYPE/USD oracle. `seed` HYPE against 20 * (seed/1e18) USDC
        // would vary the price. Keep it simple: 1 HYPE : 20 USDC when seed is 1 ether => $20.
        // If SEED_HYPE_WEI changes, USDC liquidity scales so the price stays $20.
        uint256 stableTokens = seed * 20;
        stable.mint(deployer, stableTokens);
        stable.approve(address(venue), type(uint256).max);
        venue.list(address(stable), deployer, 0, 0);
        venue.addLiquidity{value: seed}(address(stable), stableTokens);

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
