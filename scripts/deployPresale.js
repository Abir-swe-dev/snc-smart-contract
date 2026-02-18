const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying Presale", deployer.address);
  console.log("Balance", (await ethers.provider.getBalance(deployer.address)).toString());

  const tokenAddress = process.env.TOKEN_ADDRESS;
  const paymentTokenAddress = process.env.PAYMENT_TOKEN_ADDRESS || "0x0000000000000000000000000000000000000000";

  if (!tokenAddress) {
    console.error("Set TOKEN_ADDRESS");
    process.exit(1);
  }

  const token = await ethers.getContractAt("UtilityToken", tokenAddress);
  const tokenName = await token.name();
  const tokenSymbol = await token.symbol();
  console.log("Token", tokenName, tokenSymbol, tokenAddress);

  if (paymentTokenAddress === "0x0000000000000000000000000000000000000000") {
    console.log("Payment token ETH");
  } else {
    console.log("Payment token", paymentTokenAddress);
  }

  console.log("Deploying Presale");
  const Presale = await ethers.getContractFactory("Presale");
  const presale = await Presale.deploy(
    tokenAddress,
    paymentTokenAddress,
    deployer.address
  );
  await presale.waitForDeployment();

  const presaleAddress = await presale.getAddress();
  console.log("Presale", presaleAddress);
  console.log("Owner", await presale.owner());
  console.log("Token", await presale.token());
  console.log("Payment Token", await presale.paymentToken());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

