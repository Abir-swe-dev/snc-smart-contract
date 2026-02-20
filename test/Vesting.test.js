const { expect } = require("chai");
const { ethers } = require("hardhat");




describe("Vesting", function () {
  let token;
  let vesting;
  let owner;
  let beneficiary1;
  let beneficiary2;
  let addr1;

  const TOTAL_AMOUNT = ethers.parseEther("1000000");
  const VESTING_AMOUNT = ethers.parseEther("100000");

  beforeEach(async function () {
    [owner, beneficiary1, beneficiary2, addr1] = await ethers.getSigners();

    const UtilityToken = await ethers.getContractFactory("UtilityToken");
    token = await UtilityToken.deploy(TOTAL_AMOUNT, owner.address);
    await token.waitForDeployment();

    const Vesting = await ethers.getContractFactory("Vesting");
    vesting = await Vesting.deploy(await token.getAddress(), owner.address);
    await vesting.waitForDeployment();

    await token.approve(await vesting.getAddress(), TOTAL_AMOUNT);
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await vesting.owner()).to.equal(owner.address);
    });

    it("Should set the correct token address", async function () {
      expect(await vesting.token()).to.equal(await token.getAddress());
    });

    it("Should not allow zero token address", async function () {
      const Vesting = await ethers.getContractFactory("Vesting");
      await expect(
        Vesting.deploy(ethers.ZeroAddress, owner.address)
      ).to.be.revertedWith("Vesting: token is zero address");
    });

    it("Should not allow zero owner address", async function () {
      const Vesting = await ethers.getContractFactory("Vesting");
      await expect(
        Vesting.deploy(await token.getAddress(), ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(Vesting, "OwnableInvalidOwner");
    });
  });

  describe("Create Vesting Schedule", function () {
    const DURATION = 365 * 24 * 60 * 60;
    const CLIFF = 90 * 24 * 60 * 60;

    it("Should create a vesting schedule", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      const schedule = await vesting.getVestingSchedule(beneficiary1.address, 0);
      expect(schedule.beneficiary).to.equal(beneficiary1.address);
      expect(schedule.totalAmount).to.equal(VESTING_AMOUNT);
      expect(schedule.released).to.equal(0);
      expect(schedule.startTime).to.equal(startTime);
      expect(schedule.duration).to.equal(DURATION);
      expect(schedule.cliff).to.equal(0);
      expect(schedule.revocable).to.equal(false);
      expect(schedule.revoked).to.equal(false);
    });

    it("Should emit VestingCreated event", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await expect(
        vesting.createVestingSchedule(
          beneficiary1.address,
          VESTING_AMOUNT,
          startTime,
          DURATION,
          CLIFF,
          true
        )
      ).to.emit(vesting, "VestingCreated")
        .withArgs(
          beneficiary1.address,
          0,
          VESTING_AMOUNT,
          startTime,
          DURATION,
          CLIFF,
          true
        );
    });

    it("Should transfer tokens to vesting contract", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const ownerBalanceBefore = await token.balanceOf(owner.address);

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      const vestingBalance = await token.balanceOf(await vesting.getAddress());
      expect(vestingBalance).to.equal(VESTING_AMOUNT);
      expect(await token.balanceOf(owner.address)).to.equal(ownerBalanceBefore - VESTING_AMOUNT);
    });

    it("Should not allow non-owner to create vesting schedule", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await expect(
        vesting.connect(addr1).createVestingSchedule(
          beneficiary1.address,
          VESTING_AMOUNT,
          startTime,
          DURATION,
          0,
          false
        )
      ).to.be.revertedWithCustomError(vesting, "OwnableUnauthorizedAccount");
    });

    it("Should not allow zero beneficiary address", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await expect(
        vesting.createVestingSchedule(
          ethers.ZeroAddress,
          VESTING_AMOUNT,
          startTime,
          DURATION,
          0,
          false
        )
      ).to.be.revertedWith("Vesting: beneficiary is zero address");
    });

    it("Should not allow zero amount", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await expect(
        vesting.createVestingSchedule(
          beneficiary1.address,
          0,
          startTime,
          DURATION,
          0,
          false
        )
      ).to.be.revertedWith("Vesting: total amount is zero");
    });

    it("Should not allow zero duration", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await expect(
        vesting.createVestingSchedule(
          beneficiary1.address,
          VESTING_AMOUNT,
          startTime,
          0,
          0,
          false
        )
      ).to.be.revertedWith("Vesting: duration is zero");
    });

    it("Should not allow cliff exceeding duration", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await expect(
        vesting.createVestingSchedule(
          beneficiary1.address,
          VESTING_AMOUNT,
          startTime,
          DURATION,
          DURATION + 1,
          false
        )
      ).to.be.revertedWith("Vesting: cliff exceeds duration");
    });

    it("Should not allow zero start time", async function () {
      await expect(
        vesting.createVestingSchedule(
          beneficiary1.address,
          VESTING_AMOUNT,
          0,
          DURATION,
          0,
          false
        )
      ).to.be.revertedWith("Vesting: start time is zero");
    });

    it("Should allow multiple vesting schedules for same beneficiary", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime + DURATION,
        DURATION,
        0,
        false
      );

      expect(await vesting.vestingSchedulesCount(beneficiary1.address)).to.equal(2);
    });
  });

  describe("Linear Vesting", function () {
    const DURATION = 365 * 24 * 60 * 60;

    beforeEach(async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );
    });

    it("Should not release tokens before start time", async function () {

      const futureStartTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      await vesting.createVestingSchedule(
        beneficiary2.address,
        VESTING_AMOUNT,
        futureStartTime,
        DURATION,
        0,
        false
      );

      await expect(
        vesting.release(beneficiary2.address, 0)
      ).to.be.revertedWith("Vesting: vesting has not started");
    });

    it("Should release tokens linearly", async function () {
      const quarterDuration = Number(DURATION) / 4;
      await ethers.provider.send("evm_increaseTime", [quarterDuration]);
      await ethers.provider.send("evm_mine", []);

      const releasable = await vesting.getReleasableAmount(beneficiary1.address, 0);
      const expectedAmount = VESTING_AMOUNT / 4n;

      expect(releasable).to.be.closeTo(expectedAmount, ethers.parseEther("1"));

      await vesting.release(beneficiary1.address, 0);

      const balance = await token.balanceOf(beneficiary1.address);
      expect(balance).to.be.closeTo(expectedAmount, ethers.parseEther("1"));
    });

    it("Should release all tokens after duration", async function () {
      const fullDuration = Number(DURATION) + 100;
      await ethers.provider.send("evm_increaseTime", [fullDuration]);
      await ethers.provider.send("evm_mine", []);

      const releasable = await vesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasable).to.equal(VESTING_AMOUNT);

      await vesting.release(beneficiary1.address, 0);

      const balance = await token.balanceOf(beneficiary1.address);
      expect(balance).to.equal(VESTING_AMOUNT);
    });

    it("Should emit TokensReleased event", async function () {
      const halfDuration = Number(DURATION) / 2;
      await ethers.provider.send("evm_increaseTime", [halfDuration]);
      await ethers.provider.send("evm_mine", []);

      const releasableBefore = await vesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasableBefore).to.be.gt(0);

      await expect(
        vesting.release(beneficiary1.address, 0)
      ).to.emit(vesting, "TokensReleased")
        .withArgs(beneficiary1.address, 0, (value) => {

          return value >= releasableBefore - ethers.parseEther("1") &&
                 value <= releasableBefore + ethers.parseEther("1");
        });
    });

    it("Should allow multiple releases", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;

      const quarterDuration = Number(DURATION) / 4;
      await ethers.provider.send("evm_increaseTime", [quarterDuration]);
      await ethers.provider.send("evm_mine", []);
      await vesting.release(beneficiary1.address, 0);
      const balance1 = await token.balanceOf(beneficiary1.address);

      await ethers.provider.send("evm_increaseTime", [quarterDuration]);
      await ethers.provider.send("evm_mine", []);
      await vesting.release(beneficiary1.address, 0);
      const balance2 = await token.balanceOf(beneficiary1.address);

      expect(balance2).to.be.gt(balance1);
    });

    it("Should not release if no tokens available", async function () {

      const futureStartTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      await vesting.createVestingSchedule(
        beneficiary2.address,
        VESTING_AMOUNT,
        futureStartTime,
        DURATION,
        0,
        false
      );

      const releasableBeforeStart = await vesting.getReleasableAmount(beneficiary2.address, 0);
      expect(releasableBeforeStart).to.equal(0);

      await expect(
        vesting.release(beneficiary2.address, 0)
      ).to.be.revertedWith("Vesting: vesting has not started");

      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);

      const releasable1 = await vesting.getReleasableAmount(beneficiary2.address, 0);
      expect(releasable1).to.be.gt(0);

      await vesting.release(beneficiary2.address, 0);

      const schedule = await vesting.getVestingSchedule(beneficiary2.address, 0);
      expect(schedule.released).to.be.closeTo(releasable1, ethers.parseEther("0.1"));

      const balance = await token.balanceOf(beneficiary2.address);
      expect(balance).to.be.closeTo(releasable1, ethers.parseEther("0.1"));
    });
  });

  describe("Vesting with Cliff", function () {
    const DURATION = 365 * 24 * 60 * 60;
    const CLIFF = 90 * 24 * 60 * 60;

    beforeEach(async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        CLIFF,
        false
      );
    });

    it("Should not release tokens during cliff period", async function () {

      const cliffMinusOne = Number(CLIFF) - 100;
      await ethers.provider.send("evm_increaseTime", [cliffMinusOne]);
      await ethers.provider.send("evm_mine", []);

      const releasable = await vesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasable).to.equal(0);

      await expect(
        vesting.release(beneficiary1.address, 0)
      ).to.be.revertedWith("Vesting: no tokens to release");
    });

    it("Should release tokens after cliff period", async function () {
      const cliffPlusOne = Number(CLIFF) + 1;
      await ethers.provider.send("evm_increaseTime", [cliffPlusOne]);
      await ethers.provider.send("evm_mine", []);

      const releasable = await vesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasable).to.be.gt(0);

      await vesting.release(beneficiary1.address, 0);
      const balance = await token.balanceOf(beneficiary1.address);
      expect(balance).to.be.gt(0);
    });

    it("Should calculate correctly after cliff", async function () {

      const timeAfterCliff = Number(CLIFF) + Number(DURATION - CLIFF) / 2;
      await ethers.provider.send("evm_increaseTime", [timeAfterCliff]);
      await ethers.provider.send("evm_mine", []);

      const releasable = await vesting.getReleasableAmount(beneficiary1.address, 0);

      const expectedAmount = (VESTING_AMOUNT * (BigInt(DURATION) + BigInt(CLIFF))) / (2n * BigInt(DURATION));

      expect(releasable).to.be.closeTo(expectedAmount, ethers.parseEther("10"));
    });
  });

  describe("Revocable Vesting", function () {
    const DURATION = 365 * 24 * 60 * 60;

    beforeEach(async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        true
      );
    });

    it("Should allow owner to revoke revocable vesting", async function () {
      const quarterDuration = Number(DURATION) / 4;
      await ethers.provider.send("evm_increaseTime", [quarterDuration]);
      await ethers.provider.send("evm_mine", []);

      const releasableBefore = await vesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasableBefore).to.be.gt(0);

      await expect(
        vesting.revoke(beneficiary1.address, 0)
      ).to.emit(vesting, "VestingRevoked");

      const schedule = await vesting.getVestingSchedule(beneficiary1.address, 0);
      expect(schedule.revoked).to.equal(true);

      const beneficiaryBalance = await token.balanceOf(beneficiary1.address);
      expect(beneficiaryBalance).to.be.closeTo(releasableBefore, ethers.parseEther("1"));
    });

    it("Should not allow revoking non-revocable vesting", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      await vesting.createVestingSchedule(
        beneficiary2.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      await expect(
        vesting.revoke(beneficiary2.address, 0)
      ).to.be.revertedWith("Vesting: schedule is not revocable");
    });

    it("Should not allow non-owner to revoke", async function () {
      await expect(
        vesting.connect(addr1).revoke(beneficiary1.address, 0)
      ).to.be.revertedWithCustomError(vesting, "OwnableUnauthorizedAccount");
    });

    it("Should return unvested tokens to owner on revocation", async function () {
      const quarterDuration = Number(DURATION) / 4;
      await ethers.provider.send("evm_increaseTime", [quarterDuration]);
      await ethers.provider.send("evm_mine", []);

      const ownerBalanceBefore = await token.balanceOf(owner.address);
      const releasable = await vesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasable).to.be.gt(0);

      await vesting.revoke(beneficiary1.address, 0);

      const ownerBalanceAfter = await token.balanceOf(owner.address);
      const expectedReturn = VESTING_AMOUNT - releasable;
      const actualReturn = ownerBalanceAfter - ownerBalanceBefore;

      expect(actualReturn).to.be.closeTo(expectedReturn, ethers.parseEther("1"));
    });

    it("Should not allow revoking already revoked vesting", async function () {
      const quarterDuration = Number(DURATION) / 4;
      await ethers.provider.send("evm_increaseTime", [quarterDuration]);
      await ethers.provider.send("evm_mine", []);

      await vesting.revoke(beneficiary1.address, 0);

      await expect(
        vesting.revoke(beneficiary1.address, 0)
      ).to.be.revertedWith("Vesting: schedule already revoked");
    });
  });

  describe("Release All", function () {
    const DURATION = 365 * 24 * 60 * 60;

    beforeEach(async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );
    });

    it("Should release all available tokens from all schedules", async function () {
      const halfDuration = Number(DURATION) / 2;
      await ethers.provider.send("evm_increaseTime", [halfDuration]);
      await ethers.provider.send("evm_mine", []);

      const totalReleasable = await vesting.getTotalReleasableAmount(beneficiary1.address);
      expect(totalReleasable).to.be.gt(0);

      await vesting.releaseAll(beneficiary1.address);

      const balance = await token.balanceOf(beneficiary1.address);

      expect(balance).to.be.closeTo(totalReleasable, ethers.parseEther("1"));
    });

    it("Should emit TokensReleased for each schedule", async function () {
      const halfDuration = Number(DURATION) / 2;
      await ethers.provider.send("evm_increaseTime", [halfDuration]);
      await ethers.provider.send("evm_mine", []);

      const tx = await vesting.releaseAll(beneficiary1.address);
      const receipt = await tx.wait();

      const releaseEvents = receipt.logs.filter(
        log => vesting.interface.parseLog(log)?.name === "TokensReleased"
      );

      expect(releaseEvents.length).to.equal(2);
    });
  });

  describe("Edge Cases", function () {
    const DURATION = 365 * 24 * 60 * 60;

    it("Should handle zero cliff correctly", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      await vesting.createVestingSchedule(
        beneficiary2.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      await ethers.provider.send("evm_increaseTime", [1]);
      await ethers.provider.send("evm_mine", []);
      const releasable = await vesting.getReleasableAmount(beneficiary2.address, 0);
      expect(releasable).to.be.gt(0);
    });

    it("Should handle cliff equal to duration", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      await vesting.createVestingSchedule(
        beneficiary2.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        DURATION,
        false
      );

      const durationMinusOne = Number(DURATION) - 100;
      await ethers.provider.send("evm_increaseTime", [durationMinusOne]);
      await ethers.provider.send("evm_mine", []);
      const releasable = await vesting.getReleasableAmount(beneficiary2.address, 0);
      expect(releasable).to.equal(0);

      await ethers.provider.send("evm_increaseTime", [200]);
      await ethers.provider.send("evm_mine", []);
      const releasableAfter = await vesting.getReleasableAmount(beneficiary2.address, 0);
      expect(releasableAfter).to.equal(VESTING_AMOUNT);
    });

    it("Should not allow release from non-existent schedule", async function () {
      await expect(
        vesting.release(beneficiary1.address, 0)
      ).to.be.revertedWith("Vesting: schedule does not exist");
    });

    it("Should handle multiple beneficiaries correctly", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;

      await vesting.createVestingSchedule(
        beneficiary1.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      await vesting.createVestingSchedule(
        beneficiary2.address,
        VESTING_AMOUNT,
        startTime,
        DURATION,
        0,
        false
      );

      const halfDuration = Number(DURATION) / 2;
      await ethers.provider.send("evm_increaseTime", [halfDuration]);
      await ethers.provider.send("evm_mine", []);

      await vesting.release(beneficiary1.address, 0);
      await vesting.release(beneficiary2.address, 0);

      const balance1 = await token.balanceOf(beneficiary1.address);
      const balance2 = await token.balanceOf(beneficiary2.address);

      expect(balance1).to.be.closeTo(VESTING_AMOUNT / 2n, ethers.parseEther("1"));
      expect(balance2).to.be.closeTo(VESTING_AMOUNT / 2n, ethers.parseEther("1"));
    });
  });

  // C-01: Fee-on-Transfer Compatibility Tests
  describe("Fee-on-Transfer Compatibility (C-01)", function () {
    let feeToken;
    let feeVesting;
    const TRANSFER_FEE = 1000; // 10%
    const DURATION = 365 * 24 * 60 * 60;
    
    beforeEach(async function () {
      const TestFeeOnTransferToken = await ethers.getContractFactory("TestFeeOnTransferToken");
      feeToken = await TestFeeOnTransferToken.deploy(
        TOTAL_AMOUNT,
        TRANSFER_FEE,
        owner.address
      );
      await feeToken.waitForDeployment();
      
      const Vesting = await ethers.getContractFactory("Vesting");
      feeVesting = await Vesting.deploy(await feeToken.getAddress(), owner.address);
      await feeVesting.waitForDeployment();
      
      await feeToken.transfer(owner.address, VESTING_AMOUNT * 2n);
      await feeToken.approve(await feeVesting.getAddress(), VESTING_AMOUNT * 2n);
    });

    it("Should record actual received amount when creating vesting schedule with fee-on-transfer", async function () {
      const vestingAmount = VESTING_AMOUNT;
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      
      const balanceBefore = await feeToken.balanceOf(await feeVesting.getAddress());
      await feeVesting.createVestingSchedule(
        beneficiary1.address,
        vestingAmount,
        startTime,
        DURATION,
        0,
        false
      );
      const balanceAfter = await feeToken.balanceOf(await feeVesting.getAddress());
      const actualReceived = balanceAfter - balanceBefore;
      
      // Fee is 10%, so actual received should be 90% of vestingAmount
      const expectedReceived = (vestingAmount * 9000n) / 10000n;
      expect(actualReceived).to.equal(expectedReceived);
      
      const schedule = await feeVesting.getVestingSchedule(beneficiary1.address, 0);
      expect(schedule.totalAmount).to.equal(actualReceived);
    });

    it("Should handle release correctly with fee-on-transfer tokens", async function () {
      const vestingAmount = VESTING_AMOUNT;
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      
      await feeVesting.createVestingSchedule(
        beneficiary1.address,
        vestingAmount,
        startTime,
        DURATION,
        0,
        false
      );
      
      const schedule = await feeVesting.getVestingSchedule(beneficiary1.address, 0);
      const totalAmount = schedule.totalAmount;
      
      // Wait for half duration
      await ethers.provider.send("evm_increaseTime", [Number(DURATION) / 2]);
      await ethers.provider.send("evm_mine", []);
      
      const releasable = await feeVesting.getReleasableAmount(beneficiary1.address, 0);
      expect(releasable).to.be.gt(0);
      
      const balanceBefore = await feeToken.balanceOf(beneficiary1.address);
      await feeVesting.release(beneficiary1.address, 0);
      const balanceAfter = await feeToken.balanceOf(beneficiary1.address);
      
      // User should receive less due to fee
      const actualReceived = balanceAfter - balanceBefore;
      const expectedAfterFee = (releasable * 9000n) / 10000n;
      expect(actualReceived).to.be.closeTo(expectedAfterFee, ethers.parseEther("1"));
      
      const scheduleAfter = await feeVesting.getVestingSchedule(beneficiary1.address, 0);
      // schedule.released should reflect the actual amount released (after fee deduction)
      // Due to fee-on-transfer and rounding, there may be small differences
      expect(scheduleAfter.released).to.be.gt(0);
      // schedule.released should not exceed totalAmount
      expect(scheduleAfter.released).to.be.lte(schedule.totalAmount);
    });

    it("Should handle revoke correctly with fee-on-transfer tokens", async function () {
      const vestingAmount = VESTING_AMOUNT;
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      
      await feeVesting.createVestingSchedule(
        beneficiary1.address,
        vestingAmount,
        startTime,
        DURATION,
        0,
        true
      );
      
      // Wait for quarter duration
      await ethers.provider.send("evm_increaseTime", [Number(DURATION) / 4]);
      await ethers.provider.send("evm_mine", []);
      
      const ownerBalanceBefore = await feeToken.balanceOf(owner.address);
      const beneficiaryBalanceBefore = await feeToken.balanceOf(beneficiary1.address);
      
      await feeVesting.revoke(beneficiary1.address, 0);
      
      const ownerBalanceAfter = await feeToken.balanceOf(owner.address);
      const beneficiaryBalanceAfter = await feeToken.balanceOf(beneficiary1.address);
      
      // Beneficiary should receive releasable amount minus fee
      expect(beneficiaryBalanceAfter).to.be.gt(beneficiaryBalanceBefore);
      // Owner should receive revoked amount minus fee
      expect(ownerBalanceAfter).to.be.gt(ownerBalanceBefore);
    });

    it("Should handle releaseAll correctly with fee-on-transfer tokens", async function () {
      const vestingAmount = VESTING_AMOUNT;
      const startTime = (await ethers.provider.getBlock("latest")).timestamp;
      
      await feeVesting.createVestingSchedule(
        beneficiary1.address,
        vestingAmount,
        startTime,
        DURATION,
        0,
        false
      );
      
      await feeVesting.createVestingSchedule(
        beneficiary1.address,
        vestingAmount,
        startTime,
        DURATION,
        0,
        false
      );
      
      // Wait for half duration
      await ethers.provider.send("evm_increaseTime", [Number(DURATION) / 2]);
      await ethers.provider.send("evm_mine", []);
      
      const totalReleasable = await feeVesting.getTotalReleasableAmount(beneficiary1.address);
      expect(totalReleasable).to.be.gt(0);
      
      const balanceBefore = await feeToken.balanceOf(beneficiary1.address);
      await feeVesting.releaseAll(beneficiary1.address);
      const balanceAfter = await feeToken.balanceOf(beneficiary1.address);
      
      // User should receive total releasable minus fee
      const actualReceived = balanceAfter - balanceBefore;
      const expectedAfterFee = (totalReleasable * 9000n) / 10000n;
      expect(actualReceived).to.be.closeTo(expectedAfterFee, ethers.parseEther("2"));
    });
  });
});

