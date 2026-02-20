const { ethers } = require("hardhat");

async function main() {
  const [deployer, user1, user2] = await ethers.getSigners();
  

  const tokenAddress = process.env.TOKEN_ADDRESS;
  
  if (!tokenAddress) {
    console.error("Set TOKEN_ADDRESS");
    process.exit(1);
  }

  const UtilityToken = await ethers.getContractFactory("UtilityToken");
  const token = UtilityToken.attach(tokenAddress);

  console.log("Token", tokenAddress);
  console.log("Deployer", deployer.address);
  console.log("Balance", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");

  const deployerBalance = await token.balanceOf(deployer.address);
  console.log("Deployer balance", ethers.formatEther(deployerBalance), "UTIL");

  const transferAmount = ethers.parseEther("100");
  console.log("Transferring", ethers.formatEther(transferAmount), "to", user1.address);
  const tx1 = await token.transfer(user1.address, transferAmount);
  await tx1.wait();

  if (await token.owner() === deployer.address) {
    const mintAmount = ethers.parseEther("1000");
    console.log("Minting", ethers.formatEther(mintAmount), "to", user2.address);
    const tx2 = await token.mint(user2.address, mintAmount);
    await tx2.wait();
  }

  const burnAmount = ethers.parseEther("50");
  console.log("Burning", ethers.formatEther(burnAmount), "from", user1.address);
  const tx3 = await token.connect(user1).burn(burnAmount);
  await tx3.wait();

  console.log("Final balances");
  console.log("Deployer", ethers.formatEther(await token.balanceOf(deployer.address)), "UTIL");
  console.log("User1", ethers.formatEther(await token.balanceOf(user1.address)), "UTIL");
  console.log("User2", ethers.formatEther(await token.balanceOf(user2.address)), "UTIL");
  console.log("Total Supply", ethers.formatEther(await token.totalSupply()), "UTIL");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

