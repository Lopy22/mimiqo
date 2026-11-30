// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice USD price of 1 HYPE, scaled by 1e18. A reading of 20e18 means one HYPE is $20.
interface IPriceOracle {
    function hypePriceUsd() external view returns (uint256);
}
