// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {InkVenue} from "../src/InkVenue.sol";
import {Router} from "../src/Router.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockHookitRouter} from "../src/mocks/MockHookitRouter.sol";

contract InkVenueTest is Test {
    MockHookitRouter internal hookit;
    InkVenue internal venue;
    Router internal router;
    MockERC20 internal token;
    address internal factory = makeAddr("factory");
    address internal trader = makeAddr("trader");

    function setUp() public {
        hookit = new MockHookitRouter();
        venue = new InkVenue(address(hookit), factory);
        router = new Router(address(venue));
        token = new MockERC20("Mimiqo", "MIMQ", address(this));
        token.mint(address(this), 1_000_000 ether);
        token.approve(address(hookit), type(uint256).max);
        vm.deal(address(this), 100 ether);
        hookit.seed{value: 10 ether}(address(token), 10 ether, 10_000 ether);
        venue.setMarket(address(token), address(this), 7, 10 ether, 500, true);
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

    function test_refusesUnknownTokensAndLooseSlippage() public {
        address other = makeAddr("other");
        vm.expectRevert(bytes("token"));
        venue.quoteBuy(other, 1 ether);

        uint256 quoted = venue.quoteBuy(address(token), 1 ether);
        vm.prank(trader);
        vm.expectRevert(bytes("slippage"));
        venue.swapHypeForTokens{value: 1 ether}(address(token), (quoted * 90) / 100, trader);
    }

    function test_spotPriceUsesAOneTokenSellQuote() public view {
        uint256 spot = venue.spotPriceHype(address(token));
        assertGt(spot, 0);
        assertEq(venue.liquidityHype(address(token)), 10 ether);
        assertEq(venue.normalFeeBps(address(token)), 500);
    }
}
