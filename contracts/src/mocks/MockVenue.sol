// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "../interfaces/IERC20.sol";
import {IDistributor} from "../interfaces/IDistributor.sol";
import {IVenue} from "../interfaces/IVenue.sol";
import {MockERC20} from "./MockERC20.sol";

/// @title MockVenue
/// @notice Constant-product launchpad used on testnet, where the mainnet hook venue is not deployed.
///         Tracks creator and creation time, charges a buy fee and a normal fee, and sends fees
///         to the Distributor. Swap emits a Swap event; the token emits Transfer.
contract MockVenue is IVenue {
    struct Pool {
        address creator;
        uint256 createdAt;
        uint256 normalFeeBps;
        uint256 buyFeeBps;
        uint256 hypeReserve;
        uint256 tokenReserve;
        bool exists;
    }

    address public owner;
    IDistributor public feeRecipient;
    mapping(address token => Pool) public pools;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event MarketCreated(address indexed token, address indexed creator, uint256 createdAt);
    event LiquidityAdded(address indexed token, uint256 hype, uint256 tokens);
    event BuyFeeSet(address indexed token, uint256 buyFeeBps);
    event Swap(
        address indexed sender,
        address indexed token,
        bool isBuy,
        uint256 amountIn,
        uint256 amountOut,
        uint256 feeBps
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "owner");
        _;
    }

    constructor(address feeRecipient_, address owner_) {
        require(feeRecipient_ != address(0), "fees");
        owner = owner_ == address(0) ? msg.sender : owner_;
        feeRecipient = IDistributor(feeRecipient_);
        emit OwnershipTransferred(address(0), owner);
    }

    receive() external payable {}

    function setFeeRecipient(address next) external onlyOwner {
        require(next != address(0), "fees");
        feeRecipient = IDistributor(next);
    }

    function transferOwnership(address nextOwner) external onlyOwner {
        require(nextOwner != address(0), "zero");
        emit OwnershipTransferred(owner, nextOwner);
        owner = nextOwner;
    }

    /// @notice List an existing token (used for $MIMQ, which is deployed on its own). Owner only so a listing cannot be front-run.
    function list(address token, address creator, uint256 normalFee, uint256 buyFee) external onlyOwner {
        require(token.code.length > 0, "token");
        require(!pools[token].exists, "exists");
        require(normalFee < 10_000 && buyFee < 10_000, "fee");
        pools[token] = Pool({
            creator: creator,
            createdAt: block.timestamp,
            normalFeeBps: normalFee,
            buyFeeBps: buyFee,
            hypeReserve: 0,
            tokenReserve: 0,
            exists: true
        });
        emit MarketCreated(token, creator, block.timestamp);
    }

    /// @notice Deploy a mock meme coin and open a pool. `creator` is who the engine treats as the coin's maker.
    function launch(string memory name, string memory symbol, address creator, uint256 normalFee, uint256 buyFee)
        external
        returns (address token)
    {
        require(normalFee < 10_000 && buyFee < 10_000, "fee");
        MockERC20 created = new MockERC20(name, symbol, address(this));
        token = address(created);
        pools[token] = Pool({
            creator: creator,
            createdAt: block.timestamp,
            normalFeeBps: normalFee,
            buyFeeBps: buyFee,
            hypeReserve: 0,
            tokenReserve: 0,
            exists: true
        });
        emit MarketCreated(token, creator, block.timestamp);
    }

    function mintMeme(address token, address to, uint256 amount) external {
        Pool memory pool = pools[token];
        require(pool.exists, "market");
        require(msg.sender == owner || msg.sender == pool.creator, "auth");
        MockERC20(token).mint(to, amount);
    }

    function addLiquidity(address token, uint256 tokenAmount) external payable {
        Pool storage pool = pools[token];
        require(pool.exists, "market");
        require(msg.value > 0 && tokenAmount > 0, "amounts");
        require(IERC20(token).transferFrom(msg.sender, address(this), tokenAmount), "pull");
        pool.hypeReserve += msg.value;
        pool.tokenReserve += tokenAmount;
        emit LiquidityAdded(token, msg.value, tokenAmount);
    }

    /// @notice Raise the current buy fee above the normal fee to simulate an anti-snipe window.
    function setBuyFeeBps(address token, uint256 buyFeeBps_) external {
        Pool storage pool = pools[token];
        require(pool.exists, "market");
        require(msg.sender == owner || msg.sender == pool.creator, "auth");
        require(buyFeeBps_ < 10_000, "fee");
        pool.buyFeeBps = buyFeeBps_;
        emit BuyFeeSet(token, buyFeeBps_);
    }

    function creatorOf(address token) external view returns (address) {
        return pools[token].creator;
    }

    function createdAt(address token) external view returns (uint256) {
        return pools[token].createdAt;
    }

    function liquidityHype(address token) external view returns (uint256) {
        return pools[token].hypeReserve;
    }

    function buyFeeBps(address token) external view returns (uint256) {
        return pools[token].buyFeeBps;
    }

    function normalFeeBps(address token) external view returns (uint256) {
        return pools[token].normalFeeBps;
    }

    function spotPriceHype(address token) external view returns (uint256) {
        Pool memory pool = pools[token];
        if (!pool.exists || pool.tokenReserve == 0) return 0;
        return (pool.hypeReserve * 1e18) / pool.tokenReserve;
    }

    function quoteBuy(address token, uint256 hypeIn) public view returns (uint256) {
        Pool memory pool = pools[token];
        if (!pool.exists || pool.hypeReserve == 0 || pool.tokenReserve == 0 || hypeIn == 0) return 0;
        uint256 fee = (hypeIn * pool.buyFeeBps) / 10_000;
        uint256 amountIn = hypeIn - fee;
        return (pool.tokenReserve * amountIn) / (pool.hypeReserve + amountIn);
    }

    function quoteSell(address token, uint256 tokenIn) public view returns (uint256) {
        Pool memory pool = pools[token];
        if (!pool.exists || pool.hypeReserve == 0 || pool.tokenReserve == 0 || tokenIn == 0) return 0;
        uint256 hypeGross = (pool.hypeReserve * tokenIn) / (pool.tokenReserve + tokenIn);
        uint256 fee = (hypeGross * pool.normalFeeBps) / 10_000;
        return hypeGross - fee;
    }

    function swapHypeForTokens(address token, uint256 minOut, address to, uint256 deadline) external payable returns (uint256 amountOut) {
        require(deadline >= block.timestamp, "deadline");
        return _buy(token, minOut, to);
    }

    function swapHypeForTokens(address token, uint256 minOut, address to) external payable returns (uint256 amountOut) {
        return _buy(token, minOut, to);
    }

    function _buy(address token, uint256 minOut, address to) internal returns (uint256 amountOut) {
        Pool storage pool = pools[token];
        require(pool.exists, "market");
        require(to != address(0), "to");
        amountOut = quoteBuy(token, msg.value);
        require(amountOut >= minOut && amountOut > 0, "Slippage");
        require(amountOut < pool.tokenReserve, "liq");
        uint256 fee = (msg.value * pool.buyFeeBps) / 10_000;
        uint256 amountIn = msg.value - fee;
        pool.hypeReserve += amountIn;
        pool.tokenReserve -= amountOut;
        if (fee > 0) {
            feeRecipient.deposit{value: fee}();
        }
        require(IERC20(token).transfer(to, amountOut), "token");
        emit Swap(msg.sender, token, true, msg.value, amountOut, pool.buyFeeBps);
    }

    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to, uint256 deadline)
        external
        returns (uint256 amountOut)
    {
        require(deadline >= block.timestamp, "deadline");
        return swapTokensForHype(token, amountIn, minOut, to);
    }

    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to)
        public
        returns (uint256 amountOut)
    {
        Pool storage pool = pools[token];
        require(pool.exists, "market");
        require(to != address(0), "to");
        amountOut = quoteSell(token, amountIn);
        require(amountOut >= minOut && amountOut > 0, "Slippage");
        uint256 hypeGross = (pool.hypeReserve * amountIn) / (pool.tokenReserve + amountIn);
        uint256 fee = hypeGross - amountOut;
        require(IERC20(token).transferFrom(msg.sender, address(this), amountIn), "pull");
        pool.tokenReserve += amountIn;
        pool.hypeReserve -= hypeGross;
        if (fee > 0) {
            feeRecipient.deposit{value: fee}();
        }
        (bool ok,) = to.call{value: amountOut}("");
        require(ok, "hype");
        emit Swap(msg.sender, token, false, amountIn, amountOut, pool.normalFeeBps);
    }
}
