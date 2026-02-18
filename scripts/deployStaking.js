const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying Staking", deployer.address);
  console.log("Balance", (await ethers.provider.getBalance(deployer.address)).toString());

  const tokenAddress = process.env.TOKEN_ADDRESS;
  const rewardRate = process.env.REWARD_RATE || "1000";
  const lockPeriod = process.env.LOCK_PERIOD || "2592000";
  const earlyWithdrawPenalty = process.env.EARLY_WITHDRAW_PENALTY || "500";

  if (!tokenAddress) {
    console.error("Set TOKEN_ADDRESS");
    process.exit(1);
  }

  const token = await ethers.getContractAt("UtilityToken", tokenAddress);
  const tokenName = await token.name();
  const tokenSymbol = await token.symbol();
  console.log("Token", tokenName, tokenSymbol, tokenAddress);

  console.log("Deploying Staking");
  console.log("Reward Rate", rewardRate);
  console.log("Lock Period", lockPeriod);
  console.log("Early Withdraw Penalty", earlyWithdrawPenalty);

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
  console.log("Staking", stakingAddress);
  console.log("Owner", await staking.owner());
  console.log("Token", await staking.token());
  console.log("Reward Rate", await staking.rewardRate());
  console.log("Lock Period", await staking.lockPeriod());
  console.log("Early Withdraw Penalty", await staking.earlyWithdrawPenalty());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

