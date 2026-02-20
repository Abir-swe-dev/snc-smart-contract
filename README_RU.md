# Utility Token ERC-20

ERC-20 утилитарный токен с возможностью дополнительного выпуска (mint), сжигания (burn) и апгрейдируемостью.

## Технические характеристики

- **Сеть**: Ethereum
- **Общий объем эмиссии**: 1 миллиард токенов (1,000,000,000)
- **Стандарт**: ERC-20
- **Функции**: Mint, Burn
- **Апгрейдируемость**: Да (через UUPS паттерн)

## Функции безопасности

Контракты прошли аудит и включают следующие функции безопасности:

### Поддержка токенов с комиссией при переводе
- **Staking**: Поддерживает токены с комиссией при переводе, отслеживая фактически полученные суммы
- **Vesting**: Корректно обрабатывает токены с комиссией во всех операциях
- **Исключения из комиссий**: Механизм whitelist для исключения контрактов из комиссий при переводе

### Система наград
- **Паттерн Reward per Token**: Предотвращает ретроспективное манипулирование наградами при изменении ставок
- **Точные расчеты**: Использует проверенный паттерн расчета наград, аналогичный Synthetix/MasterChef

### Механизм возврата средств
- **Pull-паттерн**: Безопасный механизм возврата, где пользователи сами запрашивают возврат
- **Целостность статистики**: Статистика раундов корректно обновляется при возвратах

### Безопасность апгрейдов
- **Storage Gap**: Зарезервированные слоты storage для будущих апгрейдов
- **Защита инициализации**: Явные флаги для предотвращения повторной инициализации

## Структура проекта

```
utility-token-erc20/
├── contracts/                    # Смарт-контракты
│   ├── UtilityToken.sol              # Стандартная версия ERC-20 токена
│   ├── UtilityTokenUpgradeable.sol   # Апгрейдируемая версия (UUPS)
│   ├── Vesting.sol                   # Контракт вестинга и локапов
│   ├── Staking.sol                   # Контракт стейкинга с наградами
│   └── Presale.sol                   # Контракт предпродажи (Private Round, Presale, IDO)
├── scripts/                      # Скрипты для деплоя и управления
│   ├── deploy.js                     # Деплой основного токена
│   ├── deployVesting.js              # Деплой контракта вестинга
│   ├── deployStaking.js              # Деплой контракта стейкинга
│   ├── deployPresale.js              # Деплой контракта предпродажи
│   ├── deployAll.js                  # Полный деплой всех контрактов
│   ├── setupContracts.js              # Настройка взаимодействий между контрактами
│   ├── createVestingSchedule.js      # Создание вестинг-плана
│   ├── verify.js                      # Верификация контракта
│   ├── upgrade.js                    # Апгрейд контракта
│   └── interact.js                   # Взаимодействие с контрактами
├── test/                         # Тесты
│   ├── UtilityToken.test.js          # Тесты основного токена
│   ├── Vesting.test.js               # Тесты вестинга (38 тестов, включая fee-on-transfer)
│   ├── Staking.test.js               # Тесты стейкинга (включает тесты fee-on-transfer и паттерна наград)
│   ├── Presale.test.js               # Тесты предпродажи (включает тесты pull-паттерна возврата)
│   ├── Upgrade.test.js               # Тесты апгрейда и fee exempt
│   └── Integration.test.js           # Интеграционные тесты (16 тестов)
├── .env.example                 # Пример файла переменных окружения
├── hardhat.config.js            # Конфигурация Hardhat
└── package.json                 # Зависимости проекта
```


## Установка

1. Установите зависимости:
```bash
npm install
```

2. Настройте переменные окружения:
```bash
# Скопируйте файл примера
cp .env.example .env

# Отредактируйте .env и заполните необходимые переменные
```

**Обязательные переменные для деплоя:**
- `PRIVATE_KEY` - ваш приватный ключ для деплоя (без префикса 0x)
- `SEPOLIA_RPC_URL` или `MAINNET_RPC_URL` - RPC URL от провайдера (Infura, Alchemy и т.д.)
- `ETHERSCAN_API_KEY` - API ключ для верификации контрактов на Etherscan

**Опциональные переменные:**
- `INITIAL_SUPPLY` - начальный supply токена (по умолчанию: 1000000000)
- `REWARD_RATE` - процент наград в стейкинге (по умолчанию: 1000 = 10%)
- `LOCK_PERIOD` - период блокировки в стейкинге в секундах (по умолчанию: 2592000 = 30 дней)
- `EARLY_WITHDRAW_PENALTY` - штраф за досрочный вывод (по умолчанию: 500 = 5%)
- И другие (см. `.env.example` для полного списка с описаниями)


## Компиляция

```bash
npm run compile
```

## Тестирование


**Запуск всех тестов:**
```bash
npm test
```

**Текущий статус тестов:** 189 тестов проходят

**Запуск тестов с покрытием:**
```bash
npm run test:coverage
```

