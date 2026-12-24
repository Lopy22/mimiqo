// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {MockERC20} from "./MockERC20.sol";

/// @notice Constant-product stand-in for HookitRouterV3. Test only.
contract MockHookitRouter {
    struct Hop {
        address factory;
        uint256 id;
        uint8 market;
        uint160 sqrtPriceLimitX96;
    }

    mapping(address token => uint256) public nativeReserve;
    mapping(address token => uint256) public tokenReserve;

    receive() external payable {}

    function seed(address token, uint256 nativeAmount, uint256 tokens) external payable {
        require(msg.value == nativeAmount, "value");
        nativeReserve[token] += nativeAmount;
        tokenReserve[token] += tokens;
        MockERC20(token).transferFrom(msg.sender, address(this), tokens);
    }

    function quoteExactIn(
        address currencyIn,
        address currencyOut,
        uint256 amountIn,
        Hop[] calldata,
        address,
        uint256
    ) external view returns (uint256) {
        return _quote(currencyIn, currencyOut, amountIn);
    }

    function swapExactIn(
        address currencyIn,
        address currencyOut,
        uint256 amountIn,
        uint256 minOut,
        Hop[] calldata,
        address recipient,
        address,
        uint256
    ) external payable returns (uint256 amountOut) {
        amountOut = _quote(currencyIn, currencyOut, amountIn);
        require(amountOut >= minOut, "minOut");
        if (currencyIn == address(0)) {
            require(msg.value == amountIn, "value");
            nativeReserve[currencyOut] += amountIn;
            tokenReserve[currencyOut] -= amountOut;
            MockERC20(currencyOut).transfer(recipient, amountOut);
        } else {
            require(msg.value == 0, "value");
            MockERC20(currencyIn).transferFrom(msg.sender, address(this), amountIn);
            tokenReserve[currencyIn] += amountIn;
            nativeReserve[currencyIn] -= amountOut;
            (bool ok,) = recipient.call{value: amountOut}("");
            require(ok, "eth");
        }
    }

    function _quote(address currencyIn, address currencyOut, uint256 amountIn) internal view returns (uint256) {
        address token = currencyIn == address(0) ? currencyOut : currencyIn;
        uint256 native = nativeReserve[token];
        uint256 tokens = tokenReserve[token];
        require(native > 0 && tokens > 0 && amountIn > 0, "pool");
        if (currencyIn == address(0)) {
            return (amountIn * tokens) / (native + amountIn);
        }
        return (amountIn * native) / (tokens + amountIn);
    }
}
