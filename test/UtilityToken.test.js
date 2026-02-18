const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");


describe("UtilityToken", function () {
  let token;
  let owner;
  let addr1;
  let addr2;
  let addr3;
  const INITIAL_SUPPLY = ethers.parseEther("1000000");
  const MAX_SUPPLY = ethers.parseEther("1000000000");
  beforeEach(async function () {
    [owner, addr1, addr2, addr3] = await ethers.getSigners();
    const UtilityToken = await ethers.getContractFactory("UtilityToken");
    token = await UtilityToken.deploy(INITIAL_SUPPLY, owner.address);
    await token.waitForDeployment();
  });
  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await token.owner()).to.equal(owner.address);
    });
    it("Should assign the total supply of tokens to the owner", async function () {
      const ownerBalance = await token.balanceOf(owner.address);
      const totalSupply = await token.totalSupply();
      expect(totalSupply).to.equal(ownerBalance);
      expect(ownerBalance).to.equal(INITIAL_SUPPLY);
      expect(totalSupply).to.equal(INITIAL_SUPPLY);
    });
    it("Should have correct name and symbol", async function () {
      expect(await token.name()).to.equal("Utility Token");
      expect(await token.symbol()).to.equal("UTIL");
    });
    it("Should return correct max supply", async function () {
      expect(await token.maxSupply()).to.equal(MAX_SUPPLY);
    });
    it("Should deploy with zero initial supply if specified", async function () {
      const UtilityToken = await ethers.getContractFactory("UtilityToken");
      const tokenZero = await UtilityToken.deploy(0, owner.address);
      await tokenZero.waitForDeployment();
      expect(await tokenZero.totalSupply()).to.equal(0);
      expect(await tokenZero.balanceOf(owner.address)).to.equal(0);
    });
    it("Should not allow initial supply exceeding max supply", async function () {
      const UtilityToken = await ethers.getContractFactory("UtilityToken");
      const excessSupply = MAX_SUPPLY + ethers.parseEther("1");
      await expect(
        UtilityToken.deploy(excessSupply, owner.address)
      ).to.be.revertedWith("UtilityToken: initial supply exceeds max supply");
    });
  });
  describe("Mint", function () {
    it("Should allow owner to mint tokens", async function () {
      const mintAmount = ethers.parseEther("1000");
      const initialBalance = await token.balanceOf(addr1.address);
      const initialSupply = await token.totalSupply();
      const tx = await token.mint(addr1.address, mintAmount);
      const receipt = await tx.wait();
      const mintEvent = receipt.logs.find(
        log => token.interface.parseLog(log)?.name === "Mint"
      );
      expect(mintEvent).to.not.be.undefined;
      const parsedEvent = token.interface.parseLog(mintEvent);
      expect(parsedEvent.args.to).to.equal(addr1.address);
      expect(parsedEvent.args.amount).to.equal(mintAmount);
      expect(await token.balanceOf(addr1.address)).to.equal(initialBalance + mintAmount);
      expect(await token.totalSupply()).to.equal(initialSupply + mintAmount);
    });
    it("Should not allow non-owner to mint", async function () {
      const mintAmount = ethers.parseEther("1000");
      await expect(
        token.connect(addr1).mint(addr2.address, mintAmount)
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
      expect(await token.balanceOf(addr2.address)).to.equal(0);
    });
    it("Should not allow minting to zero address", async function () {
      const mintAmount = ethers.parseEther("1000");
      await expect(
        token.mint(ethers.ZeroAddress, mintAmount)
      ).to.be.revertedWith("UtilityToken: mint to zero address");
    });
    it("Should not allow minting beyond max supply", async function () {
      const currentSupply = await token.totalSupply();
      const excessAmount = MAX_SUPPLY - currentSupply + ethers.parseEther("1");
      await expect(
        token.mint(addr1.address, excessAmount)
      ).to.be.revertedWith("UtilityToken: exceeds max supply");
      expect(await token.balanceOf(addr1.address)).to.equal(0);
    });
    it("Should allow minting exactly up to max supply", async function () {
      const currentSupply = await token.totalSupply();
      const remainingAmount = MAX_SUPPLY - currentSupply;
      await token.mint(addr1.address, remainingAmount);
      expect(await token.totalSupply()).to.equal(MAX_SUPPLY);
      expect(await token.balanceOf(addr1.address)).to.equal(remainingAmount);
    });
    it("Should allow multiple mints to same address", async function () {
      const mintAmount1 = ethers.parseEther("1000");
      const mintAmount2 = ethers.parseEther("500");
      await token.mint(addr1.address, mintAmount1);
      await token.mint(addr1.address, mintAmount2);
      expect(await token.balanceOf(addr1.address)).to.equal(mintAmount1 + mintAmount2);
    });
    it("Should not allow minting zero amount", async function () {

      const tx = await token.mint(addr1.address, 0);
      const receipt = await tx.wait();
      expect(await token.balanceOf(addr1.address)).to.equal(0);
    });
  });
  describe("Burn", function () {
    beforeEach(async function () {

      await token.transfer(addr1.address, ethers.parseEther("1000"));
    });
    it("Should allow users to burn their own tokens", async function () {
      const burnAmount = ethers.parseEther("100");
      const initialBalance = await token.balanceOf(addr1.address);
      const initialSupply = await token.totalSupply();
      const tx = await token.connect(addr1).burn(burnAmount);
      const receipt = await tx.wait();
      const burnEvent = receipt.logs.find(
        log => token.interface.parseLog(log)?.name === "Burn"
      );
      expect(burnEvent).to.not.be.undefined;
      const parsedEvent = token.interface.parseLog(burnEvent);
      expect(parsedEvent.args.from).to.equal(addr1.address);
      expect(parsedEvent.args.amount).to.equal(burnAmount);
      expect(await token.balanceOf(addr1.address)).to.equal(initialBalance - burnAmount);
      expect(await token.totalSupply()).to.equal(initialSupply - burnAmount);
    });
    it("Should allow owner to burn from any address", async function () {
      const burnAmount = ethers.parseEther("50");
      const initialBalance = await token.balanceOf(addr1.address);
      const initialSupply = await token.totalSupply();
      const tx = await token.burnFrom(addr1.address, burnAmount);
      const receipt = await tx.wait();
      const burnEvent = receipt.logs.find(
        log => token.interface.parseLog(log)?.name === "Burn"
      );
      expect(burnEvent).to.not.be.undefined;
      const parsedEvent = token.interface.parseLog(burnEvent);
      expect(parsedEvent.args.from).to.equal(addr1.address);
      expect(parsedEvent.args.amount).to.equal(burnAmount);
      expect(await token.balanceOf(addr1.address)).to.equal(initialBalance - burnAmount);
      expect(await token.totalSupply()).to.equal(initialSupply - burnAmount);
    });
    it("Should not allow non-owner to use burnFrom", async function () {
      const burnAmount = ethers.parseEther("50");
      await expect(
        token.connect(addr1).burnFrom(addr2.address, burnAmount)
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    });
    it("Should not allow burning more than balance", async function () {
      const balance = await token.balanceOf(addr1.address);
      const burnAmount = balance + ethers.parseEther("1");
      await expect(
        token.connect(addr1).burn(burnAmount)
      ).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
    });
    it("Should allow burning all tokens", async function () {
      const balance = await token.balanceOf(addr1.address);
      const initialSupply = await token.totalSupply();
      await token.connect(addr1).burn(balance);
      expect(await token.balanceOf(addr1.address)).to.equal(0);
      expect(await token.totalSupply()).to.equal(initialSupply - balance);
    });
    it("Should allow minting after burn up to max supply", async function () {
      const burnAmount = ethers.parseEther("100");
      await token.connect(addr1).burn(burnAmount);
      const currentSupply = await token.totalSupply();
      const remainingAmount = MAX_SUPPLY - currentSupply;
      await token.mint(addr2.address, remainingAmount);
      expect(await token.totalSupply()).to.equal(MAX_SUPPLY);
    });
    it("Should not allow burning zero amount", async function () {

      const initialBalance = await token.balanceOf(addr1.address);
      await token.connect(addr1).burn(0);
      expect(await token.balanceOf(addr1.address)).to.equal(initialBalance);
    });
  });
  describe("Transfers", function () {
    it("Should transfer tokens between accounts", async function () {
      const transferAmount = ethers.parseEther("100");
      const initialOwnerBalance = await token.balanceOf(owner.address);
      const initialAddr1Balance = await token.balanceOf(addr1.address);
      const tx = await token.transfer(addr1.address, transferAmount);
      const receipt = await tx.wait();
      const transferEvent = receipt.logs.find(
        log => token.interface.parseLog(log)?.name === "Transfer"
      );
      expect(transferEvent).to.not.be.undefined;
      expect(await token.balanceOf(addr1.address)).to.equal(initialAddr1Balance + transferAmount);
      expect(await token.balanceOf(owner.address)).to.equal(initialOwnerBalance - transferAmount);
    });
    it("Should fail if sender doesn't have enough tokens", async function () {
      const balance = await token.balanceOf(addr1.address);
      const transferAmount = balance + ethers.parseEther("1");
      await expect(
        token.connect(addr1).transfer(addr2.address, transferAmount)
      ).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
    });
    it("Should fail transfer to zero address", async function () {
      await expect(
        token.transfer(ethers.ZeroAddress, ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(token, "ERC20InvalidReceiver");
    });
    it("Should handle approve and transferFrom correctly", async function () {
      const approveAmount = ethers.parseEther("100");
      await token.approve(addr1.address, approveAmount);
      expect(await token.allowance(owner.address, addr1.address)).to.equal(approveAmount);
      await token.connect(addr1).transferFrom(owner.address, addr2.address, approveAmount);
      expect(await token.balanceOf(addr2.address)).to.equal(approveAmount);
      expect(await token.allowance(owner.address, addr1.address)).to.equal(0);
    });
  });
  describe("Ownership", function () {
    it("Should allow owner to transfer ownership", async function () {
      await token.transferOwnership(addr1.address);
      expect(await token.owner()).to.equal(addr1.address);
    });
    it("Should allow new owner to mint after ownership transfer", async function () {
      await token.transferOwnership(addr1.address);
      const mintAmount = ethers.parseEther("1000");
      await token.connect(addr1).mint(addr2.address, mintAmount);
      expect(await token.balanceOf(addr2.address)).to.equal(mintAmount);
    });
    it("Should not allow old owner to mint after ownership transfer", async function () {
      await token.transferOwnership(addr1.address);
      const mintAmount = ethers.parseEther("1000");
      await expect(
        token.mint(addr2.address, mintAmount)
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    });
    it("Should allow new owner to use burnFrom", async function () {
      await token.transfer(addr2.address, ethers.parseEther("100"));
      await token.transferOwnership(addr1.address);
      await token.connect(addr1).burnFrom(addr2.address, ethers.parseEther("50"));
      expect(await token.balanceOf(addr2.address)).to.equal(ethers.parseEther("50"));
    });
  });
  describe("Edge Cases and Integration", function () {
    it("Should handle complex scenario: mint -> transfer -> burn -> mint", async function () {

      await token.mint(addr1.address, ethers.parseEther("1000"));
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY + ethers.parseEther("1000"));
      await token.connect(addr1).transfer(addr2.address, ethers.parseEther("300"));
      expect(await token.balanceOf(addr2.address)).to.equal(ethers.parseEther("300"));
      await token.connect(addr1).burn(ethers.parseEther("200"));
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY + ethers.parseEther("800"));
      await token.mint(addr3.address, ethers.parseEther("500"));
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY + ethers.parseEther("1300"));
    });
    it("Should maintain correct total supply through multiple operations", async function () {
      const mint1 = ethers.parseEther("1000");
      const mint2 = ethers.parseEther("500");
      const burn1 = ethers.parseEther("200");
      const transfer1 = ethers.parseEther("100");
      await token.mint(addr1.address, mint1);
      await token.mint(addr2.address, mint2);
      await token.transfer(addr1.address, transfer1);
      await token.connect(addr1).burn(burn1);
      const expectedSupply = INITIAL_SUPPLY + mint1 + mint2 - burn1;
      expect(await token.totalSupply()).to.equal(expectedSupply);
    });
  });
});
describe("UtilityTokenUpgradeable", function () {
  let token;
  let owner;
  let addr1;
  let addr2;
  const INITIAL_SUPPLY = ethers.parseEther("1000000");
  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    const UtilityTokenUpgradeable = await ethers.getContractFactory("UtilityTokenUpgradeable");
    token = await upgrades.deployProxy(
      UtilityTokenUpgradeable,
      [INITIAL_SUPPLY, owner.address],
      { initializer: "initialize" }
    );
    await token.waitForDeployment();
  });
  describe("Deployment", function () {
    it("Should be upgradeable and initialized correctly", async function () {
      expect(await token.owner()).to.equal(owner.address);
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
      expect(await token.name()).to.equal("Utility Token");
      expect(await token.symbol()).to.equal("UTIL");
    });
    it("Should not allow re-initialization", async function () {
      await expect(
        token.initialize(ethers.parseEther("1000"), addr1.address)
      ).to.be.revertedWithCustomError(token, "InvalidInitialization");
    });
  });
  describe("Mint and Burn (Upgradeable)", function () {
    it("Should allow owner to mint tokens", async function () {
      const mintAmount = ethers.parseEther("1000");
      await token.mint(addr1.address, mintAmount);
      expect(await token.balanceOf(addr1.address)).to.equal(mintAmount);
    });
    it("Should allow users to burn tokens", async function () {
      await token.transfer(addr1.address, ethers.parseEther("100"));
      await token.connect(addr1).burn(ethers.parseEther("50"));
      expect(await token.balanceOf(addr1.address)).to.equal(ethers.parseEther("50"));
    });
  });
  describe("Upgrade", function () {
    it("Should allow owner to upgrade contract", async function () {

      const ownerBefore = await token.owner();
      const supplyBefore = await token.totalSupply();
      await token.mint(addr1.address, ethers.parseEther("1000"));
      const balanceBefore = await token.balanceOf(addr1.address);
      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeable");
      const tokenV2 = await upgrades.upgradeProxy(await token.getAddress(), UtilityTokenUpgradeableV2);
      expect(await tokenV2.owner()).to.equal(ownerBefore);
      expect(await tokenV2.totalSupply()).to.equal(supplyBefore + ethers.parseEther("1000"));
      expect(await tokenV2.balanceOf(addr1.address)).to.equal(balanceBefore);
      await tokenV2.mint(addr2.address, ethers.parseEther("500"));
      expect(await tokenV2.balanceOf(addr2.address)).to.equal(ethers.parseEther("500"));
    });
  });
});
