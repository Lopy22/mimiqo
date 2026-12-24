// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IAggregatorV3} from "../interfaces/IAggregatorV3.sol";
import {IPriceOracle} from "../interfaces/IPriceOracle.sol";
import {Ownable} from "../lib/Ownable.sol";

/// @title FeedPriceOracle
/// @notice ETH/USD from a Chainlink, Pyth, or RedStone aggregator, with stale, bound, and sequencer checks.
contract FeedPriceOracle is IPriceOracle, Ownable {
    IAggregatorV3 public immutable feed;
    IAggregatorV3 public sequencer;
    uint256 public immutable maxStaleAge;
    uint256 public immutable minPrice;
    uint256 public immutable maxPrice;
    uint256 public gracePeriod;

    event SequencerSet(address indexed sequencer);
    event GracePeriodSet(uint256 gracePeriod);

    constructor(address feed_, uint256 maxStaleAge_, uint256 minPrice_, uint256 maxPrice_, address sequencer_, uint256 gracePeriod_) {
        require(feed_ != address(0), "feed");
        require(maxStaleAge_ > 0, "stale");
        require(minPrice_ > 0 && maxPrice_ > minPrice_, "bounds");
        feed = IAggregatorV3(feed_);
        maxStaleAge = maxStaleAge_;
        minPrice = minPrice_;
        maxPrice = maxPrice_;
        sequencer = IAggregatorV3(sequencer_);
        gracePeriod = gracePeriod_;
    }

    function setSequencer(address next, uint256 grace) external onlyOwner {
        sequencer = IAggregatorV3(next);
        gracePeriod = grace;
        emit SequencerSet(next);
        emit GracePeriodSet(grace);
    }

    function hypePriceUsd() external view returns (uint256) {
        _requireSequencerUp();
        (, int256 answer,, uint256 updatedAt,) = feed.latestRoundData();
        require(answer > 0, "price");
        require(updatedAt > 0 && block.timestamp - updatedAt <= maxStaleAge, "stale");
        uint8 decimals = feed.decimals();
        uint256 price = uint256(answer);
        if (decimals < 18) price *= 10 ** (18 - decimals);
        if (decimals > 18) price /= 10 ** (decimals - 18);
        require(price >= minPrice && price <= maxPrice, "bounds");
        return price;
    }

    function _requireSequencerUp() internal view {
        if (address(sequencer) == address(0)) return;
        (, int256 answer, uint256 startedAt,,) = sequencer.latestRoundData();
        require(answer == 0, "sequencer");
        require(startedAt > 0, "sequencer");
        require(block.timestamp - startedAt > gracePeriod, "grace");
    }
}