**Запуск отдельных тестовых файлов:**
```bash
# Тесты основного токена
npm test -- test/UtilityToken.test.js

# Тесты вестинга
npm test -- test/Vesting.test.js

# Тесты стейкинга
npm test -- test/Staking.test.js

# Тесты предпродажи
npm test -- test/Presale.test.js

# Интеграционные тесты
npm test -- test/Integration.test.js
```

## Деплой

### Быстрый старт - Полный деплой всех контрактов

**Рекомендуемый способ** - деплой всех контрактов одной командой:

```bash
# Деплой всех контрактов в Sepolia testnet
INITIAL_SUPPLY=1000000000 npm run deploy:all:sepolia

# После деплоя настройте взаимодействия между контрактами
# (замените адреса на реальные из вывода предыдущей команды)
TOKEN_ADDRESS=0x... VESTING_ADDRESS=0x... STAKING_ADDRESS=0x... PRESALE_ADDRESS=0x... \
  VESTING_AMOUNT=1000000 STAKING_AMOUNT=100000 PRESALE_AMOUNT=500000 REWARDS_AMOUNT=100000 \
  npm run setup:contracts:sepolia
```

### Деплой отдельных контрактов

#### Локальная сеть

1. Запустите локальный Hardhat node:
```bash
npm run node
```

2. В другом терминале выполните деплой:
```bash
# Основной токен
npm run deploy:local

# Или отдельные контракты
TOKEN_ADDRESS=0x... npm run deploy:vesting:local
TOKEN_ADDRESS=0x... npm run deploy:staking:local
TOKEN_ADDRESS=0x... npm run deploy:presale:local
```

#### Sepolia Testnet

```bash
# Основной токен
npm run deploy:sepolia

# С настройками
INITIAL_SUPPLY=1000000000 USE_UPGRADEABLE=false npm run deploy:sepolia

# Отдельные контракты
TOKEN_ADDRESS=0x... npm run deploy:vesting:sepolia
TOKEN_ADDRESS=0x... REWARD_RATE=1000 LOCK_PERIOD=2592000 EARLY_WITHDRAW_PENALTY=500 npm run deploy:staking:sepolia
TOKEN_ADDRESS=0x... PAYMENT_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000 npm run deploy:presale:sepolia
```

#### Mainnet

```bash
npm run deploy:mainnet
```

### Деплой апгрейдируемой версии

Установите переменную окружения перед деплоем:
```bash
USE_UPGRADEABLE=true INITIAL_SUPPLY=1000000000 npm run deploy:sepolia
```

## Верификация контрактов

После деплоя контракты можно верифицировать на Etherscan:

```bash
# Верификация основного токена
CONTRACT_ADDRESS=0x... CONSTRUCTOR_ARGS='["1000000000","0x..."]' npm run verify

# Верификация через Hardhat напрямую
npx hardhat verify --network sepolia 0x... "1000000000" "0x..."

# Верификация контракта вестинга
npx hardhat verify --network sepolia 0x... "0x..." "0x..."

# Верификация контракта стейкинга
npx hardhat verify --network sepolia 0x... "0x..." "0x..." "1000" "2592000" "500"

# Верификация контракта предпродажи
npx hardhat verify --network sepolia 0x... "0x..." "0x0000000000000000000000000000000000000000" "0x..."
```

**Примечание:** Замените `0x...` на реальные адреса контрактов и аргументы конструктора.

## Основные функции контракта

### UtilityToken - Основные функции

#### Mint (дополнительный выпуск)
Только владелец может выпускать новые токены:
```solidity
function mint(address to, uint256 amount) external onlyOwner
```

#### Burn (сжигание)
Любой держатель может сжечь свои токены:
```solidity
function burn(uint256 amount) external
```

Владелец может сжечь токены с любого адреса:
```solidity
function burnFrom(address from, uint256 amount) external onlyOwner
```

#### Transfer (перевод)
Стандартная функция ERC-20:
```solidity
function transfer(address to, uint256 amount) external returns (bool)
```

### Vesting - Функции вестинга

#### Создание вестинг-плана
```solidity
function createVestingSchedule(
    address _beneficiary,
    uint256 _totalAmount,
    uint256 _startTime,
    uint256 _duration,
    uint256 _cliff,
    bool _revocable
) external onlyOwner
```

#### Выпуск токенов
```solidity
function release(address _beneficiary, uint256 _scheduleId) external
function releaseAll(address _beneficiary) external
```

#### Отмена вестинга (только для revocable)
```solidity
function revoke(address _beneficiary, uint256 _scheduleId) external onlyOwner
```

## Апгрейд контракта

Для апгрейдируемой версии контракта:

1. Создайте новую версию контракта (например, `UtilityTokenUpgradeableV2.sol`)
2. Используйте скрипт для апгрейда:
```javascript
const { upgrades } = require("hardhat");

const UtilityTokenUpgradeableV2 = await ethers.getContractFactory("UtilityTokenUpgradeableV2");
const upgraded = await upgrades.upgradeProxy(proxyAddress, UtilityTokenUpgradeableV2);
```

