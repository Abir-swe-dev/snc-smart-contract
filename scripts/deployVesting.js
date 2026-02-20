const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying Vesting", deployer.address);
  console.log("Balance", (await ethers.provider.getBalance(deployer.address)).toString());

  const tokenAddress = process.env.TOKEN_ADDRESS;

  if (!tokenAddress) {
    console.error("Set TOKEN_ADDRESS");
    process.exit(1);
  }

  const token = await ethers.getContractAt("UtilityToken", tokenAddress);
  const tokenName = await token.name();
  const tokenSymbol = await token.symbol();
  console.log("Token", tokenName, tokenSymbol, tokenAddress);

  console.log("Deploying Vesting");
  const Vesting = await ethers.getContractFactory("Vesting");
  const vesting = await Vesting.deploy(tokenAddress, deployer.address);
  await vesting.waitForDeployment();

  const vestingAddress = await vesting.getAddress();
  console.log("Vesting", vestingAddress);
  console.log("Owner", await vesting.owner());
  console.log("Token", await vesting.token());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

