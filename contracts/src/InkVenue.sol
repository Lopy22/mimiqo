// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IVenue} from "./interfaces/IVenue.sol";
import {Ownable} from "./lib/Ownable.sol";
import {ReentrancyGuard} from "./lib/ReentrancyGuard.sol";
import {SafeERC20} from "./lib/SafeERC20.sol";

interface IHookitRouter {
    struct Hop {
        address factory;
        uint256 id;
        uint8 market;
        uint160 sqrtPriceLimitX96;
    }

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

interface IStateView {
    function getSlot0(bytes32 poolId)
        external
        view
        returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee);
}

/// @title InkVenue
/// @notice Mainnet IVenue. Swaps use caller minOut and a real deadline. View prices read StateView or an attested price.
///         Never STATICCALLs a V4 quoter.
contract InkVenue is IVenue, Ownable, ReentrancyGuard {
    address public constant NATIVE = address(0);
    uint256 public constant BPS = 10_000;
    uint256 public constant DEFAULT_DEADLINE_WINDOW = 3 minutes;

    IHookitRouter public immutable hookitRouter;
    address public immutable factory;
    IStateView public stateView;
    address public weth;
    address public swapRouter;

    struct Market {
        address creator;
        uint256 createdAt;
        uint256 launchId;
        uint8 market;
        uint8 decimals;
        bool tokenIsCurrency0;
        bytes32 poolId;
        uint256 liquidityNative;
        uint256 feeBps;
        uint256 attestedHypePerToken;
        uint256 attestedAt;
        bool allowed;
    }

    mapping(address token => Market) public markets;

    event MarketSet(address indexed token, uint256 launchId, uint8 market, bool allowed);
    event PriceAttested(address indexed token, uint256 hypePerToken, uint256 attestedAt);
    event StateViewSet(address indexed stateView);
    event Swap(address indexed sender, address indexed token, bool isBuy, uint256 amountIn, uint256 amountOut, uint256 feeBps);

    constructor(address hookitRouter_, address factory_, address stateView_, address weth_) {
        require(hookitRouter_ != address(0) && factory_ != address(0), "zero");
        require(hookitRouter_.code.length > 0 && factory_.code.length > 0, "code");
        hookitRouter = IHookitRouter(hookitRouter_);
        factory = factory_;
        stateView = IStateView(stateView_);
        weth = weth_;
    }

    receive() external payable {
        require(msg.sender == weth || msg.sender == address(hookitRouter) || msg.sender == swapRouter, "eth");
    }

    /// @notice Owner rescue for ETH that arrived from WETH, the Hookit router, or the Mimiq router.
    function rescueEth(address to) external onlyOwner nonReentrant {
        require(to != address(0), "to");
        uint256 amount = address(this).balance;
        require(amount > 0, "empty");
        (bool ok,) = to.call{value: amount}("");
        require(ok, "send");
    }

    function setStateView(address next) external onlyOwner {
        stateView = IStateView(next);
        emit StateViewSet(next);
    }

    function setSwapRouter(address next) external onlyOwner {
        swapRouter = next;
    }

    function setMarket(
        address token,
        address creator,
        uint256 launchId,
        uint8 market,
        bytes32 poolId,
        bool tokenIsCurrency0,
        uint256 liquidityNative,
        uint256 feeBps,
        bool allowed
    ) external onlyOwner {
        require(token != address(0) && token.code.length > 0, "token");
        require(launchId > 0, "launch");
        require(feeBps <= 1_000, "fee");
        markets[token] = Market({
            creator: creator,
            createdAt: markets[token].createdAt == 0 ? block.timestamp : markets[token].createdAt,
            launchId: launchId,
            market: market,
            decimals: SafeERC20.decimals(token),
            tokenIsCurrency0: tokenIsCurrency0,
            poolId: poolId,
            liquidityNative: liquidityNative,
            feeBps: feeBps,
            attestedHypePerToken: markets[token].attestedHypePerToken,
            attestedAt: markets[token].attestedAt,
            allowed: allowed
        });
        emit MarketSet(token, launchId, market, allowed);
    }

    /// @notice Operator-attested view price, in native wei per one whole token. Used when StateView is unset.
    function attestPrice(address token, uint256 hypePerToken) external {
        require(msg.sender == owner, "owner");
        require(markets[token].allowed, "token");
        require(hypePerToken > 0, "price");
        markets[token].attestedHypePerToken = hypePerToken;
        markets[token].attestedAt = block.timestamp;
        emit PriceAttested(token, hypePerToken, block.timestamp);
    }

    function swapHypeForTokens(address token, uint256 minOut, address to) external payable returns (uint256) {
        return swapHypeForTokens(token, minOut, to, block.timestamp + DEFAULT_DEADLINE_WINDOW);
    }

    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to) external returns (uint256) {
        return swapTokensForHype(token, amountIn, minOut, to, block.timestamp + DEFAULT_DEADLINE_WINDOW);
    }

    function swapHypeForTokens(address token, uint256 minOut, address to, uint256 deadline)
        public
        payable
        nonReentrant
        returns (uint256 amountOut)
    {
        require(msg.value > 0 && minOut > 0 && to != address(0), "args");
        require(deadline >= block.timestamp, "deadline");
        _requireAllowed(token);
        uint256 beforeBal = SafeERC20.balanceOf(token, to);
        hookitRouter.swapExactIn{value: msg.value}(
            NATIVE, token, msg.value, minOut, _hops(token), to, to, deadline
        );
        amountOut = SafeERC20.balanceOf(token, to) - beforeBal;
        require(amountOut >= minOut, "minOut");
        emit Swap(msg.sender, token, true, msg.value, amountOut, markets[token].feeBps);
    }

    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to, uint256 deadline)
        public
        nonReentrant
        returns (uint256 amountOut)
    {
        require(amountIn > 0 && minOut > 0 && to != address(0), "args");
        require(deadline >= block.timestamp, "deadline");
        _requireAllowed(token);
        uint256 beforeToken = SafeERC20.balanceOf(token, address(this));
        SafeERC20.safeTransferFrom(token, msg.sender, address(this), amountIn);
        uint256 received = SafeERC20.balanceOf(token, address(this)) - beforeToken;
        require(received > 0, "amount");
        SafeERC20.forceApprove(token, address(hookitRouter), received);
        uint256 beforeEth = to.balance;
        hookitRouter.swapExactIn(token, NATIVE, received, minOut, _hops(token), to, to, deadline);
        amountOut = to.balance - beforeEth;
        require(amountOut >= minOut, "minOut");
        emit Swap(msg.sender, token, false, received, amountOut, markets[token].feeBps);
    }

    function quoteBuy(address token, uint256 hypeIn) public view returns (uint256 amountOut) {
        _requireAllowed(token);
        uint256 spot = _spot(token);
        require(spot > 0 && hypeIn > 0, "quote");
        uint256 unit = 10 ** markets[token].decimals;
        uint256 gross = (hypeIn * unit) / spot;
        uint256 fee = (gross * markets[token].feeBps) / BPS;
        amountOut = gross - fee;
    }

    function quoteSell(address token, uint256 tokenIn) public view returns (uint256 hypeOut) {
        _requireAllowed(token);
        uint256 spot = _spot(token);
        require(spot > 0 && tokenIn > 0, "quote");
        uint256 unit = 10 ** markets[token].decimals;
        uint256 gross = (tokenIn * spot) / unit;
        uint256 fee = (gross * markets[token].feeBps) / BPS;
        hypeOut = gross - fee;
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

    /// @notice Native wei for one whole token, using token decimals. View-safe.
    function spotPriceHype(address token) external view returns (uint256) {
        if (!markets[token].allowed) return 0;
        uint256 spot = _spot(token);
        if (spot == 0) return 0;
        // Bay values balances as balance * spot / 1e18, so scale a non-18-decimal token back to 18.
        uint8 decimals = markets[token].decimals;
        if (decimals == 18) return spot;
        if (decimals < 18) return spot * (10 ** (18 - decimals));
        return spot / (10 ** (decimals - 18));
    }

    function _spot(address token) internal view returns (uint256) {
        Market storage market = markets[token];
        if (address(stateView) != address(0) && market.poolId != bytes32(0)) {
            (uint160 sqrtPriceX96,,,) = stateView.getSlot0(market.poolId);
            if (sqrtPriceX96 > 0) return _priceFromSqrt(sqrtPriceX96, market.tokenIsCurrency0, market.decimals);
        }
        if (market.attestedAt == 0 || block.timestamp - market.attestedAt > 1 hours) return 0;
        return market.attestedHypePerToken;
    }

    function _priceFromSqrt(uint160 sqrtPriceX96, bool tokenIsCurrency0, uint8 decimals) internal pure returns (uint256) {
        uint256 unit = 10 ** decimals;
        uint256 priceX192 = uint256(sqrtPriceX96) * uint256(sqrtPriceX96);
        if (priceX192 == 0) return 0;
        // currency1 per currency0, scaled by `unit` of the token.
        if (!tokenIsCurrency0) {
            // token is currency1, native is currency0: native per token = unit * 2^192 / priceX192
            return (unit << 192) / priceX192;
        }
        // token is currency0, native is currency1: native per token = priceX192 * unit / 2^192
        return (priceX192 * unit) >> 192;
    }

    function _requireAllowed(address token) internal view {
        require(markets[token].allowed, "token");
    }

    function _hops(address token) internal view returns (IHookitRouter.Hop[] memory hops) {
        hops = new IHookitRouter.Hop[](1);
        hops[0] = IHookitRouter.Hop({
            factory: factory,
            id: markets[token].launchId,
            market: markets[token].market,
            sqrtPriceLimitX96: 0
        });
    }
}
