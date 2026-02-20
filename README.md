# Utility Token ERC-20

ERC-20 utility token with mint, burn, and upgradeable functionality.

## Technical Specifications

- **Network**: Ethereum
- **Total Supply**: 1 billion tokens (1,000,000,000)
- **Standard**: ERC-20
- **Functions**: Mint, Burn
- **Upgradeable**: Yes (via UUPS pattern)

## Security Features

The contracts have been audited and include the following security features:

### Fee-on-Transfer Token Support
- **Staking**: Supports tokens with transfer fees by tracking actual received amounts
- **Vesting**: Handles fee-on-transfer tokens correctly in all operations
- **Fee Exemptions**: Whitelist mechanism for exempting contracts from transfer fees

### Reward System
- **Reward per Token Pattern**: Prevents retrospective reward manipulation when reward rates change
- **Accurate Calculations**: Uses proven reward calculation pattern similar to Synthetix/MasterChef

### Refund Mechanism
- **Pull Pattern**: Secure refund mechanism where users claim refunds themselves
- **Statistics Integrity**: Round statistics correctly updated during refunds

### Upgrade Safety
- **Storage Gap**: Reserved storage slots for future upgrades
- **Initialization Protection**: Explicit flags to prevent re-initialization

## Project Structure

```
utility-token-erc20/
├── contracts/                    # Smart contracts
│   ├── UtilityToken.sol              # Standard ERC-20 token
│   ├── UtilityTokenUpgradeable.sol   # Upgradeable version (UUPS)
│   ├── Vesting.sol                   # Vesting and lockup contract
│   ├── Staking.sol                   # Staking contract with rewards
│   └── Presale.sol                   # Presale contract (Private Round, Presale, IDO)
├── scripts/                      # Deployment and management scripts
│   ├── deploy.js                     # Main token deployment
│   ├── deployVesting.js              # Vesting contract deployment
│   ├── deployStaking.js              # Staking contract deployment
│   ├── deployPresale.js              # Presale contract deployment
│   ├── deployAll.js                  # Full deployment of all contracts
│   ├── setupContracts.js              # Setup contract interactions
│   ├── createVestingSchedule.js      # Create vesting schedule
│   ├── verify.js                      # Contract verification
│   ├── upgrade.js                    # Contract upgrade
│   └── interact.js                   # Contract interaction
├── test/                         # Tests
│   ├── UtilityToken.test.js          # Main token tests
│   ├── Vesting.test.js               # Vesting tests (38 tests, including fee-on-transfer)
│   ├── Staking.test.js               # Staking tests (includes fee-on-transfer and reward pattern tests)
│   ├── Presale.test.js               # Presale tests (includes refund pull pattern tests)
│   ├── Upgrade.test.js               # Upgrade and fee exempt tests
│   └── Integration.test.js           # Integration tests (16 tests)
├── .env.example                 # Environment variables example
├── hardhat.config.js            # Hardhat configuration
└── package.json                 # Project dependencies
```


## Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
# Copy example file
cp .env.example .env

# Edit .env and fill required variables
```

**Required variables for deployment:**
- `PRIVATE_KEY` - your private key for deployment (without 0x prefix)
- `SEPOLIA_RPC_URL` or `MAINNET_RPC_URL` - RPC URL from provider (Infura, Alchemy, etc.)
- `ETHERSCAN_API_KEY` - API key for contract verification on Etherscan

**Optional variables:**
- `INITIAL_SUPPLY` - initial token supply (default: 1000000000)
- `REWARD_RATE` - staking reward rate (default: 1000 = 10%)
- `LOCK_PERIOD` - staking lock period in seconds (default: 2592000 = 30 days)
- `EARLY_WITHDRAW_PENALTY` - early withdrawal penalty (default: 500 = 5%)
- And others (see `.env.example` for full list with descriptions)


## Compilation

```bash
npm run compile
```

## Testing


**Run all tests:**
```bash
npm test
```

**Current test status:** 189 tests passing

**Run tests with coverage:**
```bash
npm run test:coverage
```

**Run individual test files:**
```bash
# Main token tests
npm test -- test/UtilityToken.test.js

# Vesting tests
npm test -- test/Vesting.test.js

# Staking tests
npm test -- test/Staking.test.js

# Presale tests
npm test -- test/Presale.test.js

