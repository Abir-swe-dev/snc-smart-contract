const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Setting up contracts", deployer.address);

  const tokenAddress = process.env.TOKEN_ADDRESS;
  const vestingAddress = process.env.VESTING_ADDRESS;
  const stakingAddress = process.env.STAKING_ADDRESS;
  const presaleAddress = process.env.PRESALE_ADDRESS;

  const vestingAmount = process.env.VESTING_AMOUNT 
    ? ethers.parseEther(process.env.VESTING_AMOUNT)
    : ethers.parseEther("1000000");
  
  const stakingAmount = process.env.STAKING_AMOUNT
    ? ethers.parseEther(process.env.STAKING_AMOUNT)
    : ethers.parseEther("100000");

  const presaleAmount = process.env.PRESALE_AMOUNT
    ? ethers.parseEther(process.env.PRESALE_AMOUNT)
    : ethers.parseEther("500000");

  const rewardsAmount = process.env.REWARDS_AMOUNT
    ? ethers.parseEther(process.env.REWARDS_AMOUNT)
    : ethers.parseEther("100000");

  if (!tokenAddress || !vestingAddress || !stakingAddress || !presaleAddress) {
    console.error("Set TOKEN_ADDRESS VESTING_ADDRESS STAKING_ADDRESS PRESALE_ADDRESS");
    process.exit(1);
  }

  const token = await ethers.getContractAt("UtilityToken", tokenAddress);
  const vesting = await ethers.getContractAt("Vesting", vestingAddress);
  const staking = await ethers.getContractAt("Staking", stakingAddress);
  const presale = await ethers.getContractAt("Presale", presaleAddress);

  console.log("Token", tokenAddress);
  console.log("Vesting", vestingAddress);
  console.log("Staking", stakingAddress);
  console.log("Presale", presaleAddress);

  console.log("Transferring tokens");
  
  const ownerBalance = await token.balanceOf(deployer.address);
  const totalNeeded = vestingAmount + stakingAmount + presaleAmount + rewardsAmount;
  
  if (ownerBalance < totalNeeded) {
    console.error("Insufficient balance", ethers.formatEther(totalNeeded), "needed", ethers.formatEther(ownerBalance), "have");
    process.exit(1);
  }

  console.log("Approving contracts");
  await token.approve(vestingAddress, vestingAmount);
  await token.approve(stakingAddress, rewardsAmount);

  console.log("Depositing rewards", ethers.formatEther(rewardsAmount));
  await staking.depositRewards(rewardsAmount);

  console.log("Transferring to Vesting", ethers.formatEther(vestingAmount));
  await token.transfer(vestingAddress, vestingAmount);

  console.log("Transferring to Staking", ethers.formatEther(stakingAmount));
  await token.transfer(stakingAddress, stakingAmount);

  console.log("Transferring to Presale", ethers.formatEther(presaleAmount));
  await token.transfer(presaleAddress, presaleAmount);

  const vestingBalance = await token.balanceOf(vestingAddress);
  const stakingBalance = await token.balanceOf(stakingAddress);
  const presaleBalance = await token.balanceOf(presaleAddress);

  console.log("Vesting balance", ethers.formatEther(vestingBalance));
  console.log("Staking balance", ethers.formatEther(stakingBalance));
  console.log("Presale balance", ethers.formatEther(presaleBalance));
  console.log("Setup complete");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

