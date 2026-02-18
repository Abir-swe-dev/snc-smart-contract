// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title Vesting
 * @notice Manages token vesting schedules.
 * @dev Supported tokens: Standard ERC20 only.
 *      Fee-on-transfer, rebasing, reflective, or deflationary tokens are NOT supported.
 *      Using non-standard tokens may result in loss of funds or incorrect accounting.
 */
contract Vesting is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public immutable token;

    struct VestingSchedule {
        address beneficiary;
        uint256 totalAmount;
        uint256 released;
        uint256 startTime;
        uint256 duration;
        uint256 cliff;
        bool revocable;
        bool revoked;
    }

    mapping(address => VestingSchedule[]) public vestingSchedules;
    mapping(address => uint256) public vestingSchedulesCount;

    event VestingCreated(
        address indexed beneficiary,
        uint256 indexed scheduleId,
        uint256 totalAmount,
        uint256 startTime,
        uint256 duration,
        uint256 cliff,
        bool revocable
    );

    event TokensReleased(
        address indexed beneficiary,
        uint256 indexed scheduleId,
        uint256 amount
    );

    event VestingRevoked(
        address indexed beneficiary,
        uint256 indexed scheduleId,
        uint256 revokedAmount
    );

    constructor(address _token, address _owner) Ownable(_owner) {
        require(_token != address(0), "Vesting: token is zero address");
        require(_owner != address(0), "Vesting: owner is zero address");
        token = IERC20(_token);
    }

    function createVestingSchedule(
        address _beneficiary,
        uint256 _totalAmount,
        uint256 _startTime,
        uint256 _duration,
        uint256 _cliff,
        bool _revocable
    ) external onlyOwner {
        require(_beneficiary != address(0), "Vesting: beneficiary is zero address");
        require(_startTime > block.timestamp, "Vesting: start time in past");
        require(_totalAmount > 0, "Vesting: total amount is zero");
        require(_duration > 0, "Vesting: duration is zero");
        require(_cliff <= _duration, "Vesting: cliff exceeds duration");
        require(_startTime > 0, "Vesting: start time is zero");

        token.safeTransferFrom(msg.sender, address(this), _totalAmount);
        uint256 received = _totalAmount;

        uint256 scheduleId = vestingSchedulesCount[_beneficiary];

        vestingSchedules[_beneficiary].push(
            VestingSchedule({
                beneficiary: _beneficiary,
                totalAmount: received,
                released: 0,
                startTime: _startTime,
                duration: _duration,
                cliff: _cliff,
                revocable: _revocable,
                revoked: false
            })
        );

        vestingSchedulesCount[_beneficiary]++;

        emit VestingCreated(
            _beneficiary,
            scheduleId,
            received,
            _startTime,
            _duration,
            _cliff,
            _revocable
        );
    }

    function release(address _beneficiary, uint256 _scheduleId) external nonReentrant {
        require(
            _beneficiary != address(0),
            "Vesting: beneficiary is zero address"
        );
        require(
            _scheduleId < vestingSchedulesCount[_beneficiary],
            "Vesting: schedule does not exist"
        );

        VestingSchedule storage schedule = vestingSchedules[_beneficiary][_scheduleId];

        require(!schedule.revoked, "Vesting: schedule is revoked");
        require(block.timestamp >= schedule.startTime, "Vesting: vesting has not started");

        uint256 releasable = _calculateReleasableAmount(schedule);
        require(releasable > 0, "Vesting: no tokens to release");

        token.safeTransfer(_beneficiary, releasable);
        uint256 actualReleased = releasable;

        schedule.released += actualReleased;

        emit TokensReleased(_beneficiary, _scheduleId, actualReleased);
    }

    function releaseAll(address _beneficiary) external nonReentrant {
        require(
            _beneficiary != address(0),
            "Vesting: beneficiary is zero address"
        );

        uint256 totalReleasable = 0;
        uint256 count = vestingSchedulesCount[_beneficiary];

        for (uint256 i = 0; i < count; i++) {
            VestingSchedule storage schedule = vestingSchedules[_beneficiary][i];

            if (schedule.revoked || block.timestamp < schedule.startTime) {
                continue;
            }

            uint256 releasable = _calculateReleasableAmount(schedule);
            if (releasable > 0) {
                schedule.released += releasable;
                totalReleasable += releasable;
                emit TokensReleased(_beneficiary, i, releasable);
            }
        }

        require(totalReleasable > 0, "Vesting: no tokens to release");

        token.safeTransfer(_beneficiary, totalReleasable);
    }

    function revoke(address _beneficiary, uint256 _scheduleId) external onlyOwner {
        require(
            _scheduleId < vestingSchedulesCount[_beneficiary],
            "Vesting: schedule does not exist"
        );

        VestingSchedule storage schedule = vestingSchedules[_beneficiary][_scheduleId];

        require(schedule.revocable, "Vesting: schedule is not revocable");
        require(!schedule.revoked, "Vesting: schedule already revoked");

        uint256 releasable = _calculateReleasableAmount(schedule);

        schedule.revoked = true;

        if (releasable > 0) {
            token.safeTransfer(_beneficiary, releasable);
            uint256 actualReleased = releasable;
            schedule.released += actualReleased;
            emit TokensReleased(_beneficiary, _scheduleId, actualReleased);
        }

        uint256 contractBalance = token.balanceOf(address(this));
        uint256 scheduleRemaining = schedule.totalAmount - schedule.released;
        uint256 revokedAmount = scheduleRemaining > contractBalance ? contractBalance : scheduleRemaining;

        if (revokedAmount > 0) {
            token.safeTransfer(owner(), revokedAmount);
        }

        emit VestingRevoked(_beneficiary, _scheduleId, revokedAmount);
    }

    function getVestingSchedule(
        address _beneficiary,
        uint256 _scheduleId
    ) external view returns (VestingSchedule memory) {
        require(
            _scheduleId < vestingSchedulesCount[_beneficiary],
            "Vesting: schedule does not exist"
        );
        return vestingSchedules[_beneficiary][_scheduleId];
    }

    function getReleasableAmount(
        address _beneficiary,
        uint256 _scheduleId
    ) external view returns (uint256) {
        require(
            _scheduleId < vestingSchedulesCount[_beneficiary],
            "Vesting: schedule does not exist"
        );

        VestingSchedule memory schedule = vestingSchedules[_beneficiary][_scheduleId];

        if (schedule.revoked || block.timestamp < schedule.startTime) {
            return 0;
        }

        return _calculateReleasableAmount(schedule);
    }

    function getTotalReleasableAmount(address _beneficiary) external view returns (uint256) {
        uint256 total = 0;
        uint256 count = vestingSchedulesCount[_beneficiary];

        for (uint256 i = 0; i < count; i++) {
            VestingSchedule memory schedule = vestingSchedules[_beneficiary][i];

            if (schedule.revoked || block.timestamp < schedule.startTime) {
                continue;
            }

            total += _calculateReleasableAmount(schedule);
        }

        return total;
    }

    function _calculateReleasableAmount(
        VestingSchedule memory schedule
    ) internal view returns (uint256) {
        if (block.timestamp < schedule.startTime + schedule.cliff) {
            return 0;
        }

        if (block.timestamp >= schedule.startTime + schedule.duration) {
            return schedule.totalAmount - schedule.released;
        }
        uint256 elapsed = block.timestamp - schedule.startTime;
        uint256 vested = (schedule.totalAmount * elapsed) / schedule.duration;

        if (vested > schedule.totalAmount) {
            vested = schedule.totalAmount;
        }

        return vested - schedule.released;
    }
}