# Integration tests
npm test -- test/Integration.test.js
```

## Deployment

### Quick Start - Full Deployment

**Recommended way** - deploy all contracts with one command:

```bash
# Deploy all contracts to Sepolia testnet
INITIAL_SUPPLY=1000000000 npm run deploy:all:sepolia

# After deployment setup contract interactions
# (replace addresses with real ones from previous command output)
TOKEN_ADDRESS=0x... VESTING_ADDRESS=0x... STAKING_ADDRESS=0x... PRESALE_ADDRESS=0x... \
  VESTING_AMOUNT=1000000 STAKING_AMOUNT=100000 PRESALE_AMOUNT=500000 REWARDS_AMOUNT=100000 \
  npm run setup:contracts:sepolia
```

### Individual Contract Deployment

#### Local Network

1. Start local Hardhat node:
```bash
npm run node
```

2. In another terminal run deployment:
```bash
# Main token
npm run deploy:local

# Or individual contracts
TOKEN_ADDRESS=0x... npm run deploy:vesting:local
TOKEN_ADDRESS=0x... npm run deploy:staking:local
TOKEN_ADDRESS=0x... npm run deploy:presale:local
```

#### Sepolia Testnet

```bash
# Main token
npm run deploy:sepolia

# With settings
INITIAL_SUPPLY=1000000000 USE_UPGRADEABLE=false npm run deploy:sepolia

# Individual contracts
TOKEN_ADDRESS=0x... npm run deploy:vesting:sepolia
TOKEN_ADDRESS=0x... REWARD_RATE=1000 LOCK_PERIOD=2592000 EARLY_WITHDRAW_PENALTY=500 npm run deploy:staking:sepolia
TOKEN_ADDRESS=0x... PAYMENT_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000 npm run deploy:presale:sepolia
```

#### Mainnet

```bash
npm run deploy:mainnet
```

### Upgradeable Version Deployment

Set environment variable before deployment:
```bash
USE_UPGRADEABLE=true INITIAL_SUPPLY=1000000000 npm run deploy:sepolia
```

## Contract Verification

After deployment contracts can be verified on Etherscan:

```bash
# Verify main token
CONTRACT_ADDRESS=0x... CONSTRUCTOR_ARGS='["1000000000","0x..."]' npm run verify

# Verify via Hardhat directly
npx hardhat verify --network sepolia 0x... "1000000000" "0x..."

# Verify vesting contract
npx hardhat verify --network sepolia 0x... "0x..." "0x..."

# Verify staking contract
npx hardhat verify --network sepolia 0x... "0x..." "0x..." "1000" "2592000" "500"

# Verify presale contract
npx hardhat verify --network sepolia 0x... "0x..." "0x0000000000000000000000000000000000000000" "0x..."
```

**Note:** Replace `0x...` with real contract addresses and constructor arguments.

## Main Contract Functions

### UtilityToken - Main Functions

#### Mint (additional issuance)
Only owner can mint new tokens:
```solidity
function mint(address to, uint256 amount) external onlyOwner
```

#### Burn (burning)
Any holder can burn their tokens:
```solidity
function burn(uint256 amount) external
```

Owner can burn tokens from any address:
```solidity
function burnFrom(address from, uint256 amount) external onlyOwner
```

#### Transfer
Standard ERC-20 function:
```solidity
function transfer(address to, uint256 amount) external returns (bool)
```

### Vesting - Vesting Functions

#### Create vesting schedule
```solidity
function createVestingSchedule(
    address _beneficiary,
    uint256 _totalAmount,
    uint256 _startTime,
    uint256 _duration,
    uint256 _cliff,
    bool _revocable
) external onlyOwner
```

#### Release tokens
```solidity
function release(address _beneficiary, uint256 _scheduleId) external
function releaseAll(address _beneficiary) external
```

#### Revoke vesting (only for revocable)
```solidity
function revoke(address _beneficiary, uint256 _scheduleId) external onlyOwner
```

## Contract Upgrade

For upgradeable contract version:

1. Create new contract version (e.g., `UtilityTokenUpgradeableV2.sol`)
2. Use upgrade script:
```javascript
const { upgrades } = require("hardhat");

