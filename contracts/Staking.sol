// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Staking is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_LOCK_PERIOD = 365 days;
    uint256 public constant MAX_EARLY_WITHDRAW_PENALTY = 5000;
    uint256 public constant RATE_CHANGE_DELAY = 7 days;

    IERC20 public immutable token;

    struct Stake {
        uint256 amount;
        uint256 lockUntil;
        uint256 pendingRewards;
    }

    mapping(address => Stake) public stakes;

    uint256 public rewardRate;
    uint256 public lockPeriod;
    uint256 public earlyWithdrawPenalty;
    uint256 public totalStaked;
    uint256 public totalRewardsPaid;
    uint256 public accumulatedPenalties;
    uint256 public rewardBalance;
    uint256 public rewardPerTokenStored;
    uint256 public lastUpdateTime;

    mapping(address => uint256) public userRewardPerTokenPaid;

    uint256 public pendingRewardRate;
    uint256 public pendingRewardRateApplicableAt;

    event Staked(address indexed user, uint256 amount, uint256 lockUntil);
    event Unstaked(address indexed user, uint256 amount, uint256 penalty);
    event RewardsClaimed(address indexed user, uint256 amount);
    event RewardRateUpdateScheduled(uint256 newRate, uint256 applicableAt);
    event RewardRateUpdated(uint256 newRate);
    event LockPeriodUpdated(uint256 newPeriod);
    event EarlyWithdrawPenaltyUpdated(uint256 newPenalty);
    event RewardsDeposited(address indexed depositor, uint256 amount);
    event PenaltiesWithdrawn(address indexed owner, uint256 amount);

    constructor(
        address _token,
        address _owner,
        uint256 _rewardRate,
        uint256 _lockPeriod,
        uint256 _earlyWithdrawPenalty
    ) Ownable(_owner) {
        require(_token != address(0), "Staking: token is zero address");
        require(_owner != address(0), "Staking: owner is zero address");
        require(_rewardRate <= 10000, "Staking: reward rate too high");
        require(_lockPeriod <= MAX_LOCK_PERIOD, "Staking: lock period too long");
        require(_earlyWithdrawPenalty <= MAX_EARLY_WITHDRAW_PENALTY, "Staking: penalty too high");

        token = IERC20(_token);
        rewardRate = _rewardRate;
        lockPeriod = _lockPeriod;
        earlyWithdrawPenalty = _earlyWithdrawPenalty;
        lastUpdateTime = block.timestamp;
    }

    function stake(uint256 _amount) external nonReentrant updateReward(msg.sender) {
        require(_amount > 0, "Staking: amount is zero");

        token.safeTransferFrom(msg.sender, address(this), _amount);

        Stake storage userStake = stakes[msg.sender];
        bool isNewStaker = userStake.amount == 0;

        if (!isNewStaker) {
            userStake.amount += _amount;
        } else {
            userStake.amount = _amount;
            userStake.lockUntil = lockPeriod > 0 ? block.timestamp + lockPeriod : 0;
        }

        totalStaked += _amount;

        if (isNewStaker) {
            userRewardPerTokenPaid[msg.sender] = rewardPerTokenStored;
        }

        emit Staked(msg.sender, _amount, userStake.lockUntil);
    }

    function unstake(uint256 _amount) external nonReentrant updateReward(msg.sender) {
        require(_amount > 0, "Staking: amount is zero");
        Stake storage userStake = stakes[msg.sender];
        require(userStake.amount >= _amount, "Staking: insufficient staked amount");
        _processUnstake(userStake, _amount);
    }

    function unstakeAll() external nonReentrant updateReward(msg.sender) {
        Stake storage userStake = stakes[msg.sender];
        require(userStake.amount > 0, "Staking: no staked tokens");
        _processUnstake(userStake, userStake.amount);
    }

    function claimRewards() external nonReentrant updateReward(msg.sender) {
        Stake storage userStake = stakes[msg.sender];

        uint256 pending = userStake.pendingRewards;
        require(pending > 0, "Staking: no rewards to claim");
        require(rewardBalance >= pending, "Staking: insufficient reward balance");

        userStake.pendingRewards = 0;
        rewardBalance -= pending;
        totalRewardsPaid += pending;

        token.safeTransfer(msg.sender, pending);

        emit RewardsClaimed(msg.sender, pending);
    }

    function depositRewards(uint256 _amount) external nonReentrant {
        require(_amount > 0, "Staking: amount is zero");
        token.safeTransferFrom(msg.sender, address(this), _amount);
        rewardBalance += _amount;
        emit RewardsDeposited(msg.sender, _amount);
    }

    function withdrawPenalties() external onlyOwner nonReentrant {
        uint256 amount = accumulatedPenalties;
        require(amount > 0, "Staking: no penalties to withdraw");
        accumulatedPenalties = 0;
        token.safeTransfer(msg.sender, amount);
        emit PenaltiesWithdrawn(msg.sender, amount);
    }

    function scheduleRewardRateUpdate(uint256 _newRate) external onlyOwner {
        require(_newRate <= 10000, "Staking: reward rate too high");
        pendingRewardRate = _newRate;
        pendingRewardRateApplicableAt = block.timestamp + RATE_CHANGE_DELAY;
        emit RewardRateUpdateScheduled(_newRate, pendingRewardRateApplicableAt);
    }

    function applyRewardRate() external updateReward(address(0)) {
        require(pendingRewardRateApplicableAt != 0, "Staking: no pending rate change");
        require(block.timestamp >= pendingRewardRateApplicableAt, "Staking: timelock active");
        rewardRate = pendingRewardRate;
        pendingRewardRateApplicableAt = 0;
        emit RewardRateUpdated(rewardRate);
    }

    function setLockPeriod(uint256 _newPeriod) external onlyOwner {
        require(_newPeriod <= MAX_LOCK_PERIOD, "Staking: lock period too long");
        lockPeriod = _newPeriod;
        emit LockPeriodUpdated(_newPeriod);
    }

    function setEarlyWithdrawPenalty(uint256 _newPenalty) external onlyOwner {
        require(_newPenalty <= MAX_EARLY_WITHDRAW_PENALTY, "Staking: penalty too high");
        earlyWithdrawPenalty = _newPenalty;
        emit EarlyWithdrawPenaltyUpdated(_newPenalty);
    }

    function getUserStake(address _user) external view returns (
        uint256 amount,
        uint256 pendingRewards,
        uint256 lockUntil,
        bool isLocked
    ) {
        Stake memory userStake = stakes[_user];
        amount = userStake.amount;
        pendingRewards = earned(_user);
        lockUntil = userStake.lockUntil;
        isLocked = userStake.lockUntil > 0 && block.timestamp < userStake.lockUntil;
    }

    function getPendingRewards(address _user) external view returns (uint256) {
        return earned(_user);
    }

    function getRewardBalance() external view returns (uint256) {
        return rewardBalance;
    }

    function rewardPerToken() public view returns (uint256) {
        uint256 timeElapsed = block.timestamp - lastUpdateTime;
        return rewardPerTokenStored + (rewardRate * timeElapsed * 1e18) / (10000 * 365 days);
    }

    function earned(address _user) public view returns (uint256) {
        Stake memory userStake = stakes[_user];
        if (userStake.amount == 0) return userStake.pendingRewards;

        uint256 currentRPT = rewardPerToken();
        return (userStake.amount * (currentRPT - userRewardPerTokenPaid[_user])) / 1e18
               + userStake.pendingRewards;
    }

    function _processUnstake(Stake storage userStake, uint256 amount) internal {
        bool isEarlyWithdraw = userStake.lockUntil > 0 && block.timestamp < userStake.lockUntil;
        uint256 penalty = 0;
        uint256 transferAmount = amount;

        if (isEarlyWithdraw && earlyWithdrawPenalty > 0) {
            penalty = (amount * earlyWithdrawPenalty) / 10000;
            transferAmount = amount - penalty;
            accumulatedPenalties += penalty;
        }

        userStake.amount -= amount;
        totalStaked -= amount;

        token.safeTransfer(msg.sender, transferAmount);

        emit Unstaked(msg.sender, amount, penalty);
    }

    modifier updateReward(address _user) {
        rewardPerTokenStored = rewardPerToken();
        lastUpdateTime = block.timestamp;

        if (_user != address(0)) {
            Stake storage userStake = stakes[_user];
            if (userStake.amount > 0) {
                userStake.pendingRewards = earned(_user);
                userRewardPerTokenPaid[_user] = rewardPerTokenStored;
            }
        }
        _;
    }
}