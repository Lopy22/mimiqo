// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Keeper surface for pulling launchpad creator fees into the Distributor.
///         Testnet uses MontraFeeAdapter against a mock hook. A later Hookit / Uniswap V4
///         adapter can implement this without changing Bay or Distributor.
interface IFeeAdapter {
    function claimCreatorFees(bytes32 poolId) external;
}
