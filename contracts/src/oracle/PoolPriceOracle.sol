// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IPriceOracle} from "../interfaces/IPriceOracle.sol";
import {IVenue} from "../interfaces/IVenue.sol";

/// @title PoolPriceOracle
/// @notice HYPE/USD from a constant-product pool of a $1 stablecoin against HYPE.
///         `spotPriceHype(stable)` is HYPE wei per 1 stable token (1e18 units).
///         USD per HYPE = 1 / that price. Point Bay at this, or at MockPriceOracle on testnet.
contract PoolPriceOracle is IPriceOracle {
    IVenue public immutable venue;
    address public immutable stable;

    constructor(address venue_, address stable_) {
        require(venue_ != address(0) && stable_ != address(0), "zero");
        venue = IVenue(venue_);
        stable = stable_;
    }

    function hypePriceUsd() external view returns (uint256) {
        uint256 hypePerStable = venue.spotPriceHype(stable);
        require(hypePerStable > 0, "no price");
        return 1e36 / hypePerStable;
    }
}
