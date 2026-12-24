// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Minimal SafeERC20 helpers, including forceApprove for tokens that reject non-zero allowances.
library SafeERC20 {
    function safeTransfer(address token, address to, uint256 amount) internal {
        _call(token, abi.encodeWithSignature("transfer(address,uint256)", to, amount));
    }

    function safeTransferFrom(address token, address from, address to, uint256 amount) internal {
        _call(token, abi.encodeWithSignature("transferFrom(address,address,uint256)", from, to, amount));
    }

    function forceApprove(address token, address spender, uint256 amount) internal {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSignature("approve(address,uint256)", spender, amount));
        if (ok && (ret.length == 0 || abi.decode(ret, (bool)))) return;
        _call(token, abi.encodeWithSignature("approve(address,uint256)", spender, uint256(0)));
        _call(token, abi.encodeWithSignature("approve(address,uint256)", spender, amount));
    }

    function balanceOf(address token, address account) internal view returns (uint256) {
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSignature("balanceOf(address)", account));
        require(ok && ret.length >= 32, "balance");
        return abi.decode(ret, (uint256));
    }

    function decimals(address token) internal view returns (uint8) {
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSignature("decimals()"));
        if (!ok || ret.length < 32) return 18;
        uint256 value = abi.decode(ret, (uint256));
        require(value <= 18, "decimals");
        return uint8(value);
    }

    function _call(address token, bytes memory data) private {
        (bool ok, bytes memory ret) = token.call(data);
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "token");
    }
}
