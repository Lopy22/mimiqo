// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Base64} from "../src/lib/Base64.sol";
import {Bay} from "../src/Bay.sol";
import {Distributor} from "../src/Distributor.sol";
import {Mimiq} from "../src/Mimiq.sol";
import {MimiqWallet} from "../src/MimiqWallet.sol";
import {MontraFeeAdapter} from "../src/MontraFeeAdapter.sol";
import {PoolPriceOracle} from "../src/oracle/PoolPriceOracle.sol";
import {Router} from "../src/Router.sol";
import {IERC5192} from "../src/interfaces/IERC5192.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockLaunchHook} from "../src/mocks/MockLaunchHook.sol";
import {MockPriceOracle} from "../src/mocks/MockPriceOracle.sol";
import {MockVenue} from "../src/mocks/MockVenue.sol";

contract Base64Harness {
    function encode(bytes memory data) external pure returns (string memory) {
        return Base64.encode(data);
    }
}

contract EchoesTest is Test {
    uint256 internal constant HYPE_USD = 20e18;
    uint256 internal constant ONE = 1e18;

    Mimiq internal echoNft;
    MimiqWallet internal implementation;
    MockERC20 internal echoToken;
    MockPriceOracle internal oracle;
    MockVenue internal venue;
    Distributor internal distributor;
    Bay internal bay;
    Router internal router;
    MockLaunchHook internal hook;
    MontraFeeAdapter internal adapter;

    address internal ada = makeAddr("ada");
    address internal bo = makeAddr("bo");
    address internal cid = makeAddr("cid");
    address internal stranger = makeAddr("stranger");
    address internal hot = makeAddr("hot");

    receive() external payable {}

    function setUp() public {
        vm.warp(1_700_000_000);
        vm.deal(address(this), 1_000 ether);

        oracle = new MockPriceOracle(HYPE_USD);
        echoToken = new MockERC20("Mimiqo", "MIMQ", address(this));
        distributor = new Distributor();
        venue = new MockVenue(address(distributor), address(this));
        echoNft = new Mimiq();
        implementation = new MimiqWallet();
        bay = new Bay(
            address(echoNft),
            address(echoToken),
            address(oracle),
            address(venue),
            address(implementation),
            address(distributor),
            address(this)
        );
        echoNft.setBay(address(bay));
        distributor.setBay(address(bay));
        router = new Router(address(venue));
        bay.setAllowedTarget(address(router), true);

        echoToken.mint(address(this), 1_000_000 ether);
        echoToken.approve(address(venue), type(uint256).max);
        // 100 HYPE paired with 100 ECHO => 1 HYPE per ECHO => $20 per ECHO at the oracle price.
        venue.list(address(echoToken), address(this), 100, 100);
        venue.addLiquidity{value: 100 ether}(address(echoToken), 100 ether);

        hook = new MockLaunchHook();
        adapter = new MontraFeeAdapter(address(distributor), address(hook), address(this));
        bay.checkpointPrice();
    }

    function _bagForUsd(uint256 usdWad) internal pure returns (uint256) {
        // $20 per ECHO, so tokens = usd / 20.
        return (usdWad * ONE) / HYPE_USD;
    }

    function _spawn(address holder) internal returns (address wallet) {
        echoToken.mint(holder, _bagForUsd(50e18));
        wallet = bay.spawn(holder);
    }

    function _launchMeme(address creator) internal returns (address token) {
        token = venue.launch("Meme", "MEME", creator, 100, 100);
        venue.mintMeme(token, address(this), 1_000_000 ether);
        MockERC20(token).approve(address(venue), type(uint256).max);
        venue.addLiquidity{value: 50 ether}(token, 1_000_000 ether);
    }

    /*//////////////////////////////////////////////////////////////
                                SPAWN
    //////////////////////////////////////////////////////////////*/

    function test_spawnMintsSoulboundEchoAndCloneWallet() public {
        uint256 value = bay.holderValueUsd(ada);
        assertEq(value, 0);
        echoToken.mint(ada, _bagForUsd(50e18));
        assertEq(bay.holderValueUsd(ada), 50e18);

        address predicted = bay.predictWallet(ada);
        address wallet = bay.spawn(ada);

        assertEq(wallet, predicted);
        assertEq(bay.walletOf(ada), wallet);
        assertEq(bay.cloneOf(ada), wallet);
        assertEq(bay.echoOf(ada), uint256(uint160(ada)));
        assertEq(echoNft.ownerOf(uint256(uint160(ada))), ada);
        assertEq(echoNft.balanceOf(ada), 1);
        assertTrue(echoNft.locked(uint256(uint160(ada))));
        assertEq(MimiqWallet(payable(wallet)).holder(), ada);
        assertTrue(bay.everSpawned(ada));
        assertTrue(distributor.living(ada));
        assertEq(echoNft.minted(), 1);
    }

    function test_spawnRequiresFiftyDollarsExactly() public {
        echoToken.mint(ada, _bagForUsd(50e18) - 1);
        vm.expectRevert(bytes("below $50"));
        bay.spawn(ada);

        echoToken.mint(ada, 1);
        address wallet = bay.spawn(ada);
        assertTrue(wallet != address(0));
    }

    function test_spawnIsOncePerWalletEver() public {
        _spawn(ada);
        echoToken.mint(ada, _bagForUsd(50e18));
        vm.expectRevert(bytes("live"));
        bay.spawn(ada);
        assertEq(echoNft.balanceOf(ada), 1);
        assertEq(bay.echoOf(ada), uint256(uint160(ada)));
    }

    function test_deadTokenCannotBeRevived() public {
        uint256 tokenId = uint256(uint160(ada));
        _spawn(ada);
        bay.kill(ada, "holder fell under $10");
        assertTrue(echoNft.dead(tokenId));
        assertEq(bay.echoOf(ada), 0);
        assertEq(bay.walletOf(ada), address(0));
        assertTrue(bay.everSpawned(ada));

        echoToken.mint(ada, _bagForUsd(80e18));
        assertGe(bay.holderValueUsd(ada), 50e18);
        vm.expectRevert(bytes("missing"));
        echoNft.ownerOf(tokenId);
        vm.expectRevert(bytes("missing"));
        echoNft.tokenURI(tokenId);
        assertEq(echoNft.balanceOf(ada), 0);

        // The burned id itself cannot be minted again, even by Bay.
        vm.prank(address(bay));
        vm.expectRevert(bytes("dead"));
        echoNft.mint(ada);
        assertEq(echoNft.balanceOf(ada), 0);
        assertTrue(echoNft.dead(tokenId));
    }

    function test_rebuyMintsAFreshMimiq() public {
        uint256 firstId = uint256(uint160(ada));
        address firstWallet = _spawn(ada);
        bay.kill(ada, "holder fell under $10");

        echoToken.mint(ada, _bagForUsd(50e18));
        address secondWallet = bay.spawn(ada);
        uint256 secondId = bay.echoOf(ada);

        assertTrue(secondId != firstId);
        assertTrue(secondId != 0);
        assertTrue(echoNft.dead(firstId));
        assertEq(echoNft.ownerOf(secondId), ada);
        assertEq(echoNft.balanceOf(ada), 1);
        assertEq(bay.walletOf(ada), secondWallet);
        assertTrue(secondWallet != firstWallet);
        assertEq(MimiqWallet(payable(secondWallet)).holder(), ada);
        assertEq(secondWallet.balance, 0);
        assertTrue(distributor.living(ada));

        vm.expectRevert(bytes("dead"));
        MimiqWallet(payable(firstWallet)).execute(address(router), 0, "");

        echoToken.mint(ada, _bagForUsd(50e18));
        vm.expectRevert(bytes("live"));
        bay.spawn(ada);
    }

    function test_spawnRevertsWhilePaused() public {
        echoToken.mint(ada, _bagForUsd(50e18));
        bay.pause();
        vm.expectRevert(bytes("paused"));
        bay.spawn(ada);
        bay.unpause();
        assertTrue(bay.spawn(ada) != address(0));
    }

    function test_priceDropDoesNotMintOrBlockAKillDecision() public {
        // Mint threshold follows the oracle. Dropping the price under $50 blocks a new spawn.
        oracle.setHypePriceUsd(1e18);
        echoToken.mint(ada, _bagForUsd(50e18));
        vm.expectRevert(bytes("below $50"));
        bay.spawn(ada);

        // Put the price back, spawn, then crash the price. kill() still does not read price.
        oracle.setHypePriceUsd(HYPE_USD);
        address wallet = bay.spawn(ada);
        oracle.setHypePriceUsd(1e18);
        assertLt(bay.holderValueUsd(ada), 10e18);
        bay.kill(ada, "operator decision, not a price trigger");
        assertEq(bay.walletOf(ada), address(0));
        assertTrue(wallet != address(0));
    }

    /*//////////////////////////////////////////////////////////////
                              ACTIVATE
    //////////////////////////////////////////////////////////////*/

    function test_activateMintsWhenHolderHasFiftyDollars() public {
        echoToken.mint(ada, _bagForUsd(50e18));
        address predicted = bay.predictWallet(ada);

        vm.prank(ada, ada);
        address wallet = bay.activate();

        assertEq(wallet, predicted);
        assertEq(bay.walletOf(ada), wallet);
        assertEq(bay.echoOf(ada), uint256(uint160(ada)));
        assertEq(echoNft.ownerOf(uint256(uint160(ada))), ada);
        assertTrue(echoNft.locked(uint256(uint160(ada))));
        assertEq(MimiqWallet(payable(wallet)).holder(), ada);
        assertTrue(bay.isMimiqWallet(wallet));
        assertTrue(distributor.living(ada));
    }

    function test_activateRevertsBelowFiftyDollars() public {
        echoToken.mint(ada, _bagForUsd(50e18) - 1);
        vm.prank(ada, ada);
        vm.expectRevert(bytes("below $50"));
        bay.activate();
        assertEq(bay.walletOf(ada), address(0));
    }

    function test_activateRevertsWhenAlreadyLiving() public {
        echoToken.mint(ada, _bagForUsd(50e18));
        vm.prank(ada, ada);
        bay.activate();
        echoToken.mint(ada, _bagForUsd(50e18));
        vm.prank(ada, ada);
        vm.expectRevert(bytes("live"));
        bay.activate();
        assertEq(echoNft.balanceOf(ada), 1);
    }

    function test_activateRevertsWhilePaused() public {
        echoToken.mint(ada, _bagForUsd(50e18));
        bay.pause();
        vm.prank(ada, ada);
        vm.expectRevert(bytes("paused"));
        bay.activate();
        bay.unpause();
        vm.prank(ada, ada);
        assertTrue(bay.activate() != address(0));
    }

    function test_activateAfterDeathGetsNewTokenAndWallet() public {
        uint256 firstId = uint256(uint160(ada));
        echoToken.mint(ada, _bagForUsd(50e18));
        vm.prank(ada, ada);
        address firstWallet = bay.activate();
        bay.kill(ada, "holder fell under $10");

        echoToken.mint(ada, _bagForUsd(50e18));
        address predicted = bay.predictWallet(ada);
        vm.prank(ada, ada);
        address secondWallet = bay.activate();
        uint256 secondId = bay.echoOf(ada);

        assertTrue(secondId != firstId);
        assertTrue(secondId != 0);
        assertTrue(echoNft.dead(firstId));
        assertEq(echoNft.ownerOf(secondId), ada);
        assertEq(secondWallet, predicted);
        assertTrue(secondWallet != firstWallet);
        assertEq(bay.walletOf(ada), secondWallet);
        assertEq(MimiqWallet(payable(secondWallet)).holder(), ada);
        assertTrue(bay.isMimiqWallet(firstWallet));
        assertTrue(distributor.living(ada));
    }

    function test_protocolContractsAndMimiqWalletsCannotActivate() public {
        echoToken.mint(address(bay), _bagForUsd(80e18));
        vm.prank(address(bay), address(bay));
        vm.expectRevert(bytes("holder"));
        bay.activate();

        echoToken.mint(address(distributor), _bagForUsd(80e18));
        vm.prank(address(distributor), address(distributor));
        vm.expectRevert(bytes("holder"));
        bay.activate();

        echoToken.mint(ada, _bagForUsd(50e18));
        vm.prank(ada, ada);
        address wallet = bay.activate();
        echoToken.mint(wallet, _bagForUsd(80e18));
        vm.prank(wallet, wallet);
        vm.expectRevert(bytes("holder"));
        bay.activate();

        bay.kill(ada, "wind down");
        echoToken.mint(wallet, _bagForUsd(80e18));
        vm.prank(wallet, wallet);
        vm.expectRevert(bytes("holder"));
        bay.activate();
    }

    function test_activateDoesNotLetAStrangerMintForSomeoneElse() public {
        echoToken.mint(ada, _bagForUsd(50e18));
        vm.prank(stranger, stranger);
        vm.expectRevert(bytes("below $50"));
        bay.activate();
        assertEq(bay.walletOf(ada), address(0));
        assertEq(bay.walletOf(stranger), address(0));
    }

    /*//////////////////////////////////////////////////////////////
                              SOULBOUND
    //////////////////////////////////////////////////////////////*/

    function test_transferApproveAndOperatorRevertSoulbound() public {
        _spawn(ada);
        uint256 tokenId = uint256(uint160(ada));

        vm.expectRevert(bytes("Soulbound"));
        echoNft.transferFrom(ada, bo, tokenId);

        vm.expectRevert(bytes("Soulbound"));
        echoNft.safeTransferFrom(ada, bo, tokenId);

        vm.expectRevert(bytes("Soulbound"));
        echoNft.safeTransferFrom(ada, bo, tokenId, "");

        vm.expectRevert(bytes("Soulbound"));
        echoNft.approve(bo, tokenId);

        vm.expectRevert(bytes("Soulbound"));
        echoNft.setApprovalForAll(bo, true);

        assertEq(echoNft.getApproved(tokenId), address(0));
        assertFalse(echoNft.isApprovedForAll(ada, bo));
    }

    function test_lockedInterfaceAndArtAreDeterministic() public {
        _spawn(ada);
        uint256 tokenId = uint256(uint160(ada));
        assertTrue(echoNft.supportsInterface(type(IERC5192).interfaceId));
        assertTrue(echoNft.supportsInterface(0x80ac58cd));
        assertTrue(echoNft.supportsInterface(0x5b5e139f));
        assertTrue(echoNft.supportsInterface(0x01ffc9a7));

        string memory svg = echoNft.svgOf(tokenId);
        assertEq(keccak256(bytes(svg)), keccak256(bytes(echoNft.svgOf(tokenId))));
        assertTrue(_contains(svg, "<svg"));
        assertTrue(_contains(svg, "MIMQ"));

        Mimiq.Traits memory traits = echoNft.traitsOf(tokenId);
        assertGe(traits.rings, 2);
        assertLe(traits.rings, 6);
        assertLt(traits.bearing, 360);
        assertEq(echoNft.seedOf(tokenId), uint256(keccak256(abi.encodePacked("ECHOES.seed.v1", tokenId))));

        string memory uri = echoNft.tokenURI(tokenId);
        assertTrue(_contains(uri, "data:application/json;base64,"));

        vm.expectRevert(bytes("missing"));
        echoNft.locked(uint256(uint160(bo)));
    }

    function test_base64KnownVectors() public {
        Base64Harness harness = new Base64Harness();
        assertEq(harness.encode("hello"), "aGVsbG8=");
        assertEq(harness.encode("a"), "YQ==");
        assertEq(harness.encode(""), "");
    }

    function test_onlyBayMintsAndBurns() public {
        vm.expectRevert(bytes("bay"));
        echoNft.mint(ada);
        vm.expectRevert(bytes("bay"));
        echoNft.burn(uint256(uint160(ada)));

        vm.prank(stranger);
        vm.expectRevert(bytes("deployer"));
        echoNft.setBay(stranger);
    }

    function test_implementationCannotBeInitialized() public {
        vm.expectRevert(bytes("init"));
        implementation.initialize(ada);
    }

    /*//////////////////////////////////////////////////////////////
                              WHITELIST
    //////////////////////////////////////////////////////////////*/

    function test_executeOnlyReachesWhitelistedTargets() public {
        address wallet = _spawn(ada);
        MimiqWallet echoWallet = MimiqWallet(payable(wallet));

        vm.expectRevert(bytes("not allowed"));
        echoWallet.execute(address(echoNft), 0, "");

        vm.prank(stranger);
        vm.expectRevert(bytes("operator"));
        echoWallet.execute(address(router), 0, "");

        vm.prank(stranger);
        vm.expectRevert(bytes("operator"));
        echoWallet.approveToken(address(echoToken), address(router), 1);

        vm.expectRevert(bytes("not allowed"));
        echoWallet.approveToken(address(echoToken), stranger, 1);

        bay.setAllowedTarget(address(router), false);
        vm.expectRevert(bytes("not allowed"));
        echoWallet.execute(address(router), 0, abi.encodeWithSelector(Router.quoteBuy.selector, address(echoToken), ONE));

        bay.setAllowedTarget(address(router), true);
        // quoteBuy is a view; calling it still has to pass the whitelist and return cleanly.
        echoWallet.execute(address(router), 0, abi.encodeWithSelector(Router.quoteBuy.selector, address(echoToken), ONE));
    }

    function test_strangerCannotSweepAndDeadWalletCannotTrade() public {
        address wallet = _spawn(ada);
        vm.deal(wallet, 3 ether);
        vm.prank(stranger);
        vm.expectRevert(bytes("bay"));
        MimiqWallet(payable(wallet)).sweep(stranger);

        bay.kill(ada, "wind down");
        assertEq(wallet.balance, 0);
        vm.expectRevert(bytes("dead"));
        MimiqWallet(payable(wallet)).execute(address(router), 0, "");
    }

    function test_pauseBlocksExecuteButKillStillWorks() public {
        address wallet = _spawn(ada);
        bay.pause();
        vm.expectRevert(bytes("paused"));
        MimiqWallet(payable(wallet)).execute(
            address(router), 0, abi.encodeWithSelector(Router.quoteBuy.selector, address(echoToken), ONE)
        );
        bay.kill(ada, "paused wind-down");
        assertEq(bay.walletOf(ada), address(0));
    }

    /*//////////////////////////////////////////////////////////////
                               ROUTER
    //////////////////////////////////////////////////////////////*/

    function test_routerEnforcesMinOutOnBuyAndSell() public {
        address meme = _launchMeme(stranger);
        uint256 hypeIn = 1 ether;
        uint256 quoted = router.quoteBuy(meme, hypeIn);
        assertGt(quoted, 0);

        vm.expectRevert(bytes("minOut"));
        router.buy{value: hypeIn}(meme, hypeIn, quoted + 1);

        uint256 out = router.buy{value: hypeIn}(meme, hypeIn, quoted);
        assertEq(out, quoted);
        assertEq(MockERC20(meme).balanceOf(address(this)), out);

        MockERC20(meme).approve(address(router), out);
        uint256 sellQuote = router.quoteSell(meme, out);
        vm.expectRevert(bytes("minOut"));
        router.sell(meme, out, sellQuote + 1);

        uint256 hypeBack = router.sell(meme, out, sellQuote);
        assertEq(hypeBack, sellQuote);
        assertGt(hypeBack, 0);
    }

    function test_echoWalletBuysAndSellsThroughRouter() public {
        address wallet = _spawn(ada);
        address meme = _launchMeme(stranger);
        uint256 hypeIn = 2 ether;
        vm.deal(wallet, hypeIn);

        uint256 quoted = router.quoteBuy(meme, hypeIn);
        MimiqWallet(payable(wallet)).execute(
            address(router), hypeIn, abi.encodeWithSelector(Router.buy.selector, meme, hypeIn, quoted)
        );
        assertEq(MockERC20(meme).balanceOf(wallet), quoted);

        MimiqWallet(payable(wallet)).approveToken(meme, address(router), quoted);
        uint256 sellQuote = router.quoteSell(meme, quoted);
        uint256 before = wallet.balance;
        MimiqWallet(payable(wallet)).execute(
            address(router), 0, abi.encodeWithSelector(Router.sell.selector, meme, quoted, sellQuote)
        );
        assertEq(wallet.balance - before, sellQuote);
        assertEq(MockERC20(meme).balanceOf(wallet), 0);
    }

    function test_walletBubblesRouterMinOut() public {
        address wallet = _spawn(ada);
        address meme = _launchMeme(stranger);
        vm.deal(wallet, 1 ether);
        uint256 quoted = router.quoteBuy(meme, 1 ether);
        vm.expectRevert(bytes("minOut"));
        MimiqWallet(payable(wallet)).execute(
            address(router), 1 ether, abi.encodeWithSelector(Router.buy.selector, meme, 1 ether, quoted + 1)
        );
    }

    /*//////////////////////////////////////////////////////////////
                             DISTRIBUTOR
    //////////////////////////////////////////////////////////////*/

    function test_depositSplitsHalfToTreasuryAndHalfAcrossEchoes() public {
        _spawn(ada);
        _spawn(bo);

        vm.expectEmit(false, false, false, true);
        emit Distributor.FeesDeposited(100 ether, 50 ether, 50 ether, 2);
        distributor.deposit{value: 100 ether}();

        assertEq(distributor.treasuryBalance(), 50 ether);
        assertEq(distributor.pending(ada), 25 ether);
        assertEq(distributor.accrue(bo), 25 ether);
        assertEq(distributor.TREASURY_BPS(), 5000);
        assertEq(distributor.winnerShareBps(), 1000);

        address adaWallet = bay.walletOf(ada);
        uint256 claimed = distributor.claim(ada);
        assertEq(claimed, 25 ether);
        assertEq(adaWallet.balance, 25 ether);
        assertEq(distributor.pending(ada), 0);
        // Bo has not been diluted by Ada's claim.
        assertEq(distributor.pending(bo), 25 ether);
    }

    function test_killRecyclesSweptHypeAndUnclaimedRewards() public {
        _spawn(ada);
        _spawn(bo);
        distributor.deposit{value: 100 ether}();

        // Ada has not claimed. Trading also left 10 HYPE sitting in the wallet.
        vm.deal(bay.walletOf(ada), 10 ether);

        bay.kill(ada, "holder fell under $10");

        assertFalse(distributor.living(ada));
        assertEq(distributor.pending(ada), 0);
        // Bo keeps the original 25 and receives Ada's unclaimed 25 plus the swept 10.
        assertEq(distributor.pending(bo), 60 ether);
        assertEq(distributor.treasuryBalance(), 50 ether);
        assertEq(bay.walletOf(ada).balance, 0);
    }

    function test_lastEchoRecyclesIntoTreasury() public {
        _spawn(ada);
        distributor.deposit{value: 10 ether}();
        assertEq(distributor.pending(ada), 5 ether);

        bay.kill(ada, "last one");
        assertEq(distributor.liveCount(), 0);
        assertEq(distributor.treasuryBalance(), 10 ether);
        assertEq(distributor.echoLiability(), 0);
    }

    function testFuzz_depositConservesHype(uint96 raw) public {
        uint256 amount = bound(uint256(raw), 1, 500 ether);
        _spawn(ada);
        _spawn(bo);
        vm.deal(address(this), amount);
        distributor.deposit{value: amount}();

        uint256 sum = distributor.pending(ada) + distributor.pending(bo) + distributor.treasuryBalance()
            + distributor.carriedEchoFees();
        assertEq(sum, amount);
        assertEq(distributor.treasuryBalance(), (amount * 5000) / 10_000);
    }

    function test_carriedFeesWaitUntilAnEchoExists() public {
        distributor.deposit{value: 10 ether}();
        assertEq(distributor.treasuryBalance(), 5 ether);
        assertEq(distributor.carriedEchoFees(), 5 ether);
        assertEq(distributor.pending(ada), 0);

        _spawn(ada);
        // Registering the first Mimiq does not hand it fees that arrived when nobody was alive
        // until the next credit. A second deposit flushes the carried half plus the new half.
        assertEq(distributor.pending(ada), 0);
        distributor.deposit{value: 10 ether}();
        // Carried 5 + new echo-share 5 = 10, all to Ada. Treasury is 5 + 5.
        assertEq(distributor.pending(ada), 10 ether);
        assertEq(distributor.treasuryBalance(), 10 ether);
    }

    function test_payWinnersTakesConfiguredTreasuryShare() public {
        _spawn(ada);
        _spawn(bo);
        _spawn(cid);
        distributor.deposit{value: 100 ether}();
        // Treasury is 50. Default winner share is 10% => 5, split 3 ways.
        uint256 treasury = 50 ether;
        uint256 potEach = (treasury * distributor.winnerShareBps() / 10_000) / 3;

        address[] memory winners = new address[](3);
        winners[0] = ada;
        winners[1] = bo;
        winners[2] = cid;
        distributor.payWinners(winners);

        assertEq(ada.balance, potEach);
        assertEq(bo.balance, potEach);
        assertEq(cid.balance, potEach);
        assertEq(bay.walletOf(ada).balance, 0);
        assertEq(bay.walletOf(bo).balance, 0);
        assertEq(bay.walletOf(cid).balance, 0);

        // The parameter is not hard-coded into the payout. Owner can change it.
        distributor.setWinnerShareBps(2000);
        assertEq(distributor.winnerShareBps(), 2000);

        vm.prank(stranger);
        vm.expectRevert(bytes("owner"));
        distributor.setWinnerShareBps(0);

        winners[2] = ada;
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(bytes("duplicate"));
        distributor.payWinners(winners);
    }

    function test_payWinnersPaysPersonalWalletsNotMimiqWallets() public {
        _spawn(ada);
        _spawn(bo);
        distributor.deposit{value: 100 ether}();
        uint256 each = ((50 ether * distributor.winnerShareBps()) / 10_000) / 2;

        address[] memory winners = new address[](2);
        winners[0] = ada;
        winners[1] = bo;
        distributor.payWinners(winners);

        assertEq(ada.balance, each);
        assertEq(bo.balance, each);
        assertEq(bay.walletOf(ada).balance, 0);
        assertEq(bay.walletOf(bo).balance, 0);
    }

    function test_revertingHolderFallsBackToPendingPrizeWithoutBlockingOthers() public {
        RevertingHolder blocked = new RevertingHolder(bay, echoToken);
        echoToken.mint(address(blocked), _bagForUsd(50e18));
        bay.spawn(address(blocked));
        _spawn(ada);
        _spawn(bo);
        distributor.deposit{value: 100 ether}();
        uint256 each = ((50 ether * distributor.winnerShareBps()) / 10_000) / 3;

        address[] memory winners = new address[](3);
        winners[0] = address(blocked);
        winners[1] = ada;
        winners[2] = bo;
        distributor.payWinners(winners);

        assertEq(ada.balance, each);
        assertEq(bo.balance, each);
        assertEq(address(blocked).balance, 0);
        assertEq(distributor.pendingPrizes(address(blocked)), each);
        assertEq(bay.walletOf(ada).balance, 0);

        blocked.claim(distributor);
        assertEq(distributor.pendingPrizes(address(blocked)), 0);
        assertEq(address(blocked).balance, each);
    }

    function test_deadMimiqCannotBePaidAPrize() public {
        _spawn(ada);
        _spawn(bo);
        distributor.deposit{value: 100 ether}();
        bay.kill(ada, "sold under $10");

        address[] memory winners = new address[](1);
        winners[0] = ada;
        vm.expectRevert(bytes("not living"));
        distributor.payWinners(winners);

        winners[0] = address(0);
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(bytes("holder"));
        distributor.payWinners(winners);
    }

    /*//////////////////////////////////////////////////////////////
                          EMERGENCY WITHDRAW
    //////////////////////////////////////////////////////////////*/

    function test_emergencyWithdrawIsOwnerOrOperatorAndEmits() public {
        _spawn(ada);
        distributor.deposit{value: 20 ether}();
        uint256 treasuryBefore = distributor.treasuryBalance();
        address sink = makeAddr("sink");

        vm.prank(stranger);
        vm.expectRevert(bytes("owner"));
        distributor.emergencyWithdraw(sink, 1 ether);

        vm.expectEmit(true, true, false, true);
        emit Distributor.EmergencyWithdraw(address(this), sink, 1 ether);
        distributor.emergencyWithdraw(sink, 1 ether);
        assertEq(sink.balance, 1 ether);
        assertEq(distributor.treasuryBalance(), treasuryBefore - 1 ether);

        bay.setOperator(hot);
        vm.prank(hot);
        vm.expectRevert(bytes("owner"));
        distributor.emergencyWithdraw(sink, 2 ether);
        assertEq(sink.balance, 1 ether);
    }

    /*//////////////////////////////////////////////////////////////
                            ACCESS CONTROL
    //////////////////////////////////////////////////////////////*/

    function test_accessControl() public {
        echoToken.mint(ada, _bagForUsd(50e18));

        vm.prank(stranger);
        vm.expectRevert(bytes("operator"));
        bay.spawn(ada);

        vm.prank(stranger);
        vm.expectRevert(bytes("operator"));
        bay.kill(ada, "no");

        vm.prank(stranger);
        vm.expectRevert(bytes("owner"));
        bay.setOperator(stranger);

        vm.prank(stranger);
        vm.expectRevert(bytes("owner"));
        bay.setAllowedTarget(stranger, true);

        vm.prank(stranger);
        vm.expectRevert(bytes("auth"));
        bay.pause();

        vm.prank(hot);
        vm.expectRevert(bytes("owner"));
        bay.unpause();

        vm.prank(stranger);
        vm.expectRevert(bytes("bay"));
        distributor.register(ada);

        vm.prank(stranger);
        vm.expectRevert(bytes("bay"));
        distributor.recycle(ada, 0);

        vm.prank(stranger);
        vm.expectRevert(bytes("auth"));
        address[] memory winners = new address[](1);
        winners[0] = ada;
        distributor.payWinners(winners);

        // Operator can spawn. Owner can hand the hot key over, and the old key dies.
        address wallet = bay.spawn(ada);
        assertTrue(wallet != address(0));
        bay.setOperator(hot);
        echoToken.mint(bo, _bagForUsd(50e18));
        vm.expectRevert(bytes("operator"));
        bay.spawn(bo);
        vm.prank(hot);
        assertTrue(bay.spawn(bo) != address(0));

        vm.prank(stranger);
        vm.expectRevert(bytes("auth"));
        adapter.claimCreatorFees(bytes32("pool"));
    }

    /*//////////////////////////////////////////////////////////////
                         CREATOR FEE ADAPTER
    //////////////////////////////////////////////////////////////*/

    function test_creatorFeesClaimedFromHookLandInDistributor() public {
        _spawn(ada);
        _spawn(bo);
        bytes32 poolId = keccak256("pool-1");
        hook.fund{value: 40 ether}(poolId);

        adapter.claimCreatorFees(poolId);
        // 40 in: 20 treasury, 10 each Mimiq.
        assertEq(distributor.treasuryBalance(), 20 ether);
        assertEq(distributor.pending(ada), 10 ether);
        assertEq(distributor.pending(bo), 10 ether);
        assertEq(address(hook).balance, 0);
    }

    /*//////////////////////////////////////////////////////////////
                           POOL PRICE SOURCE
    //////////////////////////////////////////////////////////////*/

    function test_poolOraclePricesHypeFromStablePool() public {
        MockERC20 stable = new MockERC20("USD Coin", "USDC", address(this));
        stable.mint(address(this), 1_000 ether);
        stable.approve(address(venue), type(uint256).max);
        venue.list(address(stable), address(this), 0, 0);
        // 20 HYPE and 1,000 stable => 0.02 HYPE per stable => $50 per HYPE.
        venue.addLiquidity{value: 20 ether}(address(stable), 1_000 ether);

        PoolPriceOracle poolOracle = new PoolPriceOracle(address(venue), address(stable), 1 hours, 1e18, 1_000_000e18);
        poolOracle.poke();
        assertEq(poolOracle.hypePriceUsd(), 50e18);

        bay.setOracle(address(poolOracle));
        bay.checkpointPrice();
        // ECHO spot is 1 HYPE, and HYPE is $50, so 1 ECHO is $50. Exactly the mint line.
        echoToken.mint(ada, 1 ether);
        assertEq(bay.holderValueUsd(ada), 50e18);
        assertTrue(bay.spawn(ada) != address(0));
    }

    function _contains(string memory haystack, string memory needle) internal pure returns (bool) {
        bytes memory h = bytes(haystack);
        bytes memory n = bytes(needle);
        if (n.length == 0 || h.length < n.length) return false;
        for (uint256 i = 0; i <= h.length - n.length; i++) {
            bool matchAll = true;
            for (uint256 j = 0; j < n.length; j++) {
                if (h[i + j] != n[j]) {
                    matchAll = false;
                    break;
                }
            }
            if (matchAll) return true;
        }
        return false;
    }
}

contract RevertingHolder {
    Bay internal immutable bay;
    MockERC20 internal immutable token;
    bool public reject = true;

    constructor(Bay bay_, MockERC20 token_) {
        bay = bay_;
        token = token_;
    }

    receive() external payable {
        if (reject) revert("nope");
    }

    function activate() external {
        bay.activate();
    }

    function claim(Distributor distributor) external {
        reject = false;
        distributor.claimPendingPrize();
    }
}
