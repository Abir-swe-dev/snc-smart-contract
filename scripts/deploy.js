const { ethers, upgrades } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts", deployer.address);
  console.log("Balance", (await ethers.provider.getBalance(deployer.address)).toString());

  const useUpgradeable = process.env.USE_UPGRADEABLE === "true";
  const initialSupply = process.env.INITIAL_SUPPLY
    ? ethers.parseEther(process.env.INITIAL_SUPPLY)
    : ethers.parseEther("1000000");

  let token;

  if (useUpgradeable) {
    console.log("Deploying upgradeable token");
    const UtilityTokenUpgradeable = await ethers.getContractFactory("UtilityTokenUpgradeable");
    token = await upgrades.deployProxy(
      UtilityTokenUpgradeable,
      [initialSupply, deployer.address],
      { initializer: "initialize" }
    );
    await token.waitForDeployment();
    const proxyAddress = await token.getAddress();
    console.log("Proxy", proxyAddress);

    const implementationAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);
    console.log("Implementation", implementationAddress);
  } else {
    console.log("Deploying standard token");
    const UtilityToken = await ethers.getContractFactory("UtilityToken");
    token = await UtilityToken.deploy(initialSupply, deployer.address);
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log("Token", tokenAddress);
  }

  console.log("Name", await token.name());
  console.log("Symbol", await token.symbol());
  console.log("Total Supply", ethers.formatEther(await token.totalSupply()), "UTIL");
  console.log("Max Supply", ethers.formatEther(await token.maxSupply()), "UTIL");
  console.log("Owner", await token.owner());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

