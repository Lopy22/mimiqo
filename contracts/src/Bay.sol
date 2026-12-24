// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Mimiq} from "./Mimiq.sol";
import {IDistributor} from "./interfaces/IDistributor.sol";
import {IMimiqWallet} from "./interfaces/IMimiqWallet.sol";
import {IPriceOracle} from "./interfaces/IPriceOracle.sol";
import {IVenue} from "./interfaces/IVenue.sol";
import {IERC20} from "./interfaces/IERC20.sol";
import {Ownable} from "./lib/Ownable.sol";
import {ReentrancyGuard} from "./lib/ReentrancyGuard.sol";

/// @title Bay
/// @notice Factory and registry. A holder who has at least $50 of $MIMQ activates their own
///         soulbound Mimiq and clone wallet. Kill does not look at price. The engine calls kill
///         only after the holder sells or transfers $MIMQ below $10. A price drop by itself must
///         never call kill.
contract Bay is Ownable, ReentrancyGuard {
    /// @notice A wallet must hold at least $50 of $MIMQ to activate. 18-decimal USD.
    uint256 public constant MINT_USD = 50e18;

    Mimiq public immutable echoNft;
    IERC20 public immutable echoToken;
    IPriceOracle public oracle;
    IVenue public venue;
    address public immutable walletImplementation;
    IDistributor public immutable distributor;

    address public operator;
    bool public paused;

    mapping(address holder => bool) public everSpawned;
    mapping(address holder => address wallet) public walletOf;
    /// @notice Token id of the living Mimiq. Zero when the holder has none alive.
    mapping(address holder => uint256) public tokenOf;
    /// @notice How many Mimiqs this holder has been minted, including dead ones.
    mapping(address holder => uint256) public lives;
    mapping(address target => bool) public isAllowedTarget;
    /// @notice True for every clone wallet Bay has deployed, including dead ones.
    mapping(address wallet => bool) public isMimiqWallet;
    /// @notice Operator checkpoint of $MIMQ native price. Activation uses this, not a same-block spot pump.
    uint256 public priceCheckpoint;
    uint256 public priceCheckpointAt;
    uint256 public constant PRICE_MAX_AGE = 1 hours;
    address[] public sweepTokens;
    mapping(address token => bool) public isSweepToken;
    address public tokenTreasury;

    event OperatorSet(address indexed previousOperator, address indexed nextOperator);
    event OracleSet(address indexed oracle);
    event VenueSet(address indexed venue);
    event TargetAllowed(address indexed target, bool allowed);
    event Paused(address indexed caller);
    event Unpaused(address indexed caller);
    event Spawned(address indexed holder, uint256 indexed tokenId, address indexed wallet, uint256 valueUsd);
    event Killed(address indexed holder, address indexed wallet, uint256 hypeSwept, string reason);
    event PriceCheckpoint(uint256 hypePerToken, uint256 at);
    event SweepTokenSet(address indexed token, bool allowed);
    event TokenTreasurySet(address indexed treasury);

    constructor(
        address echoNft_,
        address echoToken_,
        address oracle_,
        address venue_,
        address walletImplementation_,
        address distributor_,
        address operator_
    ) {
        require(echoNft_ != address(0), "nft");
        require(echoToken_ != address(0), "token");
        require(oracle_ != address(0), "oracle");
        require(venue_ != address(0), "venue");
        require(walletImplementation_ != address(0), "impl");
        require(distributor_ != address(0), "dist");
        require(operator_ != address(0), "operator");
        echoNft = Mimiq(echoNft_);
        echoToken = IERC20(echoToken_);
        oracle = IPriceOracle(oracle_);
        venue = IVenue(venue_);
        walletImplementation = walletImplementation_;
        distributor = IDistributor(distributor_);
        operator = operator_;
        tokenTreasury = owner;
        emit OperatorSet(address(0), operator_);
    }

    modifier onlyOperator() {
        require(msg.sender == operator, "operator");
        _;
    }

    function setOperator(address nextOperator) external onlyOwner {
        require(nextOperator != address(0), "operator");
        emit OperatorSet(operator, nextOperator);
        operator = nextOperator;
    }

    function setOracle(address nextOracle) external onlyOwner {
        require(nextOracle != address(0), "oracle");
        oracle = IPriceOracle(nextOracle);
        emit OracleSet(nextOracle);
    }

    function setVenue(address nextVenue) external onlyOwner {
        require(nextVenue != address(0), "venue");
        venue = IVenue(nextVenue);
        emit VenueSet(nextVenue);
    }

    /// @notice Whitelist of contracts a Mimiq wallet may call. Owner only, so the hot operator key cannot add a drainer.
    function setAllowedTarget(address target, bool allowed) external onlyOwner {
        require(target != address(0), "target");
        isAllowedTarget[target] = allowed;
        emit TargetAllowed(target, allowed);
    }

    function pause() external {
        require(msg.sender == owner || msg.sender == operator, "auth");
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    /// @notice Record the current $MIMQ price. Owner or operator. Activation will not use a fresher pumped spot.
    function checkpointPrice() external {
        require(msg.sender == owner || msg.sender == operator, "auth");
        uint256 spot = venue.spotPriceHype(address(echoToken));
        require(spot > 0, "price");
        priceCheckpoint = spot;
        priceCheckpointAt = block.timestamp;
        emit PriceCheckpoint(spot, block.timestamp);
    }

    function setSweepToken(address token, bool allowed) external onlyOwner {
        require(token != address(0), "token");
        if (allowed && !isSweepToken[token]) {
            isSweepToken[token] = true;
            sweepTokens.push(token);
        } else if (!allowed) {
            isSweepToken[token] = false;
        }
        emit SweepTokenSet(token, allowed);
    }

    function setTokenTreasury(address treasury) external onlyOwner {
        require(treasury != address(0), "treasury");
        tokenTreasury = treasury;
        emit TokenTreasurySet(treasury);
    }

    /// @notice USD value of a holder's $MIMQ. Uses the lower of live spot and the last checkpoint when the checkpoint is fresh.
    function holderValueUsd(address holder) public view returns (uint256) {
        uint256 balance = echoToken.balanceOf(holder);
        if (balance == 0) return 0;
        uint256 hypePerToken = _guardedTokenPrice();
        if (hypePerToken == 0) return 0;
        uint256 price = oracle.hypePriceUsd();
        uint256 hypeValue = (balance * hypePerToken) / 1e18;
        return (hypeValue * price) / 1e18;
    }

    function _guardedTokenPrice() internal view returns (uint256) {
        uint256 live = venue.spotPriceHype(address(echoToken));
        if (priceCheckpointAt == 0 || block.timestamp - priceCheckpointAt > PRICE_MAX_AGE) return live;
        if (live == 0) return priceCheckpoint;
        return live < priceCheckpoint ? live : priceCheckpoint;
    }

    /// @notice Predicted clone for the holder's next life. First life uses the holder as salt.
    function predictWallet(address holder) public view returns (address predicted) {
        uint256 life = lives[holder];
        bytes32 salt = life == 0
            ? bytes32(uint256(uint160(holder)))
            : keccak256(abi.encodePacked("MIMIQ.wallet.v1", holder, life));
        bytes memory bytecode = abi.encodePacked(
            hex"3d602d80600a3d3981f3363d3d373d3d3d363d73",
            bytes20(walletImplementation),
            hex"5af43d82803e903d91602b57fd5bf3"
        );
        bytes32 hash = keccak256(abi.encodePacked(bytes1(0xff), address(this), salt, keccak256(bytecode)));
        predicted = address(uint160(uint256(hash)));
    }

    /// @notice The clone wallet. Same address walletOf returns.
    function cloneOf(address holder) external view returns (address) {
        return walletOf[holder];
    }

    /// @notice Token id of a living Mimiq, or 0 if that holder has none right now.
    function echoOf(address holder) external view returns (uint256) {
        if (walletOf[holder] == address(0)) return 0;
        return tokenOf[holder];
    }

    /// @notice Holder opts in. Mints their soulbound Mimiq and deploys a fresh clone wallet.
    ///         The holder pays their own gas. Protocol contracts and Mimiq wallets cannot activate.
    function activate() external nonReentrant returns (address wallet) {
        require(msg.sender == tx.origin, "eoa");
        require(!_blockedActivator(msg.sender), "holder");
        return _spawn(msg.sender);
    }

    /// @notice Operator activation for a smart-contract wallet after the engine has checked multi-block holding.
    function activateFor(address holder) external onlyOperator nonReentrant returns (address wallet) {
        require(holder != address(0), "holder");
        require(!_blockedActivator(holder), "holder");
        return _spawn(holder);
    }

    /// @notice Operator path kept for recovery. Same rules as activate, paid by the operator.
    ///         One living Mimiq per holder. After it dies, $50 mints a new id and a new wallet.
    ///         The burned id stays dead. The old clone is left in place so its history does not move.
    function spawn(address holder) external onlyOperator nonReentrant returns (address wallet) {
        require(holder != address(0), "holder");
        require(!_blockedActivator(holder), "holder");
        return _spawn(holder);
    }

    /// @notice Burn the living Mimiq, sweep HYPE into the distributor, and recycle it.
    ///         This function does not read price. Calling it is the engine's decision.
    function kill(address holder, string calldata reason) external onlyOperator nonReentrant returns (uint256 swept) {
        address wallet = walletOf[holder];
        require(wallet != address(0), "no echo");
        uint256 tokenId = tokenOf[holder];
        swept = IMimiqWallet(wallet).sweep(address(distributor));
        _sweepTokens(wallet);
        distributor.recycle(holder, swept);
        echoNft.burn(tokenId);
        delete walletOf[holder];
        delete tokenOf[holder];
        emit Killed(holder, wallet, swept, reason);
    }

    function _spawn(address holder) internal returns (address wallet) {
        require(!paused, "paused");
        require(holder != address(0), "holder");
        require(walletOf[holder] == address(0), "live");
        require(priceCheckpointAt != 0 && block.timestamp - priceCheckpointAt <= PRICE_MAX_AGE, "price");
        uint256 valueUsd = holderValueUsd(holder);
        require(valueUsd >= MINT_USD, "below $50");
        uint256 checkpointUsd = _usdAtPrice(holder, priceCheckpoint);
        require(checkpointUsd >= MINT_USD, "below $50");

        uint256 life = lives[holder];
        uint256 tokenId;
        if (life == 0) {
            tokenId = echoNft.mint(holder);
        } else {
            tokenId = echoNft.mintLife(holder, life);
        }
        lives[holder] = life + 1;
        everSpawned[holder] = true;
        wallet = _deployClone(holder, life);
        isMimiqWallet[wallet] = true;
        IMimiqWallet(wallet).initialize(holder);
        walletOf[holder] = wallet;
        tokenOf[holder] = tokenId;
        distributor.register(holder);
        emit Spawned(holder, tokenId, wallet, valueUsd);
    }

    function _usdAtPrice(address holder, uint256 hypePerToken) internal view returns (uint256) {
        uint256 balance = echoToken.balanceOf(holder);
        if (balance == 0 || hypePerToken == 0) return 0;
        uint256 price = oracle.hypePriceUsd();
        return (((balance * hypePerToken) / 1e18) * price) / 1e18;
    }

    function _sweepTokens(address wallet) internal {
        address to = tokenTreasury == address(0) ? owner : tokenTreasury;
        IMimiqWallet(wallet).sweepToken(address(echoToken), to);
        for (uint256 i = 0; i < sweepTokens.length; i++) {
            address token = sweepTokens[i];
            if (!isSweepToken[token] || token == address(echoToken)) continue;
            IMimiqWallet(wallet).sweepToken(token, to);
        }
    }

    function _blockedActivator(address account) internal view returns (bool) {
        return account == address(this) || account == address(echoNft) || account == address(echoToken)
            || account == address(oracle) || account == address(venue) || account == walletImplementation
            || account == address(distributor) || isMimiqWallet[account];
    }

    function _deployClone(address holder, uint256 life) internal returns (address instance) {
        bytes32 salt = life == 0
            ? bytes32(uint256(uint160(holder)))
            : keccak256(abi.encodePacked("MIMIQ.wallet.v1", holder, life));
        address impl = walletImplementation;
        assembly {
            let ptr := mload(0x40)
            mstore(ptr, 0x3d602d80600a3d3981f3363d3d373d3d3d363d73000000000000000000000000)
            mstore(add(ptr, 0x14), shl(0x60, impl))
            mstore(add(ptr, 0x28), 0x5af43d82803e903d91602b57fd5bf30000000000000000000000000000000000)
            instance := create2(0, ptr, 0x37, salt)
        }
        require(instance != address(0), "clone");
    }
}
