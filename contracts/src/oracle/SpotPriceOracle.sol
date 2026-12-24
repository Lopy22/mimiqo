// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IPriceOracle} from "../interfaces/IPriceOracle.sol";
import {Ownable} from "../lib/Ownable.sol";
import {FeedPriceOracle} from "./FeedPriceOracle.sol";

/// @title SpotPriceOracle
/// @notice Owner-set ETH/USD with stale and bound checks. If a feed is set, the feed wins.
contract SpotPriceOracle is IPriceOracle, Ownable {
    uint256 public priceUsd;
    uint256 public updatedAt;
    uint256 public immutable maxStaleAge;
    uint256 public immutable minPrice;
    uint256 public immutable maxPrice;
    FeedPriceOracle public feedOracle;
    address public keeper;

    event PriceUpdated(uint256 priceUsd, uint256 updatedAt);
    event FeedOracleSet(address indexed feedOracle);

    constructor(uint256 priceUsd_, uint256 maxStaleAge_, uint256 minPrice_, uint256 maxPrice_) {
        require(maxStaleAge_ > 0, "stale");
        require(minPrice_ > 0 && maxPrice_ > minPrice_, "bounds");
        maxStaleAge = maxStaleAge_;
        minPrice = minPrice_;
        maxPrice = maxPrice_;
        _setPrice(priceUsd_);
    }

    function setFeedOracle(address next) external onlyOwner {
        feedOracle = FeedPriceOracle(next);
        emit FeedOracleSet(next);
    }

    function setPriceUsd(uint256 next) external onlyOwner {
        _setPrice(next);
    }

    function setKeeper(address next) external onlyOwner {
        keeper = next;
    }

    /// @notice Owner or keeper can refresh the timestamp so a fallback price does not expire between updates.
    function refresh() external {
        require(msg.sender == owner || msg.sender == keeper, "auth");
        require(priceUsd >= minPrice && priceUsd <= maxPrice, "bounds");
        updatedAt = block.timestamp;
        emit PriceUpdated(priceUsd, updatedAt);
    }

    function hypePriceUsd() external view returns (uint256) {
        if (address(feedOracle) != address(0)) return feedOracle.hypePriceUsd();
        require(updatedAt > 0 && block.timestamp - updatedAt <= maxStaleAge, "stale");
        require(priceUsd >= minPrice && priceUsd <= maxPrice, "bounds");
        return priceUsd;
    }

    function _setPrice(uint256 next) internal {
        require(next >= minPrice && next <= maxPrice, "bounds");
        priceUsd = next;
        updatedAt = block.timestamp;
        emit PriceUpdated(next, updatedAt);
    }
}
