// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Montra LaunchHook surface used by the keeper. Phase 1 tests this against a mock.
interface ILaunchHook {
    function claim(bytes32 poolId, address to) external;
}
