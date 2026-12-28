// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Bay} from "../src/Bay.sol";
import {Distributor} from "../src/Distributor.sol";
import {Mimiq} from "../src/Mimiq.sol";
import {MimiqWallet} from "../src/MimiqWallet.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockPriceOracle} from "../src/mocks/MockPriceOracle.sol";
import {MockVenue} from "../src/mocks/MockVenue.sol";
import {PoolPriceOracle} from "../src/oracle/PoolPriceOracle.sol";
import {SpotPriceOracle} from "../src/oracle/SpotPriceOracle.sol";

contract AuditFixesTest is Test {
    uint256 internal constant HYPE_USD = 20e18;
    MockERC20 internal echoToken;
    MockPriceOracle internal oracle;
    MockVenue internal venue;
    Distributor internal distributor;
    Bay internal bay;
    address internal ada = makeAddr("ada");
    address internal hot = makeAddr("hot");

    receive() external payable {}

    function setUp() public {
        vm.warp(1_700_000_000);
        vm.deal(address(this), 1_000 ether);
        oracle = new MockPriceOracle(HYPE_USD);
        echoToken = new MockERC20("Mimiqo", "MIMQ", address(this));
        distributor = new Distributor();
        venue = new MockVenue(address(distributor), address(this));
        Mimiq nft = new Mimiq();
        MimiqWallet implementation = new MimiqWallet();
        bay = new Bay(address(nft), address(echoToken), address(oracle), address(venue), address(implementation), address(distributor), address(this));
        nft.setBay(address(bay));
        distributor.setBay(address(bay));
        echoToken.mint(address(this), 1_000_000 ether);
        echoToken.approve(address(venue), type(uint256).max);
        venue.list(address(echoToken), address(this), 100, 100);
        venue.addLiquidity{value: 100 ether}(address(echoToken), 100 ether);
        bay.checkpointPrice();
    }

    function _spawn(address holder) internal {
        echoToken.mint(holder, 2.5 ether);
        bay.spawn(holder);
    }

    function test_H1_operatorCannotEmergencyWithdraw() public {
        distributor.deposit{value: 20 ether}();
        bay.setOperator(hot);
        vm.prank(hot);
        vm.expectRevert(bytes("owner"));
        distributor.emergencyWithdraw(hot, 1 ether);
    }

    function test_H2_emergencyWithdrawCannotTouchEchoOrPrizeFunds() public {
        _spawn(ada);
        distributor.deposit{value: 100 ether}();
        uint256 liability = distributor.echoLiability();
        assertGt(liability, 0);
        uint256 treasury = distributor.treasuryBalance();
        vm.expectRevert(bytes("reserved"));
        distributor.emergencyWithdraw(address(this), treasury + 1);
        assertEq(distributor.echoLiability(), liability);
        distributor.emergencyWithdraw(address(this), treasury);
        assertEq(distributor.echoLiability(), liability);
        assertEq(distributor.pending(ada), liability);
    }

    function test_H3_payWinnersRevertsOnSecondCallSameDay() public {
        _spawn(ada);
        distributor.deposit{value: 100 ether}();
        address[] memory winners = new address[](1);
        winners[0] = ada;
        distributor.payWinners(winners);
        vm.expectRevert(bytes("paid"));
        distributor.payWinners(winners);
        vm.warp(block.timestamp + 1 days);
        distributor.deposit{value: 100 ether}();
        distributor.payWinners(winners);
    }

    function test_H4_flashPumpCannotActivateBelowCheckpoint() public {
        // 2 tokens * 1 ETH * $20 = $40, under the $50 line at the checkpoint.
        echoToken.mint(ada, 2 ether);
        vm.prank(ada, ada);
        vm.expectRevert(bytes("below $50"));
        bay.activate();

        // Pump spot by adding ETH to the pool, then try to activate in the same conditions.
        vm.deal(address(this), 200 ether);
        venue.addLiquidity{value: 100 ether}(address(echoToken), 1 ether);
        assertGt(venue.spotPriceHype(address(echoToken)), bay.priceCheckpoint());
        vm.prank(ada, ada);
        vm.expectRevert(bytes("below $50"));
        bay.activate();
    }

    function test_H6_staleAndOutOfBoundsOracleRevert() public {
        SpotPriceOracle spot = new SpotPriceOracle(3000e18, 1 hours, 100e18, 10_000e18);
        assertEq(spot.hypePriceUsd(), 3000e18);
        vm.warp(1_700_000_000 + 2 hours);
        vm.expectRevert(bytes("stale"));
        spot.hypePriceUsd();

        vm.expectRevert(bytes("bounds"));
        spot.setPriceUsd(1e18);
        spot.setPriceUsd(3000e18);

        MockERC20 stable = new MockERC20("USD", "USDC", address(this));
        stable.mint(address(this), 1_000 ether);
        stable.approve(address(venue), type(uint256).max);
        venue.list(address(stable), address(this), 0, 0);
        venue.addLiquidity{value: 20 ether}(address(stable), 1_000 ether);
        PoolPriceOracle pool = new PoolPriceOracle(address(venue), address(stable), 1 hours, 1e18, 100e18);
        pool.poke();
        vm.warp(1_700_000_000 + 4 hours);
        vm.expectRevert(bytes("stale"));
        pool.hypePriceUsd();
    }

    function test_M3_killSweepsErc20OutOfTheMimiqWallet() public {
        _spawn(ada);
        address wallet = bay.walletOf(ada);
        MockERC20 bag = new MockERC20("Kelp", "KELP", address(this));
        bag.mint(wallet, 5 ether);
        bay.setSweepToken(address(bag), true);
        bay.kill(ada, "dead");
        assertEq(bag.balanceOf(wallet), 0);
        assertEq(bag.balanceOf(address(this)), 5 ether);
        assertEq(bag.balanceOf(address(distributor)), 0);
    }

    function test_M5_directEthIsUnallocatedSurplus() public {
        distributor.deposit{value: 10 ether}();
        uint256 treasury = distributor.treasuryBalance();
        (bool ok,) = address(distributor).call{value: 3 ether}("");
        assertTrue(ok);
        assertEq(distributor.treasuryBalance(), treasury);
        assertEq(distributor.unallocatedSurplus(), 3 ether);
        uint256 liability = distributor.echoLiability();
        distributor.emergencyWithdraw(address(this), treasury + 3 ether);
        assertEq(distributor.echoLiability(), liability);
        assertEq(distributor.unallocatedSurplus(), 0);
    }
}