## Дополнительные контракты

### Vesting - Контракт для вестинга и локапов

Контракт поддерживает:
- Линейный вестинг
- Вестинг с cliff периодом
- Отмену вестинга (revocable планы)
- Множественные вестинг-планы для одного получателя

**Деплой:**
```bash
TOKEN_ADDRESS=0x... npm run deploy:vesting:sepolia
```

**Создание вестинг-плана:**
```bash
VESTING_ADDRESS=0x... TOKEN_ADDRESS=0x... BENEFICIARY=0x... AMOUNT=1000000 START_TIME=1735689600 DURATION=31536000 CLIFF=7776000 REVOCABLE=true npx hardhat run scripts/createVestingSchedule.js --network sepolia
```

### Staking - Контракт для стейкинга

Контракт поддерживает:
- Стейкинг токенов с начислением наград
- Периоды блокировки (настраиваемые)
- Штраф за досрочный вывод (настраиваемый)
- Начисление процентов в год
- Автоматический расчет наград
- Поддержка токенов с комиссией при переводе
- Паттерн Reward per Token (предотвращает ретроспективное манипулирование)

**Деплой:**
```bash
TOKEN_ADDRESS=0x... REWARD_RATE=1000 LOCK_PERIOD=2592000 EARLY_WITHDRAW_PENALTY=500 npm run deploy:staking:sepolia
```

**Использование:**
```javascript
// Одобрить контракт
await token.approve(stakingAddress, amount);

// Застейкать токены
await staking.stake(amount);

// Получить награды
await staking.claimRewards();

// Вывести токены
await staking.unstake(amount);
```

### Presale - Контракт для предпродажи

Контракт поддерживает:
- Private Round, Presale, IDO
- Whitelist для участников
- Ограничения по суммам покупки (min/max)
- Возврат средств по pull-паттерну (безопасный механизм запроса)
- Поддержка ETH и ERC20 токенов для оплаты
- Управление несколькими раундами одновременно
- Корректное отслеживание статистики при возвратах

**Деплой:**
```bash
TOKEN_ADDRESS=0x... PAYMENT_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000 npm run deploy:presale:sepolia
```

**Создание раунда:**
```javascript
// 0 = PrivateRound, 1 = Presale, 2 = IDO
await presale.createRound(
  0, // roundType
  startTime, // Unix timestamp
  endTime, // Unix timestamp
  price, // цена в paymentToken за 1 токен
  totalTokens, // количество токенов для продажи
  minPurchase, // минимальная покупка
  maxPurchase, // максимальная покупка
  whitelistRequired // требуется ли whitelist
);

// Активация раунда
await presale.startRound(roundId);
```

**Покупка токенов:**
```javascript
// Для ETH
await presale.buyTokens(roundId, amount, { value: amount });

// Для ERC20 токена
await paymentToken.approve(presaleAddress, amount);
await presale.buyTokens(roundId, amount);
```

## Полный Деплой и Настройка

### Деплой всех контрактов

Скрипт `deployAll.js` деплоит все контракты последовательно:
- UtilityToken (основной токен)
- Vesting (контракт вестинга)
- Staking (контракт стейкинга)
- Presale (контракт предпродажи)

```bash
# Деплой с настройками по умолчанию
INITIAL_SUPPLY=1000000000 npm run deploy:all:sepolia

# Деплой с кастомными параметрами стейкинга
INITIAL_SUPPLY=1000000000 REWARD_RATE=1500 LOCK_PERIOD=7776000 EARLY_WITHDRAW_PENALTY=1000 \
  npm run deploy:all:sepolia
```

### Настройка взаимодействий

Скрипт `setupContracts.js` настраивает взаимодействия между контрактами:
- Передача токенов на контракты (Vesting, Staking, Presale)
- Одобрение контрактов для работы с токенами
- Депозит наград в стейкинг

```bash
# После деплоя всех контрактов (замените адреса на реальные)
TOKEN_ADDRESS=0x... \
VESTING_ADDRESS=0x... \
STAKING_ADDRESS=0x... \
PRESALE_ADDRESS=0x... \
VESTING_AMOUNT=1000000 \
STAKING_AMOUNT=100000 \
PRESALE_AMOUNT=500000 \
REWARDS_AMOUNT=100000 \
npm run setup:contracts:sepolia
```

## Недавние обновления безопасности

Все критические и высокоприоритетные проблемы, выявленные в аудите безопасности, были исправлены:

1. **Поддержка токенов с комиссией**: Все контракты теперь корректно обрабатывают токены с комиссией при переводе
2. **Система наград**: Реализован паттерн Reward per Token для предотвращения манипулирования
3. **Механизм возврата**: Изменен на безопасную реализацию pull-паттерна
4. **Целостность статистики**: Исправлено обновление статистики раундов при возвратах
5. **Безопасность апгрейдов**: Добавлены storage gaps и защита инициализации

Подробную информацию об исправлениях безопасности см. в `FIX_PLAN.md` и `audit_report.md`.

## Лицензия

MIT

