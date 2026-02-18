const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");






describe("Contract Upgrade Tests", function () {
  let tokenV1;
  let tokenV2;
  let owner;
  let addr1;
  let addr2;
  let addr3;
  const INITIAL_SUPPLY = ethers.parseEther("1000000");
  beforeEach(async function () {
    [owner, addr1, addr2, addr3] = await ethers.getSigners();
    const UtilityTokenUpgradeable = await ethers.getContractFactory("UtilityTokenUpgradeable");
    tokenV1 = await upgrades.deployProxy(
      UtilityTokenUpgradeable,
      [INITIAL_SUPPLY, owner.address],
      { initializer: "initialize" }
    );
    await tokenV1.waitForDeployment();
  });
  describe("Upgrade to V2", function () {
    it("Should upgrade contract and preserve all data", async function () {

      const ownerBefore = await tokenV1.owner();
      const supplyBefore = await tokenV1.totalSupply();
      const nameBefore = await tokenV1.name();
      const symbolBefore = await tokenV1.symbol();
      await tokenV1.mint(addr1.address, ethers.parseEther("1000"));
      await tokenV1.mint(addr2.address, ethers.parseEther("2000"));
      await tokenV1.transfer(addr3.address, ethers.parseEther("100"));
      const balance1Before = await tokenV1.balanceOf(addr1.address);
      const balance2Before = await tokenV1.balanceOf(addr2.address);
      const balance3Before = await tokenV1.balanceOf(addr3.address);
      const ownerBalanceBefore = await tokenV1.balanceOf(owner.address);
      const totalSupplyBefore = await tokenV1.totalSupply();
      const proxyAddress = await tokenV1.getAddress();
      const implementationBefore = await upgrades.erc1967.getImplementationAddress(proxyAddress);
      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(proxyAddress, UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      expect(await tokenV2.getAddress()).to.equal(proxyAddress);
      const implementationAfter = await upgrades.erc1967.getImplementationAddress(proxyAddress);
      expect(implementationAfter).to.not.equal(implementationBefore);
      expect(await tokenV2.owner()).to.equal(ownerBefore);
      expect(await tokenV2.name()).to.equal(nameBefore);
      expect(await tokenV2.symbol()).to.equal(symbolBefore);
      expect(await tokenV2.totalSupply()).to.equal(totalSupplyBefore);
      expect(await tokenV2.balanceOf(owner.address)).to.equal(ownerBalanceBefore);
      expect(await tokenV2.balanceOf(addr1.address)).to.equal(balance1Before);
      expect(await tokenV2.balanceOf(addr2.address)).to.equal(balance2Before);
      expect(await tokenV2.balanceOf(addr3.address)).to.equal(balance3Before);
    });
    it("Should allow using new V2 functions after upgrade", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.initializeV2(100, 50, owner.address);
      expect(await tokenV2.mintingFee()).to.equal(100);
      expect(await tokenV2.transferFee()).to.equal(50);
      expect(await tokenV2.feeRecipient()).to.equal(owner.address);
      await tokenV2.pause();
      expect(await tokenV2.paused()).to.be.true;
      await tokenV2.unpause();
      expect(await tokenV2.paused()).to.be.false;
    });
    it("Should work with fees after upgrade", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.initializeV2(100, 50, owner.address);
      const mintAmount = ethers.parseEther("1000");
      const feeRecipientBalanceBefore = await tokenV2.balanceOf(owner.address);
      await tokenV2.mint(addr1.address, mintAmount);
      const expectedAmount = mintAmount - (mintAmount * 100n / 10000n);
      expect(await tokenV2.balanceOf(addr1.address)).to.equal(expectedAmount);
      const feeRecipientBalanceAfter = await tokenV2.balanceOf(owner.address);
      const feeReceived = feeRecipientBalanceAfter - feeRecipientBalanceBefore;
      expect(feeReceived).to.equal(mintAmount * 100n / 10000n);
      const transferAmount = ethers.parseEther("100");
      const recipientBalanceBefore = await tokenV2.balanceOf(addr2.address);
      const feeRecipientBalanceBeforeTransfer = await tokenV2.balanceOf(owner.address);
      await tokenV2.connect(addr1).transfer(addr2.address, transferAmount);
      const expectedTransferAmount = transferAmount - (transferAmount * 50n / 10000n);
      expect(await tokenV2.balanceOf(addr2.address)).to.equal(
        recipientBalanceBefore + expectedTransferAmount
      );
      const feeRecipientBalanceAfterTransfer = await tokenV2.balanceOf(owner.address);
      const transferFeeReceived = feeRecipientBalanceAfterTransfer - feeRecipientBalanceBeforeTransfer;
      expect(transferFeeReceived).to.equal(transferAmount * 50n / 10000n);
    });
    it("Should allow changing fees after upgrade", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.initializeV2(100, 50, owner.address);
      await tokenV2.setFees(200, 100);
      expect(await tokenV2.mintingFee()).to.equal(200);
      expect(await tokenV2.transferFee()).to.equal(100);
    });
    it("Should allow changing fee recipient", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.initializeV2(100, 50, owner.address);
      await tokenV2.setFeeRecipient(addr1.address);
      expect(await tokenV2.feeRecipient()).to.equal(addr1.address);
    });
    it("Should preserve old functions after upgrade", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.mint(addr1.address, ethers.parseEther("1000"));
      expect(await tokenV2.balanceOf(addr1.address)).to.equal(ethers.parseEther("1000"));
      await tokenV2.connect(addr1).burn(ethers.parseEther("100"));
      expect(await tokenV2.balanceOf(addr1.address)).to.equal(ethers.parseEther("900"));
      expect(await tokenV2.maxSupply()).to.equal(ethers.parseEther("1000000000"));
    });
    it("Should emit new events after upgrade", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.initializeV2(100, 50, owner.address);
      await expect(tokenV2.setFees(200, 100))
        .to.emit(tokenV2, "FeesUpdated")
        .withArgs(200, 100);
      await expect(tokenV2.setFeeRecipient(addr1.address))
        .to.emit(tokenV2, "FeeRecipientUpdated")
        .withArgs(addr1.address);
    });
    it("Should not allow non-owner to upgrade", async function () {
      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      const proxyAddress = await tokenV1.getAddress();
      const proxy = await ethers.getContractAt("UtilityTokenUpgradeable", proxyAddress);
      const newImplementation = await UtilityTokenUpgradeableV2.deploy();
      await newImplementation.waitForDeployment();
      const newImplAddress = await newImplementation.getAddress();
      await expect(
        proxy.connect(addr1).upgradeToAndCall(newImplAddress, "0x")
      ).to.be.reverted;
    });
    it("Should work with pause/unpause after upgrade", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.pause();
      await expect(
        tokenV2.mint(addr1.address, ethers.parseEther("1000"))
      ).to.be.revertedWithCustomError(tokenV2, "EnforcedPause");
      await expect(
        tokenV2.transfer(addr1.address, ethers.parseEther("100"))
      ).to.be.revertedWithCustomError(tokenV2, "EnforcedPause");
      await tokenV2.unpause();
      await tokenV2.mint(addr1.address, ethers.parseEther("1000"));
      expect(await tokenV2.balanceOf(addr1.address)).to.equal(ethers.parseEther("1000"));
    });
    it("Should handle multiple upgrades", async function () {

      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      const proxyAddress = await tokenV2.getAddress();
      const dataBefore = {
        owner: await tokenV2.owner(),
        totalSupply: await tokenV2.totalSupply(),
        balance1: await tokenV2.balanceOf(addr1.address)
      };
      const tokenV2Again = await upgrades.upgradeProxy(proxyAddress, UtilityTokenUpgradeableV2);
      await tokenV2Again.waitForDeployment();
      expect(await tokenV2Again.owner()).to.equal(dataBefore.owner);
      expect(await tokenV2Again.totalSupply()).to.equal(dataBefore.totalSupply);
      expect(await tokenV2Again.balanceOf(addr1.address)).to.equal(dataBefore.balance1);
    });
  });

  // C-01: FeeExempt Mechanism Tests
  describe("FeeExempt Mechanism (C-01)", function () {
    beforeEach(async function () {
      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
      await tokenV2.initializeV2(100, 500, owner.address); // 1% minting, 5% transfer
    });

    it("Should allow owner to set feeExempt for an address", async function () {
      await tokenV2.setFeeExempt(addr1.address, true);
      expect(await tokenV2.feeExempt(addr1.address)).to.be.true;

      const tx = await tokenV2.setFeeExempt(addr2.address, true);
      const receipt = await tx.wait();
      const event = receipt.logs.find(
        log => tokenV2.interface.parseLog(log)?.name === "FeeExemptUpdated"
      );
      expect(event).to.not.be.undefined;
      expect(await tokenV2.feeExempt(addr2.address)).to.be.true;
    });

    it("Should allow owner to remove feeExempt status", async function () {
      await tokenV2.setFeeExempt(addr1.address, true);
      expect(await tokenV2.feeExempt(addr1.address)).to.be.true;

      await tokenV2.setFeeExempt(addr1.address, false);
      expect(await tokenV2.feeExempt(addr1.address)).to.be.false;
    });

    it("Should not charge transfer fee for feeExempt sender", async function () {
      await tokenV2.mint(addr1.address, ethers.parseEther("1000"));
      await tokenV2.setFeeExempt(addr1.address, true);

      const transferAmount = ethers.parseEther("100");
      const recipientBalanceBefore = await tokenV2.balanceOf(addr2.address);
      const feeRecipientBalanceBefore = await tokenV2.balanceOf(owner.address);

      await tokenV2.connect(addr1).transfer(addr2.address, transferAmount);

      // Should receive full amount (no fee)
      const recipientBalanceAfter = await tokenV2.balanceOf(addr2.address);
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(transferAmount);

      // Fee recipient should not receive fee
      const feeRecipientBalanceAfter = await tokenV2.balanceOf(owner.address);
      expect(feeRecipientBalanceAfter).to.equal(feeRecipientBalanceBefore);
    });

    it("Should not charge transfer fee for feeExempt recipient", async function () {
      await tokenV2.mint(addr1.address, ethers.parseEther("1000"));
      await tokenV2.setFeeExempt(addr2.address, true);

      const transferAmount = ethers.parseEther("100");
      const recipientBalanceBefore = await tokenV2.balanceOf(addr2.address);
      const feeRecipientBalanceBefore = await tokenV2.balanceOf(owner.address);

      await tokenV2.connect(addr1).transfer(addr2.address, transferAmount);

      // Should receive full amount (no fee)
      const recipientBalanceAfter = await tokenV2.balanceOf(addr2.address);
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(transferAmount);

      // Fee recipient should not receive fee
      const feeRecipientBalanceAfter = await tokenV2.balanceOf(owner.address);
      expect(feeRecipientBalanceAfter).to.equal(feeRecipientBalanceBefore);
    });

    it("Should charge transfer fee when neither sender nor recipient is feeExempt", async function () {
      await tokenV2.mint(addr1.address, ethers.parseEther("1000"));

      const transferAmount = ethers.parseEther("100");
      const recipientBalanceBefore = await tokenV2.balanceOf(addr2.address);
      const feeRecipientBalanceBefore = await tokenV2.balanceOf(owner.address);

      await tokenV2.connect(addr1).transfer(addr2.address, transferAmount);

      // Should receive amount minus fee (5%)
      const expectedAmount = transferAmount - (transferAmount * 500n / 10000n);
      const recipientBalanceAfter = await tokenV2.balanceOf(addr2.address);
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(expectedAmount);

      // Fee recipient should receive fee
      const expectedFee = transferAmount * 500n / 10000n;
      const feeRecipientBalanceAfter = await tokenV2.balanceOf(owner.address);
      expect(feeRecipientBalanceAfter - feeRecipientBalanceBefore).to.equal(expectedFee);
    });

    it("Should not charge transfer fee for transferFrom when from is feeExempt", async function () {
      await tokenV2.mint(addr1.address, ethers.parseEther("1000"));
      await tokenV2.setFeeExempt(addr1.address, true);
      await tokenV2.connect(addr1).approve(addr2.address, ethers.parseEther("1000"));

      const transferAmount = ethers.parseEther("100");
      const recipientBalanceBefore = await tokenV2.balanceOf(addr3.address);
      const feeRecipientBalanceBefore = await tokenV2.balanceOf(owner.address);

      await tokenV2.connect(addr2).transferFrom(addr1.address, addr3.address, transferAmount);

      // Should receive full amount (no fee)
      const recipientBalanceAfter = await tokenV2.balanceOf(addr3.address);
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(transferAmount);

      // Fee recipient should not receive fee
      const feeRecipientBalanceAfter = await tokenV2.balanceOf(owner.address);
      expect(feeRecipientBalanceAfter).to.equal(feeRecipientBalanceBefore);
    });

    it("Should not charge transfer fee when feeRecipient is sender", async function () {
      await tokenV2.mint(owner.address, ethers.parseEther("1000"));

      const transferAmount = ethers.parseEther("100");
      const recipientBalanceBefore = await tokenV2.balanceOf(addr1.address);

      await tokenV2.transfer(addr1.address, transferAmount);

      // Should receive full amount (feeRecipient doesn't pay fees)
      const recipientBalanceAfter = await tokenV2.balanceOf(addr1.address);
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(transferAmount);
    });

    it("Should not allow non-owner to set feeExempt", async function () {
      await expect(
        tokenV2.connect(addr1).setFeeExempt(addr2.address, true)
      ).to.be.revertedWithCustomError(tokenV2, "OwnableUnauthorizedAccount");
    });

    it("Should emit FeeExemptUpdated event", async function () {
      await expect(tokenV2.setFeeExempt(addr1.address, true))
        .to.emit(tokenV2, "FeeExemptUpdated")
        .withArgs(addr1.address, true);

      await expect(tokenV2.setFeeExempt(addr1.address, false))
        .to.emit(tokenV2, "FeeExemptUpdated")
        .withArgs(addr1.address, false);
    });
  });

  // L-01: V2 Initialization Tests
  describe("V2 Initialization (L-01)", function () {
    beforeEach(async function () {
      const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
      tokenV2 = await upgrades.upgradeProxy(await tokenV1.getAddress(), UtilityTokenUpgradeableV2);
      await tokenV2.waitForDeployment();
    });

    it("Should allow initialization only once", async function () {
      await tokenV2.initializeV2(100, 50, owner.address);
      expect(await tokenV2.mintingFee()).to.equal(100);
      expect(await tokenV2.transferFee()).to.equal(50);

      // Second initialization should fail
      await expect(
        tokenV2.initializeV2(200, 100, owner.address)
      ).to.be.revertedWith("V2 already initialized");
    });

    it("Should correctly initialize V2 parameters", async function () {
      await tokenV2.initializeV2(500, 250, addr1.address);

      expect(await tokenV2.mintingFee()).to.equal(500);
      expect(await tokenV2.transferFee()).to.equal(250);
      expect(await tokenV2.feeRecipient()).to.equal(addr1.address);
    });

    it("Should not allow initialization with invalid parameters", async function () {
      await expect(
        tokenV2.initializeV2(1001, 50, owner.address)
      ).to.be.revertedWith("Minting fee too high");

      await expect(
        tokenV2.initializeV2(100, 501, owner.address)
      ).to.be.revertedWith("Transfer fee too high");

      await expect(
        tokenV2.initializeV2(100, 50, ethers.ZeroAddress)
      ).to.be.revertedWith("Fee recipient is zero address");
    });
  });
});