const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
const upgraded = await upgrades.upgradeProxy(proxyAddress, UtilityTokenUpgradeableV2);
```

## Additional Contracts

### Vesting - Vesting and Lockup Contract

Contract supports:
- Linear vesting
- Vesting with cliff period
- Vesting revocation (revocable plans)
- Multiple vesting schedules for one beneficiary

**Deployment:**
```bash
TOKEN_ADDRESS=0x... npm run deploy:vesting:sepolia
```

**Create vesting schedule:**
```bash
VESTING_ADDRESS=0x... TOKEN_ADDRESS=0x... BENEFICIARY=0x... AMOUNT=1000000 START_TIME=1735689600 DURATION=31536000 CLIFF=7776000 REVOCABLE=true npx hardhat run scripts/createVestingSchedule.js --network sepolia
```

### Staking - Staking Contract

Contract supports:
- Token staking with reward distribution
- Lock periods (configurable)
- Early withdrawal penalty (configurable)
- Annual percentage rewards
- Automatic reward calculation
- Fee-on-transfer token support
- Reward per Token pattern (prevents retrospective manipulation)

**Deployment:**
```bash
TOKEN_ADDRESS=0x... REWARD_RATE=1000 LOCK_PERIOD=2592000 EARLY_WITHDRAW_PENALTY=500 npm run deploy:staking:sepolia
```

**Usage:**
```javascript
// Approve contract
await token.approve(stakingAddress, amount);

// Stake tokens
await staking.stake(amount);

// Claim rewards
await staking.claimRewards();

// Unstake tokens
await staking.unstake(amount);
```

### Presale - Presale Contract

Contract supports:
- Private Round, Presale, IDO
- Whitelist for participants
- Purchase amount limits (min/max)
- Pull-pattern refunds (secure claim mechanism)
- Support for ETH and ERC20 tokens as payment
- Multiple round management
- Correct statistics tracking during refunds

**Deployment:**
```bash
TOKEN_ADDRESS=0x... PAYMENT_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000 npm run deploy:presale:sepolia
```

**Create round:**
```javascript
// 0 = PrivateRound, 1 = Presale, 2 = IDO
await presale.createRound(
  0, // roundType
  startTime, // Unix timestamp
  endTime, // Unix timestamp
  price, // price in paymentToken per 1 token
  totalTokens, // number of tokens for sale
  minPurchase, // minimum purchase
  maxPurchase, // maximum purchase
  whitelistRequired // whether whitelist is required
);

// Activate round
await presale.startRound(roundId);
```

**Buy tokens:**
```javascript
// For ETH
await presale.buyTokens(roundId, amount, { value: amount });

// For ERC20 token
await paymentToken.approve(presaleAddress, amount);
await presale.buyTokens(roundId, amount);
```

## Full Deployment and Setup

### Deploy All Contracts

Script `deployAll.js` deploys all contracts sequentially:
- UtilityToken (main token)
- Vesting (vesting contract)
- Staking (staking contract)
- Presale (presale contract)

```bash
# Deploy with default settings
INITIAL_SUPPLY=1000000000 npm run deploy:all:sepolia

# Deploy with custom staking parameters
INITIAL_SUPPLY=1000000000 REWARD_RATE=1500 LOCK_PERIOD=7776000 EARLY_WITHDRAW_PENALTY=1000 \
  npm run deploy:all:sepolia
```

### Setup Contract Interactions

Script `setupContracts.js` sets up interactions between contracts:
- Transfer tokens to contracts (Vesting, Staking, Presale)
- Approve contracts to work with tokens
- Deposit rewards to staking

```bash
# After deploying all contracts (replace addresses with real ones)
TOKEN_ADDRESS=0x... \
VESTING_ADDRESS=0x... \
STAKING_ADDRESS=0x... \
PRESALE_ADDRESS=0x... \
VESTING_AMOUNT=1000000 \
STAKING_AMOUNT=100000 \
PRESALE_AMOUNT=500000 \
REWARDS_AMOUNT=100000 \
npm run setup:contracts:sepolia
```

## Recent Security Updates

All critical and high-severity issues identified in the security audit have been addressed:

1. **Fee-on-Transfer Support**: All contracts now correctly handle tokens with transfer fees
2. **Reward System**: Implemented Reward per Token pattern to prevent manipulation
3. **Refund Mechanism**: Changed to secure pull-pattern implementation
4. **Statistics Integrity**: Fixed round statistics updates during refunds
5. **Upgrade Safety**: Added storage gaps and initialization protection

For detailed information about the security fixes, see `FIX_PLAN.md` and `audit_report.md`.

## License

MIT

