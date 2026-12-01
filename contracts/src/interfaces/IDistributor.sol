// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IDistributor {
    function register(address holder) external;
    function recycle(address holder, uint256 swept) external;
    function deposit() external payable;
    function claim(address holder) external returns (uint256 amount);
}
