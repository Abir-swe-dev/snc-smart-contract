// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

contract UtilityTokenUpgradeable is
    Initializable,
    ERC20Upgradeable,
    OwnableUpgradeable,
    UUPSUpgradeable
{
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18;

    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        uint256 initialSupply,
        address owner
    ) public initializer {
        __ERC20_init("Utility Token", "UTIL");
        __Ownable_init(owner);
        __UUPSUpgradeable_init();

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

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}

