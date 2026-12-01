// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ILaunchHook} from "../interfaces/ILaunchHook.sol";

/// @notice Stand-in for Montra's LaunchHook. Holds HYPE fees and pays them out via claim(poolId, to).
contract MockLaunchHook is ILaunchHook {
    mapping(bytes32 poolId => uint256 fees) public fees;

    event Funded(bytes32 indexed poolId, uint256 amount);
    event Claimed(bytes32 indexed poolId, address indexed to, uint256 amount);

    function fund(bytes32 poolId) external payable {
        require(msg.value > 0, "value");
        fees[poolId] += msg.value;
        emit Funded(poolId, msg.value);
    }

    function claim(bytes32 poolId, address to) external {
        uint256 amount = fees[poolId];
        require(amount > 0, "empty");
        require(to != address(0), "to");
        fees[poolId] = 0;
        (bool ok,) = to.call{value: amount}("");
        require(ok, "send");
        emit Claimed(poolId, to, amount);
    }
}
