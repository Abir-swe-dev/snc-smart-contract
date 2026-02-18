const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

async function main() {
  const walletsDir = path.join(__dirname, "..", "wallets");

  if (!fs.existsSync(walletsDir)) {
    fs.mkdirSync(walletsDir, { recursive: true });
  }

  const count = process.argv[2] ? parseInt(process.argv[2]) : 1;

  if (isNaN(count) || count < 1) {
    console.error("Invalid count");
    process.exit(1);
  }

  console.log(`Generating ${count} wallets`);

  const wallets = [];
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

  for (let i = 0; i < count; i++) {

    const wallet = ethers.Wallet.createRandom();

    const walletData = {
      index: i + 1,
      address: wallet.address,
      privateKey: wallet.privateKey,
      mnemonic: wallet.mnemonic?.phrase || "N/A",
      network: "Ethereum (Sepolia and Mainnet compatible)",
      createdAt: new Date().toISOString(),
    };

    wallets.push(walletData);

    const filename = `wallet_${i + 1}_${timestamp}.txt`;
    const filepath = path.join(walletsDir, filename);

    const content = `----
  КОШЕЛЕК #${i + 1}
----

Создан: ${walletData.createdAt}
Сеть: Ethereum (Sepolia & Mainnet)

----
  ПУБЛИЧНЫЙ АДРЕС (Address)
----

${wallet.address}

----
ПРИВАТНЫЙ КЛЮЧ (Private Key)
----

ВНИМАНИЕ: НИКОГДА не делитесь этим ключом!
Храните в безопасности!

${wallet.privateKey}

----
  МНЕМОНИЧЕСКАЯ ФРАЗА (Mnemonic Phrase)
----

${walletData.mnemonic}

----
  ИНФОРМАЦИЯ
----

Этот кошелек можно использовать в Sepolia testnet и Mainnet
Для Sepolia: используйте Sepolia RPC URL
Для Mainnet: используйте Mainnet RPC URL
Приватный ключ можно использовать напрямую в .env файле

----
`;

        fs.writeFileSync(filepath, content, "utf8");
        console.log(`Wallet ${i + 1}`, wallet.address);
  }

  const summaryFilename = `wallets_summary_${timestamp}.txt`;
  const summaryFilepath = path.join(walletsDir, summaryFilename);

  let summaryContent = `----
  СВОДКА КОШЕЛЬКОВ
----

Создано: ${new Date().toISOString()}
Всего кошельков: ${count}
Сеть: Ethereum (Sepolia & Mainnet compatible)

Этот файл содержит приватные ключи!
Храните в безопасности и не коммитьте в git!

----

`;

  wallets.forEach((wallet, index) => {
    summaryContent += `----
КОШЕЛЕК #${wallet.index}
----

Адрес:     ${wallet.address}
Приватный: ${wallet.privateKey}
Мнемоника: ${wallet.mnemonic}

`;

  });

  summaryContent += `----
`;

      fs.writeFileSync(summaryFilepath, summaryContent, "utf8");
      console.log(`Summary ${summaryFilename}`);

      const jsonFilename = `wallets_${timestamp}.json`;
      const jsonFilepath = path.join(walletsDir, jsonFilename);

      const jsonContent = JSON.stringify(wallets, null, 2);
      fs.writeFileSync(jsonFilepath, jsonContent, "utf8");
      console.log(`JSON ${jsonFilename}`);

      console.log(`Done ${walletsDir}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Ошибка:", error);
    process.exit(1);
  });

