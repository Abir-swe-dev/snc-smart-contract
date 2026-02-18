const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("Full Deployment");
  console.log("Deployer", deployer.address);
  console.log("Balance", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");
  console.log("Network", network.name);

  const initialSupply = process.env.INITIAL_SUPPLY
    ? ethers.parseEther(process.env.INITIAL_SUPPLY)
    : ethers.parseEther("1000000000");

  const rewardRate = process.env.REWARD_RATE || "1000";
  const lockPeriod = process.env.LOCK_PERIOD || "2592000";
  const earlyWithdrawPenalty = process.env.EARLY_WITHDRAW_PENALTY || "500";

  const deploymentResults = {};

  console.log("Deploying UtilityToken");
  const UtilityToken = await ethers.getContractFactory("UtilityToken");
  const token = await UtilityToken.deploy(initialSupply, deployer.address);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  deploymentResults.token = tokenAddress;
  console.log("Token", tokenAddress);
  console.log("Total Supply", ethers.formatEther(await token.totalSupply()));
  console.log("Owner", await token.owner());

  console.log("Deploying Vesting");
  const Vesting = await ethers.getContractFactory("Vesting");
  const vesting = await Vesting.deploy(tokenAddress, deployer.address);
  await vesting.waitForDeployment();
  const vestingAddress = await vesting.getAddress();
  deploymentResults.vesting = vestingAddress;
  console.log("Vesting", vestingAddress);
  console.log("Owner", await vesting.owner());
  console.log("Token", await vesting.token());

  console.log("Deploying Staking");
  const Staking = await ethers.getContractFactory("Staking");
  const staking = await Staking.deploy(
    tokenAddress,
    deployer.address,
    rewardRate,
    lockPeriod,
    earlyWithdrawPenalty
  );
  await staking.waitForDeployment();
  const stakingAddress = await staking.getAddress();
  deploymentResults.staking = stakingAddress;
  console.log("Staking", stakingAddress);
  console.log("Owner", await staking.owner());
  console.log("Token", await staking.token());
  console.log("Reward Rate", await staking.rewardRate());
  console.log("Lock Period", await staking.lockPeriod());
  console.log("Early Withdraw Penalty", await staking.earlyWithdrawPenalty());

  console.log("Deploying Presale");
  const Presale = await ethers.getContractFactory("Presale");
  const presale = await Presale.deploy(
    tokenAddress,
    ethers.ZeroAddress,
    deployer.address
  );
  await presale.waitForDeployment();
  const presaleAddress = await presale.getAddress();
  deploymentResults.presale = presaleAddress;
  console.log("Presale", presaleAddress);
  console.log("Owner", await presale.owner());
  console.log("Token", await presale.token());

  console.log("Deployment Summary");
  console.log("Token", deploymentResults.token);
  console.log("Vesting", deploymentResults.vesting);
  console.log("Staking", deploymentResults.staking);
  console.log("Presale", deploymentResults.presale);
  console.log("Owner", deployer.address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

