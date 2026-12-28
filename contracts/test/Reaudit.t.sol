// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Bay} from "../src/Bay.sol";
import {Distributor} from "../src/Distributor.sol";
import {InkVenue} from "../src/InkVenue.sol";
import {Mimiq} from "../src/Mimiq.sol";
import {MimiqWallet} from "../src/MimiqWallet.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockHookitRouter} from "../src/mocks/MockHookitRouter.sol";
import {MockPriceOracle} from "../src/mocks/MockPriceOracle.sol";
import {MockVenue} from "../src/mocks/MockVenue.sol";
import {FeedPriceOracle} from "../src/oracle/FeedPriceOracle.sol";
import {IAggregatorV3} from "../src/interfaces/IAggregatorV3.sol";

contract MockFeed is IAggregatorV3 {
    int256 public answer = 3000e8;
    uint256 public startedAt;
    uint256 public updatedAt;
    uint8 public decimals = 8;

    function set(int256 answer_, uint256 startedAt_, uint256 updatedAt_) external {
        answer = answer_;
        startedAt = startedAt_;
        updatedAt = updatedAt_;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (1, answer, startedAt, updatedAt, 1);
    }
}

contract FlashActivator {
    function go(Bay bay) external {
        bay.activate();
    }
}

contract RevertingToken {
    function balanceOf(address) external pure returns (uint256) {
        return 1 ether;
    }

    function transfer(address, uint256) external pure returns (bool) {
        revert("nope");
    }
}

contract DummyFactory {
    uint256 public id = 1;
}

