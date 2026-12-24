// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IBay} from "./interfaces/IBay.sol";

/// @title MimiqWallet
/// @notice Implementation behind each EIP-1167 clone. One clone per holder, keyed by CREATE2.
///         execute() can only reach targets Bay has whitelisted. sweep() belongs to Bay, for death.
contract MimiqWallet {
    address public bay;
    address public holder;
    bool public initialized;
    uint256 private _locked;

    event Executed(address indexed target, uint256 value, bytes data);
    event Approved(address indexed token, address indexed spender, uint256 amount);
    event Swept(address indexed to, uint256 amount);
    event TokenSwept(address indexed token, address indexed to, uint256 amount);
    event SweepTokenFailed(address indexed token);

    constructor() {
        // Lock the implementation so nobody can initialize the logic contract itself.
        initialized = true;
        bay = address(0xdead);
        holder = address(0xdead);
    }

    receive() external payable {}

    function initialize(address holder_) external {
        require(!initialized, "init");
        require(holder_ != address(0), "holder");
        initialized = true;
        holder = holder_;
        bay = msg.sender;
    }

    modifier onlyOperator() {
        require(msg.sender == IBay(bay).operator(), "operator");
        _;
    }

    modifier onlyBay() {
        require(msg.sender == bay, "bay");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 0, "reentrancy");
        _locked = 1;
        _;
        _locked = 0;
    }

    modifier whileAlive() {
        require(IBay(bay).walletOf(holder) == address(this), "dead");
        _;
    }

    /// @notice Call a whitelisted target. Used by the engine to trade through the Mimiq.
    function execute(address target, uint256 value, bytes calldata data)
        external
        onlyOperator
        whileAlive
        nonReentrant
        returns (bytes memory result)
    {
        require(!IBay(bay).paused(), "paused");
        require(target != address(this), "self");
        require(IBay(bay).isAllowedTarget(target), "not allowed");
        require(target.code.length > 0, "no code");
        (bool ok, bytes memory ret) = target.call{value: value}(data);
        if (!ok) {
            assembly {
                revert(add(ret, 32), mload(ret))
            }
        }
        emit Executed(target, value, data);
        return ret;
    }

    /// @notice Approve a whitelisted spender (the router) to pull a coin this Mimiq holds.
    function approveToken(address token, address spender, uint256 amount) external onlyOperator whileAlive {
        require(!IBay(bay).paused(), "paused");
        require(IBay(bay).isAllowedTarget(spender), "not allowed");
        require(token.code.length > 0, "no code");
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSignature("approve(address,uint256)", spender, amount));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "approve");
        emit Approved(token, spender, amount);
    }

    /// @notice Send the entire HYPE balance somewhere. Only Bay, and only as part of kill().
    function sweep(address to) external onlyBay returns (uint256 amount) {
        require(to != address(0), "to");
        amount = address(this).balance;
        if (amount > 0) {
            (bool ok,) = to.call{value: amount}("");
            require(ok, "sweep");
        }
        emit Swept(to, amount);
    }

    /// @notice Send the whole balance of one ERC-20. Only Bay, and only as part of kill().
    ///         A reverting token does not revert the kill. It emits SweepTokenFailed instead.
    function sweepToken(address token, address to) external onlyBay returns (uint256 amount) {
        return _sweepToken(token, to, false);
    }

    /// @notice Recover an ERC-20 left in a dead wallet. Only the Bay owner, and only to tokenTreasury.
    function sweepERC20(address token) external returns (uint256 amount) {
        address owner_ = IBay(bay).owner();
        require(msg.sender == owner_ && IBay(bay).walletOf(holder) != address(this), "auth");
        address to = IBay(bay).tokenTreasury();
        if (to == address(0)) to = owner_;
        return _sweepToken(token, to, true);
    }

    function _sweepToken(address token, address to, bool strict) internal returns (uint256 amount) {
        require(token != address(0) && to != address(0), "args");
        (bool okBal, bytes memory balRet) = token.staticcall(abi.encodeWithSignature("balanceOf(address)", address(this)));
        if (!okBal || balRet.length < 32) {
            if (strict) revert("balance");
            emit SweepTokenFailed(token);
            return 0;
        }
        amount = abi.decode(balRet, (uint256));
        if (amount == 0) return 0;
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSignature("transfer(address,uint256)", to, amount));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) {
            if (strict) revert("sweep token");
            emit SweepTokenFailed(token);
            return 0;
        }
        emit TokenSwept(token, to, amount);
    }
}
