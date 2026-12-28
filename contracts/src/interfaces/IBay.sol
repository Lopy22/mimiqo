// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IBay {
    function operator() external view returns (address);
    function paused() external view returns (bool);
    function isAllowedTarget(address target) external view returns (bool);
    function walletOf(address holder) external view returns (address);
    function echoOf(address holder) external view returns (uint256);
    function echoNft() external view returns (address);
    function holderValueUsd(address holder) external view returns (uint256);
    function activate() external returns (address wallet);
    function owner() external view returns (address);
    function tokenTreasury() external view returns (address);
}
