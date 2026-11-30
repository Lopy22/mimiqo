// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IBay {
    function operator() external view returns (address);
    function paused() external view returns (bool);
    function isAllowedTarget(address target) external view returns (bool);
    function walletOf(address holder) external view returns (address);
    function owner() external view returns (address);
}
