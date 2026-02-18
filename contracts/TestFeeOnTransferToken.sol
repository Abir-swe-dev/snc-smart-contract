// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract TestFeeOnTransferToken is ERC20 {
    uint256 public transferFee;
    address public feeRecipient;
    mapping(address => bool) public feeExempt;

    constructor(
        uint256 _initialSupply,
        uint256 _transferFee,
        address _feeRecipient
    ) ERC20("Test Fee Token", "TFEE") {
        _mint(msg.sender, _initialSupply);
        transferFee = _transferFee;
        feeRecipient = _feeRecipient;
    }

    function setFeeExempt(address _address, bool _exempt) external {
        feeExempt[_address] = _exempt;
    }

    function transfer(address to, uint256 amount) public override returns (bool) {
        address owner = _msgSender();
        if (!feeExempt[owner] && !feeExempt[to] && transferFee > 0 && feeRecipient != address(0)) {
            uint256 fee = (amount * transferFee) / 10000;
            uint256 actualAmount = amount - fee;
            _transfer(owner, to, actualAmount);
            if (fee > 0) {
                _transfer(owner, feeRecipient, fee);
            }
            return true;
        } else {
            return super.transfer(to, amount);
        }
    }

    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        address spender = _msgSender();
        _spendAllowance(from, spender, amount);
        
        if (!feeExempt[from] && !feeExempt[to] && transferFee > 0 && feeRecipient != address(0)) {
            uint256 fee = (amount * transferFee) / 10000;
            uint256 actualAmount = amount - fee;
            _transfer(from, to, actualAmount);
            if (fee > 0) {
                _transfer(from, feeRecipient, fee);
            }
            return true;
        } else {
            _transfer(from, to, amount);
            return true;
        }
    }
}

