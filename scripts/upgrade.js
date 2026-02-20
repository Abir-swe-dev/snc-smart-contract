const { ethers, upgrades } = require("hardhat");

async function main() {
  const proxyAddress = process.env.PROXY_ADDRESS;
  
  if (!proxyAddress) {
    console.error("Set PROXY_ADDRESS");
    process.exit(1);
  }

  console.log("Upgrading contract");
  console.log("Proxy", proxyAddress);

  const currentImplementation = await upgrades.erc1967.getImplementationAddress(proxyAddress);
  console.log("Current implementation", currentImplementation);

  const tokenBefore = await ethers.getContractAt("UtilityTokenUpgradeable", proxyAddress);
  console.log("Before upgrade");
  console.log("Name", await tokenBefore.name());
  console.log("Symbol", await tokenBefore.symbol());
  console.log("Total supply", ethers.formatEther(await tokenBefore.totalSupply()), "UTIL");
  console.log("Owner", await tokenBefore.owner());

  const contractName = process.env.CONTRACT_NAME || "UtilityTokenUpgradeableV2";
  
  let UtilityTokenUpgradeableV2;
  try {
    UtilityTokenUpgradeableV2 = await ethers.getContractFactory(contractName);
  } catch (error) {
    console.error("Contract not found", contractName);
    console.error("Compile first npm run compile");
    process.exit(1);
  }
  
  console.log("Upgrading");
  const upgraded = await upgrades.upgradeProxy(proxyAddress, UtilityTokenUpgradeableV2);
  await upgraded.waitForDeployment();
  
  const newImplementation = await upgrades.erc1967.getImplementationAddress(proxyAddress);
  console.log("New implementation", newImplementation);
  
  const token = await ethers.getContractAt(contractName, proxyAddress);
  console.log("After upgrade");
  console.log("Name", await token.name());
  console.log("Symbol", await token.symbol());
  console.log("Total supply", ethers.formatEther(await token.totalSupply()), "UTIL");
  console.log("Owner", await token.owner());
  console.log("Proxy", proxyAddress);

  const mintingFee = process.env.MINTING_FEE;
  const transferFee = process.env.TRANSFER_FEE;
  const feeRecipient = process.env.FEE_RECIPIENT;

  if (mintingFee || transferFee || feeRecipient) {
    if (!mintingFee || !transferFee || !feeRecipient) {
      console.error("Set MINTING_FEE TRANSFER_FEE FEE_RECIPIENT");
      process.exit(1);
    }

    try {
      const tx = await token.initializeV2(
        parseInt(mintingFee),
        parseInt(transferFee),
        feeRecipient
      );
      console.log("Initializing V2", tx.hash);
      await tx.wait();
      
      console.log("Minting fee", await token.mintingFee());
      console.log("Transfer fee", await token.transferFee());
      console.log("Fee recipient", await token.feeRecipient());
    } catch (error) {
      console.error("Error", error.message);
      if (error.message.includes("Already initialized")) {
        console.log("V2 already initialized");
      }
    }
  }

  console.log("Upgrade complete");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

