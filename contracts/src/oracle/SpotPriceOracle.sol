// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IPriceOracle} from "../interfaces/IPriceOracle.sol";
import {Ownable} from "../lib/Ownable.sol";

/// @title SpotPriceOracle
/// @notice Owner-set USD price of 1 native coin, 18 decimals. Used on Ink mainnet until a pool oracle is wired.
///         Bay reads this for the $50 activate and $10 death checks. The owner updates it; the operator cannot.
contract SpotPriceOracle is IPriceOracle, Ownable {
    uint256 public priceUsd;

    event PriceUpdated(uint256 priceUsd);

    constructor(uint256 priceUsd_) {
        require(priceUsd_ > 0, "price");
        priceUsd = priceUsd_;
        emit PriceUpdated(priceUsd_);
    }

    function setPriceUsd(uint256 next) external onlyOwner {
        require(next > 0, "price");
        priceUsd = next;
        emit PriceUpdated(next);
    }

    function hypePriceUsd() external view returns (uint256) {
        return priceUsd;
    }
}