contract ReauditTest is Test {
    MockERC20 internal echoToken;
    MockVenue internal venue;
    Distributor internal distributor;
    Bay internal bay;
    address internal ada = makeAddr("ada");

    receive() external payable {}

    function setUp() public {
        vm.warp(1_700_000_000);
        vm.deal(address(this), 100 ether);
        MockPriceOracle oracle = new MockPriceOracle(20e18);
        echoToken = new MockERC20("Mimiqo", "MIMQ", address(this));
        distributor = new Distributor();
        venue = new MockVenue(address(distributor), address(this));
        Mimiq nft = new Mimiq();
        bay = new Bay(address(nft), address(echoToken), address(oracle), address(venue), address(new MimiqWallet()), address(distributor), address(this));
        nft.setBay(address(bay));
        distributor.setBay(address(bay));
        echoToken.mint(address(this), 1_000_000 ether);
        echoToken.approve(address(venue), type(uint256).max);
        venue.list(address(echoToken), address(this), 100, 100);
        venue.addLiquidity{value: 100 ether}(address(echoToken), 100 ether);
        bay.checkpointPrice();
    }

    function test_R1_freshCheckpointLetsActivationReadPrice() public {
        echoToken.mint(ada, 2.5 ether);
        vm.prank(ada, ada);
        assertTrue(bay.activate() != address(0));
        vm.warp(1_700_000_000 + 2 hours);
        bay.checkpointPrice();
        assertEq(bay.priceCheckpointAt(), block.timestamp);
    }

    function test_R7_sequencerStartedAtZeroReverts() public {
        MockFeed feed = new MockFeed();
        MockFeed sequencer = new MockFeed();
        feed.set(3000e8, 1_700_000_000, 1_700_000_000);
        sequencer.set(0, 0, 1_700_000_000);
        FeedPriceOracle oracle = new FeedPriceOracle(address(feed), 3600, 100e18, 100_000e18, address(sequencer), 1 hours);
        vm.expectRevert(bytes("sequencer"));
        oracle.hypePriceUsd();
        sequencer.set(0, 1_700_000_000 - 2 hours, 1_700_000_000);
        assertEq(oracle.hypePriceUsd(), 3000e18);
    }

    function test_R2_contractActivateRevertsAndActivateForWorks() public {
        FlashActivator flash = new FlashActivator();
        echoToken.mint(address(flash), 2.5 ether);
        vm.expectRevert(bytes("eoa"));
        flash.go(bay);

        echoToken.mint(ada, 2.5 ether);
        assertTrue(bay.activateFor(ada) != address(0));
    }

    function test_R4_revertingTokenDoesNotBrickKillAndRescueWorks() public {
        echoToken.mint(ada, 2.5 ether);
        bay.spawn(ada);
        address wallet = bay.walletOf(ada);
        RevertingToken bad = new RevertingToken();
        bay.setSweepToken(address(bad), true);
        bay.kill(ada, "dead");
        assertEq(bay.walletOf(ada), address(0));

        MockERC20 stuck = new MockERC20("Stuck", "STK", address(this));
        stuck.mint(wallet, 3 ether);
        MimiqWallet(payable(wallet)).sweepERC20(address(stuck));
        assertEq(stuck.balanceOf(address(this)), 3 ether);

        stuck.mint(address(distributor), 2 ether);
        distributor.rescueERC20(address(stuck), ada, 2 ether);
        assertEq(stuck.balanceOf(ada), 2 ether);
    }

    function test_N1_strangerCannotSweepDeadWallet() public {
        echoToken.mint(ada, 2.5 ether);
        bay.spawn(ada);
        address wallet = bay.walletOf(ada);
        bay.kill(ada, "dead");
        assertEq(bay.walletOf(ada), address(0));

        MockERC20 stuck = new MockERC20("Stuck", "STK", address(this));
        stuck.mint(wallet, 3 ether);
        address stranger = makeAddr("stranger");
        vm.prank(stranger);
        vm.expectRevert(bytes("auth"));
        MimiqWallet(payable(wallet)).sweepERC20(address(stuck));
        assertEq(stuck.balanceOf(wallet), 3 ether);
        assertEq(stuck.balanceOf(stranger), 0);
    }

    function test_N1_ownerCannotSweepLivingWallet() public {
        echoToken.mint(ada, 2.5 ether);
        bay.spawn(ada);
        address wallet = bay.walletOf(ada);
        assertEq(bay.walletOf(ada), wallet);

        MockERC20 bag = new MockERC20("Bag", "BAG", address(this));
        bag.mint(wallet, 4 ether);
        vm.expectRevert(bytes("auth"));
        MimiqWallet(payable(wallet)).sweepERC20(address(bag));
        assertEq(bag.balanceOf(wallet), 4 ether);
        assertEq(bag.balanceOf(bay.tokenTreasury()), 0);
    }

    function test_N1_ownerSweepsDeadWalletOnlyToTreasury() public {
        echoToken.mint(ada, 2.5 ether);
        bay.spawn(ada);
        address wallet = bay.walletOf(ada);
        address treasury = makeAddr("erc20Treasury");
        bay.setTokenTreasury(treasury);
        bay.kill(ada, "dead");
        assertEq(bay.walletOf(ada), address(0));

        MockERC20 stuck = new MockERC20("Stuck", "STK", address(this));
        stuck.mint(wallet, 5 ether);
        uint256 ownerBefore = stuck.balanceOf(address(this));
        MimiqWallet(payable(wallet)).sweepERC20(address(stuck));
        assertEq(stuck.balanceOf(wallet), 0);
        assertEq(stuck.balanceOf(treasury), 5 ether);
        assertEq(stuck.balanceOf(address(this)), ownerBefore);
        assertEq(stuck.balanceOf(ada), 0);
    }

    function test_R6_ownerCanRescueVenueEth() public {
        MockHookitRouter hookit = new MockHookitRouter();
        DummyFactory factory = new DummyFactory();
        InkVenue ink = new InkVenue(address(hookit), address(factory), address(0), address(hookit));
        vm.deal(address(hookit), 1 ether);
        vm.prank(address(hookit));
        (bool ok,) = address(ink).call{value: 1 ether}("");
        assertTrue(ok);
        ink.rescueEth(address(this));
        assertEq(address(ink).balance, 0);
    }
}
