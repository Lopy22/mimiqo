// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IVenue} from "./interfaces/IVenue.sol";
import {Ownable} from "./lib/Ownable.sol";
import {ReentrancyGuard} from "./lib/ReentrancyGuard.sol";

interface IHookitRouter {
    struct Hop {
        address factory;
        uint256 id;
        uint8 market;
        uint160 sqrtPriceLimitX96;
    }

    function quoteExactIn(
        address currencyIn,
        address currencyOut,
        uint256 amountIn,
        Hop[] calldata hops,
        address hint,
        uint256 deadline
    ) external returns (uint256 amountOut);

    function swapExactIn(
        address currencyIn,
        address currencyOut,
        uint256 amountIn,
        uint256 minOut,
        Hop[] calldata hops,
        address recipient,
        address hint,
        uint256 deadline
    ) external payable returns (uint256 amountOut);
}

/// @title InkVenue
/// @notice Mainnet IVenue. Routes allowlisted Ink tokens through HookitRouterV3.
///         Quotes and fills both enforce minOut. Unknown tokens revert. No mock pools.
contract InkVenue is IVenue, Ownable, ReentrancyGuard {
    address public constant NATIVE = address(0);
    uint256 public constant MAX_SLIPPAGE_BPS = 300; // 3% hard cap versus the live quote
    uint256 public constant BPS = 10_000;

    IHookitRouter public immutable hookitRouter;
    address public immutable factory;

    struct Market {
        address creator;
        uint256 createdAt;
        uint256 launchId;
        uint256 liquidityNative;
        uint256 feeBps;
        bool allowed;
    }

    mapping(address token => Market) public markets;

    event MarketSet(address indexed token, uint256 launchId, bool allowed);
    event Swap(address indexed sender, address indexed token, bool isBuy, uint256 amountIn, uint256 amountOut, uint256 feeBps);

    constructor(address hookitRouter_, address factory_) {
        require(hookitRouter_ != address(0) && factory_ != address(0), "zero");
        hookitRouter = IHookitRouter(hookitRouter_);
        factory = factory_;
    }

    receive() external payable {}

    function setMarket(
        address token,
        address creator,
        uint256 launchId,
        uint256 liquidityNative,
        uint256 feeBps,
        bool allowed
    ) external onlyOwner {
        require(token != address(0), "token");
        require(launchId > 0, "launch");
        require(feeBps <= 1_000, "fee");
        markets[token] = Market({
            creator: creator,
            createdAt: markets[token].createdAt == 0 ? block.timestamp : markets[token].createdAt,
            launchId: launchId,
            liquidityNative: liquidityNative,
            feeBps: feeBps,
            allowed: allowed
        });
        emit MarketSet(token, launchId, allowed);
    }

    function swapHypeForTokens(address token, uint256 minOut, address to)
        external
        payable
        nonReentrant
        returns (uint256 amountOut)
    {
        require(msg.value > 0 && minOut > 0 && to != address(0), "args");
        _requireAllowed(token);
        uint256 quoted = quoteBuy(token, msg.value);
        _requireSlippage(quoted, minOut);
        amountOut = hookitRouter.swapExactIn{value: msg.value}(
            NATIVE, token, msg.value, minOut, _hops(token), to, to, block.timestamp
        );
        require(amountOut >= minOut, "minOut");
        emit Swap(msg.sender, token, true, msg.value, amountOut, markets[token].feeBps);
    }

    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to)
        external
        nonReentrant
        returns (uint256 amountOut)
    {
        require(amountIn > 0 && minOut > 0 && to != address(0), "args");
        _requireAllowed(token);
        uint256 quoted = quoteSell(token, amountIn);
        _requireSlippage(quoted, minOut);
        _pull(token, msg.sender, amountIn);
        _approve(token, address(hookitRouter), amountIn);
        amountOut = hookitRouter.swapExactIn(token, NATIVE, amountIn, minOut, _hops(token), to, to, block.timestamp);
        require(amountOut >= minOut, "minOut");
        emit Swap(msg.sender, token, false, amountIn, amountOut, markets[token].feeBps);
    }

    function quoteBuy(address token, uint256 hypeIn) public view returns (uint256 amountOut) {
        _requireAllowed(token);
        return _quote(NATIVE, token, hypeIn);
    }

    function quoteSell(address token, uint256 tokenIn) public view returns (uint256 hypeOut) {
        _requireAllowed(token);
        return _quote(token, NATIVE, tokenIn);
    }

    function creatorOf(address token) external view returns (address) {
        return markets[token].creator;
    }

    function createdAt(address token) external view returns (uint256) {
        return markets[token].createdAt;
    }

    function liquidityHype(address token) external view returns (uint256) {
        return markets[token].liquidityNative;
    }

    function buyFeeBps(address token) external view returns (uint256) {
        return markets[token].feeBps;
    }

    function normalFeeBps(address token) external view returns (uint256) {
        return markets[token].feeBps;
    }

    function spotPriceHype(address token) external view returns (uint256) {
        if (!markets[token].allowed) return 0;
        return _quote(token, NATIVE, 1e18);
    }

    function _requireAllowed(address token) internal view {
        require(markets[token].allowed, "token");
    }

    function _requireSlippage(uint256 quoted, uint256 minOut) internal pure {
        require(quoted >= minOut, "minOut");
        // minOut may not sit more than MAX_SLIPPAGE_BPS below the live quote.
        require(minOut * BPS >= quoted * (BPS - MAX_SLIPPAGE_BPS), "slippage");
    }

    function _hops(address token) internal view returns (IHookitRouter.Hop[] memory hops) {
        hops = new IHookitRouter.Hop[](1);
        hops[0] = IHookitRouter.Hop({
            factory: factory,
            id: markets[token].launchId,
            market: 0,
            sqrtPriceLimitX96: 0
        });
    }

    function _quote(address currencyIn, address currencyOut, uint256 amountIn) internal view returns (uint256 amountOut) {
        require(amountIn > 0, "amount");
        address token = currencyIn == NATIVE ? currencyOut : currencyIn;
        bytes memory data = abi.encodeCall(
            IHookitRouter.quoteExactIn,
            (currencyIn, currencyOut, amountIn, _hops(token), address(this), block.timestamp)
        );
        (bool ok, bytes memory ret) = address(hookitRouter).staticcall(data);
        require(ok && ret.length >= 32, "quote");
        amountOut = abi.decode(ret, (uint256));
    }

    function _pull(address token, address from, uint256 amount) internal {
        (bool ok, bytes memory ret) =
            token.call(abi.encodeWithSignature("transferFrom(address,address,uint256)", from, address(this), amount));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "transfer");
    }

    function _approve(address token, address spender, uint256 amount) internal {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSignature("approve(address,uint256)", spender, amount));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "approve");
    }
}
