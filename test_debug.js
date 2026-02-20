const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Debug Rewards", function () {
  it("Should debug reward calculation", async function () {
    const [owner, staker] = await ethers.getSigners();
    const Token = await ethers.getContractFactory("UtilityToken");
    const token = await Token.deploy(ethers.parseEther("10000000"), owner.address);
    await token.waitForDeployment();
    
    const Staking = await ethers.getContractFactory("Staking");
    const staking = await Staking.deploy(await token.getAddress(), owner.address, 1000, 0, 0);
    await staking.waitForDeployment();
    
    await token.transfer(staker.address, ethers.parseEther("100000"));
    await token.connect(staker).approve(await staking.getAddress(), ethers.parseEther("100000"));
    
    const rewards = ethers.parseEther("1000000");
    await token.approve(await staking.getAddress(), rewards);
    await staking.depositRewards(rewards);
    
    await staking.connect(staker).stake(ethers.parseEther("100000"));
    
    const oneYear = 365 * 24 * 60 * 60;
    await ethers.provider.send("evm_increaseTime", [oneYear]);
    await ethers.provider.send("evm_mine", []);
    
    const totalStaked = await staking.totalStaked();
    const rewardRate = await staking.rewardRate();
    const lastUpdateTime = await staking.lastUpdateTime();
    const rewardPerTokenStored = await staking.rewardPerTokenStored();
    const blockTime = (await ethers.provider.getBlock("latest")).timestamp;
    const rewardPerToken = await staking.rewardPerToken();
    const userRewardPerTokenPaid = await staking.userRewardPerTokenPaid(staker.address);
    const stake = await staking.stakes(staker.address);
    const earned = await staking.earned(staker.address);
    const pendingRewards = await staking.getPendingRewards(staker.address);
    
    console.log("Total staked:", totalStaked.toString());
    console.log("Reward rate:", rewardRate.toString());
    console.log("Last update time:", lastUpdateTime.toString());
    console.log("Current block time:", blockTime);
    console.log("Time elapsed:", (blockTime - Number(lastUpdateTime)).toString());
    console.log("Reward per token stored:", rewardPerTokenStored.toString());
    console.log("Reward per token:", rewardPerToken.toString());
    console.log("User reward per token paid:", userRewardPerTokenPaid.toString());
    console.log("User stake amount:", stake.amount.toString());
    console.log("Earned:", earned.toString());
    console.log("Pending rewards:", pendingRewards.toString());
    
    expect(pendingRewards).to.be.gt(0);
  });
});
