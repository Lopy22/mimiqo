// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {InkVenue} from "../src/InkVenue.sol";
import {Router} from "../src/Router.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockHookitRouter} from "../src/mocks/MockHookitRouter.sol";

contract DummyFactory {
    uint256 public id = 1;
}

contract InkVenueTest is Test {
    MockHookitRouter internal hookit;
    DummyFactory internal factory;
    InkVenue internal venue;
    Router internal router;
    MockERC20 internal token;
    address internal trader = makeAddr("trader");

    function setUp() public {
        hookit = new MockHookitRouter();
        factory = new DummyFactory();
        venue = new InkVenue(address(hookit), address(factory), address(0), address(0));
        router = new Router(address(venue));
        venue.setSwapRouter(address(router));
        token = new MockERC20("Mimiqo", "MIMQ", address(this));
        token.mint(address(this), 1_000_000 ether);
        token.approve(address(hookit), type(uint256).max);
        vm.deal(address(this), 100 ether);
        hookit.seed{value: 10 ether}(address(token), 10 ether, 10_000 ether);
        venue.setMarket(address(token), address(this), 7, 1, bytes32(0), false, 10 ether, 0, true);
        // Attested price is conservative versus the mock pool fill, so a normal minOut still clears.
        venue.attestPrice(address(token), 0.0012 ether);
        vm.deal(trader, 5 ether);
    }

    function test_quotesAndSwapsAnAllowlistedTokenWithMinOut() public {
        uint256 quoted = venue.quoteBuy(address(token), 1 ether);
        assertGt(quoted, 0);
        vm.prank(trader);
        uint256 out = router.buy{value: 1 ether}(address(token), 1 ether, (quoted * 99) / 100);
        assertGe(out, (quoted * 99) / 100);
        assertEq(token.balanceOf(trader), out);
    }

    function test_positiveSlippageSucceedsAndUnknownTokensRevert() public {
        address other = makeAddr("other");
        vm.expectRevert(bytes("token"));
        venue.quoteBuy(other, 1 ether);

        uint256 quoted = venue.quoteBuy(address(token), 1 ether);
        vm.prank(trader);
        uint256 out = venue.swapHypeForTokens{value: 1 ether}(address(token), (quoted * 90) / 100, trader);
        assertGt(out, quoted);
    }

    function test_spotPriceUsesAttestedViewPrice() public view {
        uint256 spot = venue.spotPriceHype(address(token));
        assertEq(spot, 0.0012 ether);
        assertEq(venue.liquidityHype(address(token)), 10 ether);
    }

    function test_rejectsDirectEthAndExpiredDeadline() public {
        vm.deal(trader, 1 ether);
        vm.prank(trader);
        (bool ok,) = address(venue).call{value: 0.1 ether}("");
        assertFalse(ok);

        vm.prank(trader);
        vm.expectRevert(bytes("deadline"));
        venue.swapHypeForTokens{value: 1 ether}(address(token), 1, trader, block.timestamp - 1);
    }
}
