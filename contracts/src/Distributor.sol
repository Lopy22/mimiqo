// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IBay} from "./interfaces/IBay.sol";
import {Ownable} from "./lib/Ownable.sol";
import {ReentrancyGuard} from "./lib/ReentrancyGuard.sol";

/// @title Distributor
/// @notice Fees split 50/50. Half stays in the treasury. Half is shared equally by living Mimiqs.
///         When a Mimiq dies, its native coin is recycled to the Mimiqs still alive.
///         Daily top-3 prizes pay the winning holders' personal wallets.
///         Only the owner can emergency-withdraw, and only treasury plus unallocated surplus.
contract Distributor is Ownable, ReentrancyGuard {
    /// @notice Half of every deposit. 5000 / 10000.
    uint256 public constant TREASURY_BPS = 5000;
    uint256 public constant BPS = 10_000;
    uint256 public constant ACC_PRECISION = 1e18;

    /// @notice PARAMETER. Share of treasury fees paid to a day's winners. Default 10%.
    uint256 public winnerShareBps = 1000;

    address public bay;

    uint256 public accHypePerEcho;
    uint256 public liveCount;
    uint256 public treasuryBalance;
    uint256 public echoLiability;
    uint256 public carriedEchoFees;

    mapping(address holder => bool) public living;
    mapping(address holder => uint256) public rewardDebt;
    /// @notice Daily prize ETH that could not be pushed to a holder wallet. The holder claims it.
    mapping(address holder => uint256) public pendingPrizes;
    uint256 public pendingPrizeTotal;
    /// @notice UTC day of the last successful payWinners. Zero means none yet.
    uint256 public lastWinnerDay;

    /// @notice Gas stipend for a direct prize push. A reverting wallet falls back to pendingPrizes.
    uint256 public constant PRIZE_PUSH_GAS = 100_000;

    event BaySet(address indexed bay);
    event FeesDeposited(uint256 total, uint256 toEchoes, uint256 toTreasury, uint256 liveCount);
    event Registered(address indexed holder);
    event Claimed(address indexed holder, address indexed wallet, uint256 amount);
    event Recycled(address indexed holder, uint256 swept, uint256 pendingRewards, uint256 creditedToEchoes, uint256 liveCount);
    event EmergencyWithdraw(address indexed caller, address indexed to, uint256 amount);
    event WinnerShareUpdated(uint256 bps);
    event WinnerPaid(address indexed holder, address indexed recipient, uint256 amount);
    event PrizePending(address indexed holder, uint256 amount);
    event PrizeClaimed(address indexed holder, uint256 amount);
    event HypeReceived(address indexed from, uint256 amount);

    constructor() {}

    receive() external payable {
        emit HypeReceived(msg.sender, msg.value);
    }

    function setBay(address bay_) external onlyOwner {
        require(bay == address(0), "bay set");
        require(bay_ != address(0), "zero");
        bay = bay_;
        emit BaySet(bay_);
    }

    /// @notice Change the winner reward. It is a parameter, defaulting to 10% of treasury fees.
    function setWinnerShareBps(uint256 bps) external onlyOwner {
        require(bps <= BPS, "bps");
        winnerShareBps = bps;
        emit WinnerShareUpdated(bps);
    }

    function register(address holder) external {
        require(msg.sender == bay, "bay");
        require(holder != address(0), "holder");
        require(!living[holder], "living");
        // Flush dust to Mimiqs that were already alive, then let the new one start from here.
        if (carriedEchoFees > 0 && liveCount > 0) {
            uint256 carried = carriedEchoFees;
            carriedEchoFees = 0;
            _creditEchoes(carried);
        }
        living[holder] = true;
        liveCount += 1;
        rewardDebt[holder] = accHypePerEcho;
        emit Registered(holder);
    }

    /// @notice Split msg.value 50/50 between the treasury and living Mimiqs.
    function deposit() external payable nonReentrant {
        require(msg.value > 0, "value");
        uint256 toTreasury = (msg.value * TREASURY_BPS) / BPS;
        uint256 toEchoes = msg.value - toTreasury;
        treasuryBalance += toTreasury;
        _creditEchoes(toEchoes);
        emit FeesDeposited(msg.value, toEchoes, toTreasury, liveCount);
    }

    /// @notice HYPE owed to one living Mimiq that has not been claimed yet.
    function pending(address holder) public view returns (uint256) {
        if (!living[holder]) return 0;
        return (accHypePerEcho - rewardDebt[holder]) / ACC_PRECISION;
    }

    /// @notice Same number as pending(). Named accrue so callers can read the claimable amount.
    function accrue(address holder) external view returns (uint256) {
        return pending(holder);
    }

    /// @notice Send a Mimiq's claimable HYPE to its contract wallet. Anyone may kick this.
    function claim(address holder) external nonReentrant returns (uint256 amount) {
        require(living[holder], "not living");
        amount = pending(holder);
        rewardDebt[holder] = accHypePerEcho;
        if (amount == 0) return 0;
        echoLiability -= amount;
        address wallet = IBay(bay).walletOf(holder);
        require(wallet != address(0), "wallet");
        (bool ok,) = wallet.call{value: amount}("");
        require(ok, "claim");
        emit Claimed(holder, wallet, amount);
    }

    /// @notice Called by Bay during kill. `swept` HYPE is already in this contract.
    ///         The dead Mimiq's unclaimed rewards plus the swept balance go to living Mimiqs.
    ///         If nobody is left alive, that HYPE joins the treasury.
    function recycle(address holder, uint256 swept) external nonReentrant {
        require(msg.sender == bay, "bay");
        require(living[holder], "not living");
        uint256 owed = pending(holder);
        echoLiability -= owed;
        living[holder] = false;
        liveCount -= 1;
        rewardDebt[holder] = 0;

        uint256 pot = owed + swept;
        uint256 credited;
        if (liveCount == 0) {
            treasuryBalance += pot;
        } else {
            credited = _creditEchoes(pot);
        }
        emit Recycled(holder, swept, owed, credited, liveCount);
    }

    /// @notice Owner rescue for any ERC-20 that landed here. ETH accounting is untouched.
    function rescueERC20(address token, address to, uint256 amount) external onlyOwner nonReentrant {
        require(token != address(0) && to != address(0), "args");
        require(amount > 0, "amount");
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSignature("transfer(address,uint256)", to, amount));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "rescue");
    }

    /// @notice Owner-only hatch. It can take treasury ETH and unallocated surplus only.
    ///         It cannot touch echoLiability or pendingPrizeTotal.
    function emergencyWithdraw(address to, uint256 amount) external onlyOwner nonReentrant {
        require(to != address(0), "to");
        require(amount > 0, "amount");
        uint256 available = treasuryBalance + unallocatedSurplus();
        require(amount <= available, "reserved");
        if (amount <= treasuryBalance) treasuryBalance -= amount;
        else treasuryBalance = 0;
        (bool ok,) = to.call{value: amount}("");
        require(ok, "send");
        emit EmergencyWithdraw(msg.sender, to, amount);
    }

    /// @notice ETH that is not treasury, echo liability, pending prizes, or carried echo fees.
    function unallocatedSurplus() public view returns (uint256) {
        uint256 reserved = treasuryBalance + echoLiability + pendingPrizeTotal + carriedEchoFees;
        uint256 balance = address(this).balance;
        if (balance <= reserved) return 0;
        return balance - reserved;
    }

    /// @notice Pay up to three living holders an equal slice of `winnerShareBps` of the treasury.
    ///         ETH goes to the holder's personal wallet, not the locked Mimiq wallet.
    ///         A wallet that rejects ETH is credited in pendingPrizes so the other winners still get paid.
    function payWinners(address[] calldata holders) external nonReentrant {
        require(_isAuthorized(msg.sender), "auth");
        uint256 day = block.timestamp / 1 days;
        require(day > lastWinnerDay, "paid");
        lastWinnerDay = day;
        require(holders.length > 0 && holders.length <= 3, "winners");
        uint256 pot = (treasuryBalance * winnerShareBps) / BPS;
        require(pot > 0, "empty");
        uint256 each = pot / holders.length;
        require(each > 0, "dust");
        uint256 spent = each * holders.length;
        treasuryBalance -= spent;

        for (uint256 i = 0; i < holders.length; i++) {
            address holder = holders[i];
            require(holder != address(0), "holder");
            for (uint256 j = 0; j < i; j++) {
                require(holders[j] != holder, "duplicate");
            }
            _requireLiveHolder(holder);
            (bool ok,) = holder.call{value: each, gas: PRIZE_PUSH_GAS}("");
            if (ok) {
                emit WinnerPaid(holder, holder, each);
            } else {
                pendingPrizes[holder] += each;
                pendingPrizeTotal += each;
                emit PrizePending(holder, each);
            }
        }
    }

    /// @notice Pull a prize that a reverting wallet could not receive during payWinners.
    function claimPendingPrize() external nonReentrant returns (uint256 amount) {
        amount = pendingPrizes[msg.sender];
        require(amount > 0, "empty");
        pendingPrizes[msg.sender] = 0;
        pendingPrizeTotal -= amount;
        (bool ok,) = msg.sender.call{value: amount}("");
        require(ok, "claim");
        emit PrizeClaimed(msg.sender, amount);
    }

    function _requireLiveHolder(address holder) internal view {
        require(living[holder], "not living");
        IBay bay_ = IBay(bay);
        require(bay_.walletOf(holder) != address(0), "not living");
        uint256 tokenId = bay_.echoOf(holder);
        require(tokenId != 0, "dead");
        address nft = bay_.echoNft();
        require(nft != address(0), "nft");
        (bool ok, bytes memory ret) = nft.staticcall(abi.encodeWithSignature("ownerOf(uint256)", tokenId));
        require(ok && ret.length >= 32, "dead");
        require(abi.decode(ret, (address)) == holder, "holder");
    }

    function _isAuthorized(address account) internal view returns (bool) {
        if (account == owner) return true;
        return bay != address(0) && account == IBay(bay).operator();
    }

    function _creditEchoes(uint256 amount) internal returns (uint256 credited) {
        if (amount == 0) return 0;
        if (liveCount == 0) {
            carriedEchoFees += amount;
            return 0;
        }
        uint256 total = amount + carriedEchoFees;
        carriedEchoFees = 0;
        uint256 share = total / liveCount;
        carriedEchoFees = total - (share * liveCount);
        if (share == 0) return 0;
        accHypePerEcho += share * ACC_PRECISION;
        credited = share * liveCount;
        echoLiability += credited;
    }
}
