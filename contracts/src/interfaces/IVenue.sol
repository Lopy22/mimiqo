// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Pluggable swap venue. Testnet uses MockVenue. Mainnet later uses Montra + Uniswap v4.
interface IVenue {
    function swapHypeForTokens(address token, uint256 minOut, address to) external payable returns (uint256 amountOut);
    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to) external returns (uint256 amountOut);
    function swapHypeForTokens(address token, uint256 minOut, address to, uint256 deadline) external payable returns (uint256 amountOut);
    function swapTokensForHype(address token, uint256 amountIn, uint256 minOut, address to, uint256 deadline)
        external
        returns (uint256 amountOut);
    function quoteBuy(address token, uint256 hypeIn) external view returns (uint256 amountOut);
    function quoteSell(address token, uint256 tokenIn) external view returns (uint256 hypeOut);
    function creatorOf(address token) external view returns (address);
    function createdAt(address token) external view returns (uint256);
    function liquidityHype(address token) external view returns (uint256);
    function buyFeeBps(address token) external view returns (uint256);
    function normalFeeBps(address token) external view returns (uint256);
    /// @notice HYPE wei paid for 1e18 token units at the current reserves.
    function spotPriceHype(address token) external view returns (uint256);
}
