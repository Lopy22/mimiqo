// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IPriceOracle} from "../interfaces/IPriceOracle.sol";
import {IVenue} from "../interfaces/IVenue.sol";
import {Ownable} from "../lib/Ownable.sol";

/// @title PoolPriceOracle
/// @notice Native/USD from a stable pool, guarded by stale age and min/max bounds.
///         A poke records the reading. Reads revert when the last poke is stale or out of bounds.
contract PoolPriceOracle is IPriceOracle, Ownable {
    IVenue public immutable venue;
    address public immutable stable;
    uint256 public immutable maxStaleAge;
    uint256 public immutable minPrice;
    uint256 public immutable maxPrice;
    uint256 public updatedAt;
    uint256 public lastPrice;

    event Poked(uint256 price, uint256 updatedAt);

    constructor(address venue_, address stable_, uint256 maxStaleAge_, uint256 minPrice_, uint256 maxPrice_) {
        require(venue_ != address(0) && stable_ != address(0), "zero");
        require(maxStaleAge_ > 0, "stale");
        require(minPrice_ > 0 && maxPrice_ > minPrice_, "bounds");
        venue = IVenue(venue_);
        stable = stable_;
        maxStaleAge = maxStaleAge_;
        minPrice = minPrice_;
        maxPrice = maxPrice_;
    }

    function poke() external returns (uint256 price) {
        price = _read();
        lastPrice = price;
        updatedAt = block.timestamp;
        emit Poked(price, updatedAt);
    }

    function hypePriceUsd() external view returns (uint256) {
        require(updatedAt > 0 && block.timestamp - updatedAt <= maxStaleAge, "stale");
        uint256 price = lastPrice;
        require(price >= minPrice && price <= maxPrice, "bounds");
        return price;
    }

    function _read() internal view returns (uint256) {
        uint256 hypePerStable = venue.spotPriceHype(stable);
        require(hypePerStable > 0, "no price");
        uint256 price = 1e36 / hypePerStable;
        require(price >= minPrice && price <= maxPrice, "bounds");
        return price;
    }
}
