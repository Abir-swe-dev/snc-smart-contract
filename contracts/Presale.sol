// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";


contract Presale is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    //State Variables 

    IERC20 public immutable token;
    uint256 public immutable saleTokenDecimals;
    uint256 public immutable saleTokenUnit;
    address public immutable paymentToken;

    enum RoundType {
        PrivateRound,
        Presale,
        IDO
    }

    struct Round {
        RoundType roundType;
        uint256 startTime;
        uint256 endTime;
        uint256 price;
        uint256 totalTokens;
        uint256 soldTokens;
        uint256 minPurchase;
        uint256 maxPurchase;
        uint256 raisedAmount;
        bool whitelistRequired;
        bool active;
    }

    mapping(uint256 => Round) public rounds;
    uint256 public roundsCount;

  
    uint256 public activeRoundsCount;

    mapping(address => mapping(uint256 => uint256)) public userPurchases;
    mapping(address => mapping(uint256 => uint256)) public userSpent;
    mapping(uint256 => mapping(address => bool)) public whitelist;
    mapping(address => mapping(uint256 => uint256)) public refundableTokens;
    mapping(address => mapping(uint256 => uint256)) public refundableAmount;

    uint256 public totalReserved;

    // Events

    event RoundCreated(
        uint256 indexed roundId,
        RoundType roundType,
        uint256 startTime,
        uint256 endTime,
        uint256 price,
        uint256 totalTokens
    );
    event RoundStarted(uint256 indexed roundId);
    event RoundEnded(uint256 indexed roundId);
    event Purchase(
        address indexed buyer,
        uint256 indexed roundId,
        uint256 amountPaid,
        uint256 tokensReceived
    );
    event Refund(
        address indexed buyer,
        uint256 indexed roundId,
        uint256 amountRefunded,
        uint256 tokensReturned
    );
    event RefundAvailable(
        address indexed buyer,
        uint256 indexed roundId,
        uint256 amountRefundable,
        uint256 tokensRefundable
    );
    event WhitelistUpdated(uint256 indexed roundId, address indexed user, bool allowed);
    event FundsWithdrawn(address indexed to, uint256 amount);
    event UnsoldTokensWithdrawn(address indexed to, uint256 amount);

    //Constructor 

    constructor(
        address _token,
        address _paymentToken,
        address _owner
    ) Ownable(_owner) {
        require(_token != address(0), "Presale: token is zero address");
        require(_owner != address(0), "Presale: owner is zero address");

        token = IERC20(_token);
        saleTokenDecimals = IERC20Metadata(_token).decimals();
        saleTokenUnit = 10 ** saleTokenDecimals;
        paymentToken = _paymentToken;
    }

    // Round Management

    function createRound(
        RoundType _roundType,
        uint256 _startTime,
        uint256 _endTime,
        uint256 _price,
        uint256 _totalTokens,
        uint256 _minPurchase,
        uint256 _maxPurchase,
        bool _whitelistRequired
    ) external onlyOwner {
        require(_startTime > block.timestamp, "Presale: start time in past");
        require(_endTime > _startTime, "Presale: invalid time range");
        require(_price > 0, "Presale: price is zero");
        require(_totalTokens > 0, "Presale: total tokens is zero");
        require(_minPurchase > 0, "Presale: min purchase is zero");
        require(_maxPurchase >= _minPurchase, "Presale: max purchase less than min");

        // FIX [BUG-10]: maxPurchase (payment units) → token units must not exceed totalTokens
        uint256 maxTokensFromMaxPurchase = (_maxPurchase * saleTokenUnit) / _price;
        require(
            maxTokensFromMaxPurchase <= _totalTokens,
            "Presale: max purchase exceeds round supply"
        );

        uint256 roundId = roundsCount;
        rounds[roundId] = Round({
            roundType: _roundType,
            startTime: _startTime,
            endTime: _endTime,
            price: _price,
            totalTokens: _totalTokens,
            soldTokens: 0,
            minPurchase: _minPurchase,
            maxPurchase: _maxPurchase,
            raisedAmount: 0,
            whitelistRequired: _whitelistRequired,
            active: false
        });

        roundsCount++;
        emit RoundCreated(roundId, _roundType, _startTime, _endTime, _price, _totalTokens);
    }


    function startRound(uint256 _roundId) external onlyOwner {
        require(_roundId < roundsCount, "Presale: round does not exist");
        Round storage round = rounds[_roundId];
        require(!round.active, "Presale: round already active");
        require(block.timestamp >= round.startTime, "Presale: round not started yet");
        require(block.timestamp < round.endTime, "Presale: round already ended");

        // FIX [BUG-2]: Only one active round allowed at a time
        require(activeRoundsCount == 0, "Presale: another round is already active");

        require(
            token.balanceOf(address(this)) >= totalReserved + round.totalTokens,
            "Presale: insufficient token balance"
        );

        totalReserved += round.totalTokens;
        activeRoundsCount++;
        round.active = true;
        emit RoundStarted(_roundId);
    }

    function endRound(uint256 _roundId) external {
        require(_roundId < roundsCount, "Presale: round does not exist");
        Round storage round = rounds[_roundId];
        require(round.active, "Presale: round not active");

        // FIX [BUG-6]: Owner can end any time; anyone can end after expiry
        if (msg.sender != owner()) {
            require(
                block.timestamp >= round.endTime,
                "Presale: only owner can end round before expiry"
            );
        }

        if (round.totalTokens > round.soldTokens) {
            totalReserved -= (round.totalTokens - round.soldTokens);
        }

        activeRoundsCount--;
        round.active = false;
        emit RoundEnded(_roundId);
    }

    // Purchase

   
    function buyTokens(uint256 _roundId, uint256 _amount) external payable nonReentrant {
        require(_roundId < roundsCount, "Presale: round does not exist");
        Round storage round = rounds[_roundId];
        require(round.active, "Presale: round not active");
        require(block.timestamp >= round.startTime, "Presale: round not started");
        require(block.timestamp < round.endTime, "Presale: round ended");
        require(_amount >= round.minPurchase, "Presale: amount below minimum");

  

        if (round.whitelistRequired) {
            require(whitelist[_roundId][msg.sender], "Presale: not whitelisted");
        }

        uint256 userTotalSpent = userSpent[msg.sender][_roundId];
        require(
            userTotalSpent + _amount <= round.maxPurchase,
            "Presale: exceeds max purchase limit"
        );

      
        uint256 tokensToReceive = (_amount * saleTokenUnit) / round.price;
        require(tokensToReceive > 0, "Presale: zero tokens to receive");
        require(
            round.soldTokens + tokensToReceive <= round.totalTokens,
            "Presale: insufficient tokens available"
        );

        uint256 exactPayment = (tokensToReceive * round.price) / saleTokenUnit;
        uint256 dust = _amount - exactPayment;

        if (paymentToken == address(0)) {
            require(msg.value == _amount, "Presale: incorrect ETH amount");
           
            if (dust > 0) {
                (bool refundOk, ) = payable(msg.sender).call{value: dust}("");
                require(refundOk, "Presale: ETH dust refund failed");
            }
        } else {
            require(msg.value == 0, "Presale: ETH not accepted");
           
            IERC20(paymentToken).safeTransferFrom(msg.sender, address(this), exactPayment);
        }

        // Effects
        round.soldTokens += tokensToReceive;
      
        round.raisedAmount += exactPayment;                       
        userPurchases[msg.sender][_roundId] += tokensToReceive;
        userSpent[msg.sender][_roundId] += exactPayment;           

        // Interaction
        token.safeTransfer(msg.sender, tokensToReceive);

        emit Purchase(msg.sender, _roundId, exactPayment, tokensToReceive);
    }

    // Refunds 


    function refund(uint256 _roundId, address _buyer) external onlyOwner nonReentrant {
        require(_roundId < roundsCount, "Presale: round does not exist");

        Round storage round = rounds[_roundId];

        
        require(round.active, "Presale: round not active");
        require(block.timestamp < round.endTime, "Presale: round ended");
        require(_buyer != address(0), "Presale: buyer is zero address");

        uint256 tokensToReturn = userPurchases[_buyer][_roundId];
        uint256 amountToRefund = userSpent[_buyer][_roundId];

        require(tokensToReturn > 0, "Presale: no purchase to refund");
        require(amountToRefund > 0, "Presale: no amount to refund");
        require(round.soldTokens >= tokensToReturn, "Presale: sold tokens underflow");
        require(round.raisedAmount >= amountToRefund, "Presale: raised amount underflow");

        userPurchases[_buyer][_roundId] = 0;
        userSpent[_buyer][_roundId] = 0;

       
        round.soldTokens   -= tokensToReturn;
        round.raisedAmount -= amountToRefund;
        totalReserved      += tokensToReturn;

        refundableTokens[_buyer][_roundId] += tokensToReturn;
        refundableAmount[_buyer][_roundId] += amountToRefund;

        emit RefundAvailable(_buyer, _roundId, amountToRefund, tokensToReturn);
    }

    function claimRefund(uint256 _roundId) external nonReentrant {
        require(_roundId < roundsCount, "Presale: round does not exist");

       
        require(refundableTokens[msg.sender][_roundId] > 0, "Presale: no refund available");

        uint256 tokensToReturn = refundableTokens[msg.sender][_roundId];
        uint256 amountToRefund = refundableAmount[msg.sender][_roundId];

       
        refundableTokens[msg.sender][_roundId] = 0;
        refundableAmount[msg.sender][_roundId] = 0;

     

        token.safeTransferFrom(msg.sender, address(this), tokensToReturn);

        if (paymentToken == address(0)) {
            (bool success, ) = payable(msg.sender).call{value: amountToRefund}("");
            require(success, "Presale: ETH refund failed");
        } else {
            IERC20(paymentToken).safeTransfer(msg.sender, amountToRefund);
        }

        emit Refund(msg.sender, _roundId, amountToRefund, tokensToReturn);
    }

    function getRefundableAmount(address _user, uint256 _roundId)
        external view returns (uint256 tokens, uint256 amount)
    {
        tokens = refundableTokens[_user][_roundId];
        amount = refundableAmount[_user][_roundId];
    }

    // Whitelist 

    function updateWhitelist(
        uint256 _roundId,
        address[] calldata _users,
        bool _allowed
    ) external onlyOwner {
        require(_roundId < roundsCount, "Presale: round does not exist");

        for (uint256 i = 0; i < _users.length; i++) {
            require(_users[i] != address(0), "Presale: zero address");
            whitelist[_roundId][_users[i]] = _allowed;
            emit WhitelistUpdated(_roundId, _users[i], _allowed);
        }
    }

    //Withdrawals 

 
    function withdrawFunds(address _to, uint256 _amount) external onlyOwner {
        // FIX: O(1) check replaces deleted _isAnyRoundActive() loop
        require(activeRoundsCount == 0, "Presale: a round is still active");
        require(_to != address(0), "Presale: to is zero address");
        require(_amount > 0, "Presale: amount is zero");

        if (paymentToken == address(0)) {
            require(address(this).balance >= _amount, "Presale: insufficient ETH balance");
            (bool success, ) = payable(_to).call{value: _amount}("");
            require(success, "Presale: ETH transfer failed");
        } else {
            require(
                IERC20(paymentToken).balanceOf(address(this)) >= _amount,
                "Presale: insufficient token balance"
            );
            IERC20(paymentToken).safeTransfer(_to, _amount);
        }

        emit FundsWithdrawn(_to, _amount);
    }

 
    function withdrawUnsoldTokens(address _to, uint256 _amount) external onlyOwner {
        require(activeRoundsCount == 0, "Presale: a round is still active");
        require(_to != address(0), "Presale: zero address");
        require(_amount > 0, "Presale: amount is zero");

        uint256 available = token.balanceOf(address(this)) - totalReserved;
        require(_amount <= available, "Presale: amount exceeds available tokens");

        token.safeTransfer(_to, _amount);
        emit UnsoldTokensWithdrawn(_to, _amount);
    }


    function rescueStuckETH(address _to) external onlyOwner {
        require(paymentToken != address(0), "Presale: use withdrawFunds in ETH mode");
        require(_to != address(0), "Presale: zero address");
        uint256 balance = address(this).balance;
        require(balance > 0, "Presale: no ETH to rescue");
        (bool success, ) = payable(_to).call{value: balance}("");
        require(success, "Presale: ETH rescue failed");
    }

    // View Functions 

    function getRoundInfo(uint256 _roundId) external view returns (
        RoundType roundType,
        uint256 startTime,
        uint256 endTime,
        uint256 price,
        uint256 totalTokens,
        uint256 soldTokens,
        uint256 availableTokens,
        uint256 minPurchase,
        uint256 maxPurchase,
        uint256 raisedAmount,
        bool whitelistRequired,
        bool active
    ) {
        require(_roundId < roundsCount, "Presale: round does not exist");
        Round memory round = rounds[_roundId];

        return (
            round.roundType,
            round.startTime,
            round.endTime,
            round.price,
            round.totalTokens,
            round.soldTokens,
            round.totalTokens - round.soldTokens,
            round.minPurchase,
            round.maxPurchase,
            round.raisedAmount,
            round.whitelistRequired,
            round.active
        );
    }

    function getUserPurchaseInfo(address _user, uint256 _roundId) external view returns (
        uint256 tokensPurchased,
        uint256 amountSpent,
        uint256 remainingLimit
    ) {
        require(_roundId < roundsCount, "Presale: round does not exist");
        Round memory round = rounds[_roundId];

        tokensPurchased = userPurchases[_user][_roundId];
        amountSpent     = userSpent[_user][_roundId];
        remainingLimit  = round.maxPurchase > amountSpent
            ? round.maxPurchase - amountSpent
            : 0;
    }

    function getContractBalance() external view returns (uint256) {
        if (paymentToken == address(0)) {
            return address(this).balance;
        } else {
            return IERC20(paymentToken).balanceOf(address(this));
        }
    }

    //Receive 

 
    receive() external payable {
        require(paymentToken == address(0), "Presale: ETH not accepted in ERC20 mode");
    }

}