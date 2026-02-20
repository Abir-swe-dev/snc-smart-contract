// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract UtilityToken is ERC20, Ownable {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18;

    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);

    constructor(
        uint256 initialSupply,
        address owner
    ) ERC20("Utility Token", "UTIL") Ownable(owner) {
        require(initialSupply <= MAX_SUPPLY, "UtilityToken: initial supply exceeds max supply");
        if (initialSupply > 0) {
            _mint(owner, initialSupply);
        }
    }

    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "UtilityToken: mint to zero address");
        require(totalSupply() + amount <= MAX_SUPPLY, "UtilityToken: exceeds max supply");
        _mint(to, amount);
        emit Mint(to, amount);
    }

    function burn(uint256 amount) external {
        _burn(msg.sender, amount);
        emit Burn(msg.sender, amount);
    }

    function burnFrom(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
        emit Burn(from, amount);
    }

    function maxSupply() external pure returns (uint256) {
        return MAX_SUPPLY;
    }
}

