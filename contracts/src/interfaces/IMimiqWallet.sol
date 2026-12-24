// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IMimiqWallet {
    function initialize(address holder_) external;
    function sweep(address to) external returns (uint256 amount);
    function sweepToken(address token, address to) external returns (uint256 amount);
    function holder() external view returns (address);
}
