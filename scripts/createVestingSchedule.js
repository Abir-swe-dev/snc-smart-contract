const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  const vestingAddress = process.env.VESTING_ADDRESS;
  const tokenAddress = process.env.TOKEN_ADDRESS;
  const beneficiary = process.env.BENEFICIARY;
  const amount = process.env.AMOUNT;
  const startTime = process.env.START_TIME;
  const duration = process.env.DURATION;
  const cliff = process.env.CLIFF || "0";
  const revocable = process.env.REVOCABLE === "true";

  if (!vestingAddress || !tokenAddress || !beneficiary || !amount || !startTime || !duration) {
    console.error("Set VESTING_ADDRESS TOKEN_ADDRESS BENEFICIARY AMOUNT START_TIME DURATION");
    process.exit(1);
  }

  console.log("Creating vesting schedule");
  console.log("Vesting", vestingAddress);
  console.log("Token", tokenAddress);
  console.log("Beneficiary", beneficiary);
  console.log("Amount", amount);
  console.log("Start time", new Date(Number(startTime) * 1000).toISOString());
  console.log("Duration", duration);
  console.log("Cliff", cliff);
  console.log("Revocable", revocable);

  const token = await ethers.getContractAt("UtilityToken", tokenAddress);
  const vesting = await ethers.getContractAt("Vesting", vestingAddress);

  const balance = await token.balanceOf(deployer.address);
  const amountWei = ethers.parseEther(amount);
  const allowance = await token.allowance(deployer.address, vestingAddress);

  console.log("Balance", ethers.formatEther(balance));
  console.log("Required", ethers.formatEther(amountWei));
  console.log("Allowance", ethers.formatEther(allowance));

  if (balance < amountWei) {
    console.error("Insufficient balance");
    process.exit(1);
  }

  if (allowance < amountWei) {
    console.log("Approving");
    const approveTx = await token.approve(vestingAddress, amountWei);
    await approveTx.wait();
  }

  console.log("Creating schedule");
  const tx = await vesting.createVestingSchedule(
    beneficiary,
    amountWei,
    startTime,
    duration,
    cliff,
    revocable
  );

  const receipt = await tx.wait();
  console.log("Transaction", receipt.hash);

  const vestingCreatedEvent = receipt.logs.find(
    log => {
      try {
        const parsed = vesting.interface.parseLog(log);
        return parsed && parsed.name === "VestingCreated";
      } catch {
        return false;
      }
    }
  );

  if (vestingCreatedEvent) {
    const parsed = vesting.interface.parseLog(vestingCreatedEvent);
    console.log("Schedule ID", parsed.args.scheduleId.toString());
    console.log("Beneficiary", parsed.args.beneficiary);
    console.log("Total amount", ethers.formatEther(parsed.args.totalAmount));
    console.log("Start time", new Date(Number(parsed.args.startTime) * 1000).toISOString());
    console.log("Duration", parsed.args.duration.toString());
    console.log("Cliff", parsed.args.cliff.toString());
    console.log("Revocable", parsed.args.revocable);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

