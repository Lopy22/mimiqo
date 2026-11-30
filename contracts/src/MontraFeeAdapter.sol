// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IDistributor} from "./interfaces/IDistributor.sol";
import {ILaunchHook} from "./interfaces/ILaunchHook.sol";
import {Ownable} from "./lib/Ownable.sol";
import {ReentrancyGuard} from "./lib/ReentrancyGuard.sol";

/// @title MontraFeeAdapter
/// @notice Keeper calls this to pull creator fees from a LaunchHook into the Distributor.
///         Phase 1 deploys it against a mock hook on Elysium testnet. It does not know mainnet.
contract MontraFeeAdapter is Ownable, ReentrancyGuard {
    IDistributor public distributor;
    ILaunchHook public launchHook;
    address public keeper;

    event KeeperSet(address indexed keeper);
    event HookSet(address indexed hook);
    event CreatorFeesClaimed(bytes32 indexed poolId, address indexed hook, uint256 amount);

    constructor(address distributor_, address launchHook_, address keeper_) {
        require(distributor_ != address(0) && launchHook_ != address(0), "zero");
        distributor = IDistributor(distributor_);
        launchHook = ILaunchHook(launchHook_);
        keeper = keeper_;
    }

    receive() external payable {}

    function setKeeper(address nextKeeper) external onlyOwner {
        require(nextKeeper != address(0), "zero");
        keeper = nextKeeper;
        emit KeeperSet(nextKeeper);
    }

    function setLaunchHook(address nextHook) external onlyOwner {
        require(nextHook != address(0), "zero");
        launchHook = ILaunchHook(nextHook);
        emit HookSet(nextHook);
    }

    /// @notice Claim a pool's creator fees to this adapter, then deposit() them so the 50/50 split runs.
    function claimCreatorFees(bytes32 poolId) external nonReentrant {
        require(msg.sender == keeper || msg.sender == owner, "auth");
        launchHook.claim(poolId, address(this));
        uint256 amount = address(this).balance;
        require(amount > 0, "no fees");
        distributor.deposit{value: amount}();
        emit CreatorFeesClaimed(poolId, address(launchHook), amount);
    }
}
