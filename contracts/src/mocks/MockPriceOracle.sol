// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IPriceOracle} from "../interfaces/IPriceOracle.sol";

/// @notice Owner-set HYPE/USD price for tests and for testnet before a stable pool is deep.
contract MockPriceOracle is IPriceOracle {
    address public owner;
    uint256 internal _hypePriceUsd;

    event PriceSet(uint256 price);

    constructor(uint256 price) {
        require(price > 0, "price");
        owner = msg.sender;
        _hypePriceUsd = price;
    }

    function hypePriceUsd() external view returns (uint256) {
        return _hypePriceUsd;
    }

    function setHypePriceUsd(uint256 price) external {
        require(msg.sender == owner, "owner");
        require(price > 0, "price");
        _hypePriceUsd = price;
        emit PriceSet(price);
    }
}
