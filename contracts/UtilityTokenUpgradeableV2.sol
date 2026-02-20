// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";

contract UtilityTokenUpgradeableV2 is
    Initializable,
    ERC20Upgradeable,
    OwnableUpgradeable,
    UUPSUpgradeable,
    PausableUpgradeable
{
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18;

    uint256 public mintingFee;
    uint256 public transferFee;
    address public feeRecipient;
    /// @notice Mapping to track addresses exempt from transfer fees
    mapping(address => bool) public feeExempt;
    bool private v2Initialized;

    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);
    event FeesUpdated(uint256 mintingFee, uint256 transferFee);
    event FeeRecipientUpdated(address indexed newRecipient);
    event FeeCollected(address indexed recipient, uint256 amount, string feeType);
    event FeeExemptUpdated(address indexed account, bool exempt);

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
        __Pausable_init();

        require(initialSupply <= MAX_SUPPLY, "UtilityToken: initial supply exceeds max supply");
        if (initialSupply > 0) {
            _mint(owner, initialSupply);
        }

        mintingFee = 0;
        transferFee = 0;
        feeRecipient = owner;
    }

    function initializeV2(
        uint256 _mintingFee,
        uint256 _transferFee,
        address _feeRecipient
    ) external onlyOwner {
        require(!v2Initialized, "V2 already initialized");
        require(_mintingFee <= 1000, "Minting fee too high");
        require(_transferFee <= 500, "Transfer fee too high");
        require(_feeRecipient != address(0), "Fee recipient is zero address");

        mintingFee = _mintingFee;
        transferFee = _transferFee;
        feeRecipient = _feeRecipient;
        v2Initialized = true;

        emit FeesUpdated(_mintingFee, _transferFee);
        emit FeeRecipientUpdated(_feeRecipient);
    }

    function mint(address to, uint256 amount) external onlyOwner whenNotPaused {
        require(to != address(0), "UtilityToken: mint to zero address");
        require(totalSupply() + amount <= MAX_SUPPLY, "UtilityToken: exceeds max supply");

        if (mintingFee > 0 && feeRecipient != address(0)) {
            uint256 fee = (amount * mintingFee) / 10000;
            uint256 actualAmount = amount - fee;

            _mint(to, actualAmount);
            if (fee > 0) {
                _mint(feeRecipient, fee);
                emit FeeCollected(feeRecipient, fee, "minting");
            }
            emit Mint(to, actualAmount);
        } else {
            _mint(to, amount);
            emit Mint(to, amount);
        }
    }

    function transfer(address to, uint256 amount)
        public
        virtual
        override
        whenNotPaused
        returns (bool)
    {
        address sender = _msgSender();

        if (transferFee > 0 && feeRecipient != address(0) && sender != feeRecipient && !feeExempt[sender] && !feeExempt[to]) {
            uint256 fee = (amount * transferFee) / 10000;
            uint256 actualAmount = amount - fee;

            _transfer(sender, to, actualAmount);
            if (fee > 0) {
                _transfer(sender, feeRecipient, fee);
                emit FeeCollected(feeRecipient, fee, "transfer");
            }
            return true;
        } else {
            return super.transfer(to, amount);
        }
    }

    function transferFrom(address from, address to, uint256 amount)
        public
        virtual
        override
        whenNotPaused
        returns (bool)
    {
        address spender = _msgSender();

        if (transferFee > 0 && feeRecipient != address(0) && from != feeRecipient && !feeExempt[from] && !feeExempt[to]) {
            uint256 fee = (amount * transferFee) / 10000;
            uint256 actualAmount = amount - fee;

            _spendAllowance(from, spender, amount);
            _transfer(from, to, actualAmount);
            if (fee > 0) {
                _transfer(from, feeRecipient, fee);
                emit FeeCollected(feeRecipient, fee, "transfer");
            }
            return true;
        } else {
            return super.transferFrom(from, to, amount);
        }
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

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function setFees(uint256 _mintingFee, uint256 _transferFee) external onlyOwner {
        require(_mintingFee <= 1000, "Minting fee too high");
        require(_transferFee <= 500, "Transfer fee too high");
        mintingFee = _mintingFee;
        transferFee = _transferFee;
        emit FeesUpdated(_mintingFee, _transferFee);
    }

    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "Fee recipient is zero address");
        feeRecipient = _feeRecipient;
        emit FeeRecipientUpdated(_feeRecipient);
    }

    /// @notice Set fee exemption status for an address
    /// @param _address Address to set exemption for
    /// @param _exempt True to exempt from fees, false to apply fees
    function setFeeExempt(address _address, bool _exempt) external onlyOwner {
        feeExempt[_address] = _exempt;
        emit FeeExemptUpdated(_address, _exempt);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    /**
     * @dev This empty reserved space is put in place to allow future versions to add new
     * variables without shifting down storage in the inheritance chain.
     * See https://docs.openzeppelin.com/contracts/4.x/upgradeable#storage_gaps
     */
    uint256[50] private __gap;
}

