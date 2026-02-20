const { expect } = require("chai");
const { ethers } = require("hardhat");


describe("Presale", function () {
  let token;
  let presale;
  let owner;
  let buyer1;
  let buyer2;
  let buyer3;
  let addr1;
  const TOTAL_AMOUNT = ethers.parseEther("10000000");
  const ROUND_TOKENS = ethers.parseEther("1000000");
  const PRICE = ethers.parseEther("0.1");
  const MIN_PURCHASE = ethers.parseEther("0.1");
  const MAX_PURCHASE = ethers.parseEther("10");
  const PURCHASE_AMOUNT = ethers.parseEther("1");
  beforeEach(async function () {
    [owner, buyer1, buyer2, buyer3, addr1] = await ethers.getSigners();
    const UtilityToken = await ethers.getContractFactory("UtilityToken");
    token = await UtilityToken.deploy(TOTAL_AMOUNT, owner.address);
    await token.waitForDeployment();
    const Presale = await ethers.getContractFactory("Presale");
    presale = await Presale.deploy(
      await token.getAddress(),
      ethers.ZeroAddress,
      owner.address
    );
    await presale.waitForDeployment();
    await token.transfer(await presale.getAddress(), ROUND_TOKENS * 3n);
  });
  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await presale.owner()).to.equal(owner.address);
    });
    it("Should set the correct token address", async function () {
      expect(await presale.token()).to.equal(await token.getAddress());
    });
    it("Should set payment token to zero address (ETH)", async function () {
      expect(await presale.paymentToken()).to.equal(ethers.ZeroAddress);
    });
    it("Should not allow zero token address", async function () {
      const Presale = await ethers.getContractFactory("Presale");
      await expect(
        Presale.deploy(
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          owner.address
        )
      ).to.be.revertedWith("Presale: token is zero address");
    });
    it("Should not allow zero owner address", async function () {
      const Presale = await ethers.getContractFactory("Presale");
      await expect(
        Presale.deploy(
          await token.getAddress(),
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWithCustomError(Presale, "OwnableInvalidOwner");
    });
  });
  describe("Round Creation", function () {
    it("Should allow owner to create a round", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      const tx = await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      const receipt = await tx.wait();
      const roundCreatedEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "RoundCreated"
      );
      expect(roundCreatedEvent).to.not.be.undefined;
      expect(await presale.roundsCount()).to.equal(1);
    });
    it("Should not allow invalid time range", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime - 100;
      await expect(
        presale.createRound(
          0,
          startTime,
          endTime,
          PRICE,
          ROUND_TOKENS,
          MIN_PURCHASE,
          MAX_PURCHASE,
          false
        )
      ).to.be.revertedWith("Presale: invalid time range");
    });
    it("Should not allow zero price", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      await expect(
        presale.createRound(
          0,
          startTime,
          endTime,
          0,
          ROUND_TOKENS,
          MIN_PURCHASE,
          MAX_PURCHASE,
          false
        )
      ).to.be.revertedWith("Presale: price is zero");
    });
    it("Should not allow max purchase less than min purchase", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      await expect(
        presale.createRound(
          0,
          startTime,
          endTime,
          PRICE,
          ROUND_TOKENS,
          MIN_PURCHASE,
          MIN_PURCHASE - 1n,
          false
        )
      ).to.be.revertedWith("Presale: max purchase less than min");
    });
  });
  describe("Round Management", function () {
    let roundId;
    let startTime;
    let endTime;
    beforeEach(async function () {
      startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      roundId = 0;
    });
    it("Should allow owner to start a round", async function () {
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      const tx = await presale.startRound(roundId);
      const receipt = await tx.wait();
      const roundStartedEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "RoundStarted"
      );
      expect(roundStartedEvent).to.not.be.undefined;
      const roundInfo = await presale.getRoundInfo(roundId);
      expect(roundInfo.active).to.equal(true);
    });
    it("Should not allow starting round before start time", async function () {
      await expect(
        presale.startRound(roundId)
      ).to.be.revertedWith("Presale: round not started yet");
    });
    it("Should not allow starting round after end time", async function () {
      await ethers.provider.send("evm_increaseTime", [Number(endTime - startTime) + 100]);
      await ethers.provider.send("evm_mine", []);
      await expect(
        presale.startRound(roundId)
      ).to.be.revertedWith("Presale: round already ended");
    });
    it("Should allow owner to end a round", async function () {
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(roundId);
      const tx = await presale.endRound(roundId);
      const receipt = await tx.wait();
      const roundEndedEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "RoundEnded"
      );
      expect(roundEndedEvent).to.not.be.undefined;
      const roundInfo = await presale.getRoundInfo(roundId);
      expect(roundInfo.active).to.equal(false);
    });
  });
  describe("Token Purchase", function () {
    let roundId;
    let startTime;
    let endTime;
    beforeEach(async function () {
      startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      roundId = 0;
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(roundId);
    });
    it("Should allow users to buy tokens", async function () {
      const balanceBefore = await token.balanceOf(buyer1.address);
      const expectedTokens = (PURCHASE_AMOUNT * ethers.parseEther("1")) / PRICE;
      const tx = await presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });
      const receipt = await tx.wait();
      const purchaseEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "Purchase"
      );
      expect(purchaseEvent).to.not.be.undefined;
      const parsedEvent = presale.interface.parseLog(purchaseEvent);
      expect(parsedEvent.args.buyer).to.equal(buyer1.address);
      expect(parsedEvent.args.roundId).to.equal(roundId);
      expect(await token.balanceOf(buyer1.address)).to.equal(balanceBefore + expectedTokens);
    });
    it("Should not allow purchase below minimum", async function () {
      const amountBelowMin = MIN_PURCHASE - ethers.parseEther("0.01");
      await expect(
        presale.connect(buyer1).buyTokens(roundId, amountBelowMin, {
          value: amountBelowMin
        })
      ).to.be.revertedWith("Presale: amount below minimum");
    });
    it("Should not allow purchase above maximum", async function () {
      const amountAboveMax = MAX_PURCHASE + ethers.parseEther("0.01");
      await expect(
        presale.connect(buyer1).buyTokens(roundId, amountAboveMax, {
          value: amountAboveMax
        })
      ).to.be.revertedWith("Presale: amount above maximum");
    });
    it("Should not allow purchase when round is not active", async function () {
      await presale.endRound(roundId);
      await expect(
        presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
          value: PURCHASE_AMOUNT
        })
      ).to.be.revertedWith("Presale: round not active");
    });
    it("Should not allow purchase before round starts", async function () {

      const futureStart = (await ethers.provider.getBlock("latest")).timestamp + 1000;
      const futureEnd = futureStart + 86400;
      await presale.createRound(
        1,
        futureStart,
        futureEnd,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      await expect(
        presale.connect(buyer1).buyTokens(1, PURCHASE_AMOUNT, {
          value: PURCHASE_AMOUNT
        })
      ).to.be.revertedWith("Presale: round not active");
    });
    it("Should not allow purchase after round ends", async function () {
      await ethers.provider.send("evm_increaseTime", [Number(endTime - startTime) + 100]);
      await ethers.provider.send("evm_mine", []);
      await expect(
        presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
          value: PURCHASE_AMOUNT
        })
      ).to.be.revertedWith("Presale: round ended");
    });
    it("Should track user purchases correctly", async function () {
      await presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });
      const userInfo = await presale.getUserPurchaseInfo(buyer1.address, roundId);
      expect(userInfo.tokensPurchased).to.be.gt(0);
      expect(userInfo.amountSpent).to.equal(PURCHASE_AMOUNT);
    });
    it("Should enforce max purchase limit across multiple purchases", async function () {
      const firstPurchase = MAX_PURCHASE / 2n;
      await presale.connect(buyer1).buyTokens(roundId, firstPurchase, {
        value: firstPurchase
      });
      const remainingLimit = MAX_PURCHASE - firstPurchase;
      await presale.connect(buyer1).buyTokens(roundId, remainingLimit, {
        value: remainingLimit
      });
      await expect(
        presale.connect(buyer1).buyTokens(roundId, MIN_PURCHASE, {
          value: MIN_PURCHASE
        })
      ).to.be.revertedWith("Presale: exceeds max purchase limit");
    });
  });
  describe("Whitelist", function () {
    let roundId;
    let startTime;
    let endTime;
    beforeEach(async function () {
      startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        true
      );
      roundId = 0;
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(roundId);
    });
    it("Should not allow purchase without whitelist", async function () {
      await expect(
        presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
          value: PURCHASE_AMOUNT
        })
      ).to.be.revertedWith("Presale: not whitelisted");
    });
    it("Should allow purchase after whitelisting", async function () {
      await presale.updateWhitelist(roundId, [buyer1.address], true);
      await presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });
      const userInfo = await presale.getUserPurchaseInfo(buyer1.address, roundId);
      expect(userInfo.tokensPurchased).to.be.gt(0);
    });
    it("Should allow owner to update whitelist for multiple users", async function () {
      await presale.updateWhitelist(
        roundId,
        [buyer1.address, buyer2.address, buyer3.address],
        true
      );
      expect(await presale.whitelist(roundId, buyer1.address)).to.equal(true);
      expect(await presale.whitelist(roundId, buyer2.address)).to.equal(true);
      expect(await presale.whitelist(roundId, buyer3.address)).to.equal(true);
    });
    it("Should allow owner to remove from whitelist", async function () {
      await presale.updateWhitelist(roundId, [buyer1.address], true);
      await presale.updateWhitelist(roundId, [buyer1.address], false);
      expect(await presale.whitelist(roundId, buyer1.address)).to.equal(false);
    });
  });
  // H-02 & M-01: Refund Mechanism Tests (Pull Pattern)
  describe("Refund - Pull Pattern (H-02, M-01)", function () {
    let roundId;
    let startTime;
    let endTime;
    beforeEach(async function () {
      startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      roundId = 0;
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(roundId);
      await presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });
    });

    it("Should allow owner to mark purchase as refundable", async function () {
      const userInfoBefore = await presale.getUserPurchaseInfo(
        buyer1.address,
        roundId
      );
      expect(userInfoBefore.tokensPurchased).to.be.gt(0);
      expect(userInfoBefore.amountSpent).to.be.gt(0);

      const roundInfoBefore = await presale.getRoundInfo(roundId);
      const soldTokensBefore = roundInfoBefore.soldTokens;
      const raisedAmountBefore = roundInfoBefore.raisedAmount;

      // Owner marks as refundable
      const tx = await presale.refund(roundId, buyer1.address);
      const receipt = await tx.wait();

      // Check RefundAvailable event
      const refundAvailableEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "RefundAvailable"
      );
      expect(refundAvailableEvent).to.not.be.undefined;

      // Check refundable amounts
      const [refundableTokens, refundableAmount] = await presale.getRefundableAmount(
        buyer1.address,
        roundId
      );
      expect(refundableTokens).to.equal(userInfoBefore.tokensPurchased);
      expect(refundableAmount).to.equal(userInfoBefore.amountSpent);

      // User purchases should be cleared
      const userInfoAfter = await presale.getUserPurchaseInfo(
        buyer1.address,
        roundId
      );
      expect(userInfoAfter.tokensPurchased).to.equal(0);
      expect(userInfoAfter.amountSpent).to.equal(0);

      // Round statistics should be updated
      const roundInfoAfter = await presale.getRoundInfo(roundId);
      expect(roundInfoAfter.soldTokens).to.equal(soldTokensBefore - userInfoBefore.tokensPurchased);
      expect(roundInfoAfter.raisedAmount).to.equal(raisedAmountBefore - userInfoBefore.amountSpent);
    });

    it("Should allow user to claim refund after approving tokens", async function () {
      // Owner marks as refundable
      await presale.refund(roundId, buyer1.address);
      
      const [refundableTokens, refundableAmount] = await presale.getRefundableAmount(
        buyer1.address,
        roundId
      );

      // User must approve tokens first
      await token.connect(buyer1).approve(await presale.getAddress(), refundableTokens);

      const buyerTokensBefore = await token.balanceOf(buyer1.address);
      const buyerBalanceBefore = await ethers.provider.getBalance(buyer1.address);
      const contractTokensBefore = await token.balanceOf(await presale.getAddress());

      // User claims refund
      const tx = await presale.connect(buyer1).claimRefund(roundId);
      const receipt = await tx.wait();

      // Check Refund event
      const refundEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "Refund"
      );
      expect(refundEvent).to.not.be.undefined;

      // Tokens should be returned to contract
      const buyerTokensAfter = await token.balanceOf(buyer1.address);
      const buyerBalanceAfter = await ethers.provider.getBalance(buyer1.address);
      const contractTokensAfter = await token.balanceOf(await presale.getAddress());

      expect(buyerTokensAfter).to.equal(buyerTokensBefore - refundableTokens);
      expect(buyerBalanceAfter).to.be.closeTo(
        buyerBalanceBefore + refundableAmount,
        ethers.parseEther("0.001")
      );
      expect(contractTokensAfter).to.equal(contractTokensBefore + refundableTokens);

      // Refundable amounts should be cleared
      const [tokens, amount] = await presale.getRefundableAmount(
        buyer1.address,
        roundId
      );
      expect(tokens).to.equal(0);
      expect(amount).to.equal(0);
    });

    it("Should not allow claimRefund without token approval", async function () {
      // Owner marks as refundable
      await presale.refund(roundId, buyer1.address);

      // Try to claim without approval
      await expect(
        presale.connect(buyer1).claimRefund(roundId)
      ).to.be.reverted;
    });

    it("Should not allow claimRefund when no refund available", async function () {
      await expect(
        presale.connect(buyer1).claimRefund(roundId)
      ).to.be.revertedWith("Presale: no refund available");
    });

    it("Should allow multiple refunds for one user across different rounds", async function () {
      // Create second round
      const startTime2 = endTime + 100;
      const endTime2 = startTime2 + 86400;
      await presale.createRound(
        1,
        startTime2,
        endTime2,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      await ethers.provider.send("evm_increaseTime", [endTime - (await ethers.provider.getBlock("latest")).timestamp + 150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(1);
      
      await presale.connect(buyer1).buyTokens(1, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });

      // Mark both as refundable
      await presale.refund(roundId, buyer1.address);
      await presale.refund(1, buyer1.address);

      const [tokens1, amount1] = await presale.getRefundableAmount(buyer1.address, roundId);
      const [tokens2, amount2] = await presale.getRefundableAmount(buyer1.address, 1);

      expect(tokens1).to.be.gt(0);
      expect(tokens2).to.be.gt(0);

      // Approve and claim both
      await token.connect(buyer1).approve(await presale.getAddress(), tokens1 + tokens2);
      
      await presale.connect(buyer1).claimRefund(roundId);
      await presale.connect(buyer1).claimRefund(1);

      const [tokensAfter1] = await presale.getRefundableAmount(buyer1.address, roundId);
      const [tokensAfter2] = await presale.getRefundableAmount(buyer1.address, 1);

      expect(tokensAfter1).to.equal(0);
      expect(tokensAfter2).to.equal(0);
    });

    it("Should update round statistics correctly after refund (M-01)", async function () {
      // Buy more tokens
      await presale.connect(buyer2).buyTokens(roundId, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });

      const roundInfoBefore = await presale.getRoundInfo(roundId);
      const soldTokensBefore = roundInfoBefore.soldTokens;
      const raisedAmountBefore = roundInfoBefore.raisedAmount;

      // Refund buyer1
      await presale.refund(roundId, buyer1.address);

      const roundInfoAfter = await presale.getRoundInfo(roundId);
      const userInfo = await presale.getUserPurchaseInfo(buyer1.address, roundId);

      // Statistics should be reduced
      expect(roundInfoAfter.soldTokens).to.be.lt(soldTokensBefore);
      expect(roundInfoAfter.raisedAmount).to.be.lt(raisedAmountBefore);

      // Buyer2 should still have purchase
      const buyer2Info = await presale.getUserPurchaseInfo(buyer2.address, roundId);
      expect(buyer2Info.tokensPurchased).to.be.gt(0);
    });

    it("Should allow purchasing again after refund in same round", async function () {
      const roundInfoBefore = await presale.getRoundInfo(roundId);
      const availableTokensBefore = roundInfoBefore.availableTokens;

      // Refund
      await presale.refund(roundId, buyer1.address);

      const roundInfoAfter = await presale.getRoundInfo(roundId);
      const availableTokensAfter = roundInfoAfter.availableTokens;

      // Available tokens should increase after refund
      expect(availableTokensAfter).to.be.gt(availableTokensBefore);

      // Can buy again
      await presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT / 2n, {
        value: PURCHASE_AMOUNT / 2n
      });

      const userInfo = await presale.getUserPurchaseInfo(buyer1.address, roundId);
      expect(userInfo.tokensPurchased).to.be.gt(0);
    });

    it("Should prevent underflow when refunding (M-01)", async function () {
      // Try to refund twice
      await presale.refund(roundId, buyer1.address);

      // Second refund should fail
      await expect(
        presale.refund(roundId, buyer1.address)
      ).to.be.revertedWith("Presale: no purchase to refund");
    });

    it("Should correctly handle getRefundableAmount for non-existent refund", async function () {
      const [tokens, amount] = await presale.getRefundableAmount(
        buyer2.address,
        roundId
      );
      expect(tokens).to.equal(0);
      expect(amount).to.equal(0);
    });
  });
  describe("Funds Withdrawal", function () {
    let roundId;
    let startTime;
    let endTime;
    beforeEach(async function () {
      startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      roundId = 0;
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(roundId);
      await presale.connect(buyer1).buyTokens(roundId, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });
    });
    it("Should allow owner to withdraw funds", async function () {
      const contractBalance = await presale.getContractBalance();
      const ownerBalanceBefore = await ethers.provider.getBalance(owner.address);
      const tx = await presale.withdrawFunds(owner.address, contractBalance);
      const receipt = await tx.wait();
      const withdrawnEvent = receipt.logs.find(
        log => presale.interface.parseLog(log)?.name === "FundsWithdrawn"
      );
      expect(withdrawnEvent).to.not.be.undefined;
      expect(await presale.getContractBalance()).to.equal(0);
    });
    it("Should not allow non-owner to withdraw funds", async function () {
      await expect(
        presale.connect(buyer1).withdrawFunds(buyer1.address, PURCHASE_AMOUNT)
      ).to.be.revertedWithCustomError(presale, "OwnableUnauthorizedAccount");
    });
  });
  describe("Round Types", function () {
    it("Should support Private Round", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        true
      );
      const roundInfo = await presale.getRoundInfo(0);
      expect(roundInfo.roundType).to.equal(0);
    });
    it("Should support Presale", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      await presale.createRound(
        1,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      const roundInfo = await presale.getRoundInfo(0);
      expect(roundInfo.roundType).to.equal(1);
    });
    it("Should support IDO", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      await presale.createRound(
        2,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      const roundInfo = await presale.getRoundInfo(0);
      expect(roundInfo.roundType).to.equal(2);
    });
  });
  describe("Edge Cases", function () {
    it("Should handle multiple rounds", async function () {
      const startTime1 = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime1 = startTime1 + 86400;
      await presale.createRound(
        0,
        startTime1,
        endTime1,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      const startTime2 = endTime1 + 100;
      const endTime2 = startTime2 + 86400;
      await presale.createRound(
        1,
        startTime2,
        endTime2,
        PRICE * 2n,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      expect(await presale.roundsCount()).to.equal(2);
    });
    it("Should correctly calculate available tokens", async function () {
      const startTime = (await ethers.provider.getBlock("latest")).timestamp + 100;
      const endTime = startTime + 86400;
      await presale.createRound(
        0,
        startTime,
        endTime,
        PRICE,
        ROUND_TOKENS,
        MIN_PURCHASE,
        MAX_PURCHASE,
        false
      );
      await ethers.provider.send("evm_increaseTime", [150]);
      await ethers.provider.send("evm_mine", []);
      await presale.startRound(0);
      const roundInfoBefore = await presale.getRoundInfo(0);
      expect(roundInfoBefore.availableTokens).to.equal(ROUND_TOKENS);
      await presale.connect(buyer1).buyTokens(0, PURCHASE_AMOUNT, {
        value: PURCHASE_AMOUNT
      });
      const roundInfoAfter = await presale.getRoundInfo(0);
      expect(roundInfoAfter.availableTokens).to.be.lt(ROUND_TOKENS);
    });
  });
});
