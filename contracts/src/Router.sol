// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IVenue} from "./interfaces/IVenue.sol";
import {Ownable} from "./lib/Ownable.sol";

/// @title Router
/// @notice The only swap entry Mimiq wallets are whitelisted to call.
///         Every buy and sell reverts unless the venue will return at least minOut.
contract Router is Ownable {
    IVenue public venue;

    event VenueSet(address indexed venue);
    event Bought(address indexed trader, address indexed token, uint256 hypeIn, uint256 tokenOut, uint256 minOut);
    event Sold(address indexed trader, address indexed token, uint256 tokenIn, uint256 hypeOut, uint256 minOut);

    constructor(address venue_) {
        require(venue_ != address(0), "venue");
        venue = IVenue(venue_);
        emit VenueSet(venue_);
    }

    function setVenue(address nextVenue) external onlyOwner {
        require(nextVenue != address(0), "venue");
        venue = IVenue(nextVenue);
        emit VenueSet(nextVenue);
    }

    function quoteBuy(address token, uint256 amountIn) external view returns (uint256) {
        return venue.quoteBuy(token, amountIn);
    }

    function quoteSell(address token, uint256 amountIn) external view returns (uint256) {
        return venue.quoteSell(token, amountIn);
    }

    function buy(address token, uint256 amountIn, uint256 minOut) external payable returns (uint256 amountOut) {
        require(msg.value == amountIn && amountIn > 0, "amount");
        require(minOut > 0, "minOut");
        require(venue.quoteBuy(token, amountIn) >= minOut, "minOut");
        amountOut = venue.swapHypeForTokens{value: amountIn}(token, minOut, msg.sender, block.timestamp + 3 minutes);
        require(amountOut >= minOut, "minOut");
        emit Bought(msg.sender, token, amountIn, amountOut, minOut);
    }

    function sell(address token, uint256 amountIn, uint256 minOut) external returns (uint256 amountOut) {
        require(amountIn > 0, "amount");
        require(minOut > 0, "minOut");
        require(venue.quoteSell(token, amountIn) >= minOut, "minOut");
        _pull(token, msg.sender, amountIn);
        _approve(token, address(venue), amountIn);
        amountOut = venue.swapTokensForHype(token, amountIn, minOut, msg.sender, block.timestamp + 3 minutes);
        require(amountOut >= minOut, "minOut");
        emit Sold(msg.sender, token, amountIn, amountOut, minOut);
    }

    function _pull(address token, address from, uint256 amount) internal {
        (bool ok, bytes memory ret) =
            token.call(abi.encodeWithSignature("transferFrom(address,address,uint256)", from, address(this), amount));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "transfer");
    }

    function _approve(address token, address spender, uint256 amount) internal {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSignature("approve(address,uint256)", spender, amount));
        if (ok && (ret.length == 0 || abi.decode(ret, (bool)))) return;
        (bool reset,) = token.call(abi.encodeWithSignature("approve(address,uint256)", spender, uint256(0)));
        require(reset, "approve");
        (ok, ret) = token.call(abi.encodeWithSignature("approve(address,uint256)", spender, amount));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "approve");
    }
}
