# Mimiqo

Mimiqo is a copy-trading protocol. The coin is **$MIMIQ**. The same codebase runs on Ink and Elysium by selecting a chain profile.

A wallet that holds at least **$50 of $MIMIQ** can activate one **Mimiq** on [mimiqo.xyz](https://mimiqo.xyz). Buying or receiving $MIMIQ does **not** mint a Mimiq by itself. The holder pastes that wallet address on `/me` and clicks **Activate Mimiq**. No wallet connection is needed. A Mimiq is a badge that cannot be transferred, plus its own wallet. That wallet copies the holder's trades. If the holder sells or sends $MIMIQ and has less than **$10** left, the Mimiq dies. A price drop, on its own, does not kill it. After death, the same wallet can activate a new life once it holds $50 again.

## Chain profiles

Set `CHAIN_PROFILE` (or `CHAIN_ID`) before deploy, engine, or website commands.

| Profile | Chain | Native coin | Default? |
| --- | --- | --- | --- |
| `ink-sepolia` | Ink Sepolia `763373` | ETH | Yes. Upcoming testnet. |
| `ink` | Ink `57073` | ETH | Mainnet. Blocked unless `ALLOW_MAINNET=1`. |
| `elysium-testnet` | Elysium Testnet `99801` | HYPE | Previous demo. `deployments/99801.json` still works. |
| `elysium` | Elysium `99901` | HYPE | Mainnet. Blocked unless `ALLOW_MAINNET=1`. |

Ink Sepolia RPC: `https://rpc-gel-sepolia.inkonchain.com`  
Ink Sepolia explorer: `https://explorer-sepolia.inkonchain.com`

Ink mainnet `$MIMIQ` is planned to launch on [Hookit](https://www.hookit.fun/) (Uniswap V4 hooks). PoolManager `0x360e68faccca8ca495c1b759fd9eee466db9fb32` and Universal Router `0x112908dac86e20e7241b0927479ea3bf935d1fa0` are recorded as reference. Hookit contract addresses are not hardcoded here. The Hookit fee plan is **1% base + 2% Fixed Hook Tax = 3% total**, with 100% Hook to Creator and Buyback Vesting off, so **2.6% of swap volume in ETH** reaches FeeEscrow from day 1.

You do not need to create any folders. They are already in the project:

| Folder | What it is |
| --- | --- |
| `chains` | The four chain profiles |
| `contracts` | The on-chain rules, written in Solidity, plus tests |
| `engine` | The off-chain watcher that decides what to copy, plus tests |
| `web` | The website: feed, your Mimiq, winners, and a plain-language guide |
| `docs` | A map of how the pieces talk to each other |

## See the website

From this folder:

```bash
cd web
npm install
npm run dev
```

Then open [http://127.0.0.1:43123](http://127.0.0.1:43123).

The site opens on a **sample day**, so you can read every kind of decision before anything is deployed. It says so on the page. Copy and the network switch follow `CHAIN_PROFILE` / `NEXT_PUBLIC_CHAIN_PROFILE` (default `ink-sepolia`, so the sample day talks about ETH).

To preview the Elysium wording:

```bash
CHAIN_PROFILE=elysium-testnet NEXT_PUBLIC_CHAIN_PROFILE=elysium-testnet npm run dev
```

## Sigils

Each Mimiq is drawn as a mask from the wallet seed. The picture files in `web/public/sigils/` are the metals: bronze, silver, gold, platinum, diamond, legend, and the cracked stone used once a Mimiq is retired. That folder is already there. You do not need to add a folder to see the site.

## Run the tests

Install [Foundry](https://book.getfoundry.sh/getting-started/installation) once, so the `forge` command exists. Then, from this folder:

```bash
forge test --root contracts
cd engine && npm install && npm test
```

## Run the engine

From this folder, after `deployments/<chainId>.json` exists:

```bash
cd engine && npm install && cd ..
# .env holds DEPLOYER_PRIVATE_KEY and a different OPERATOR_PRIVATE_KEY. Do not commit .env.
CHAIN_PROFILE=ink-sepolia ENGINE_EXECUTE=0 npm run start --prefix engine
```

`ENGINE_EXECUTE=0` only watches. Set `ENGINE_EXECUTE=1` when the operator key is funded and `scripts/set-operator.mjs` has been run with `BROADCAST=1`. The process listens on `ENGINE_PORT` (default 8787). The site uses that feed when it can, and otherwise stays on the labeled sample day. The engine refuses to start if the RPC chain id does not match the profile, and it refuses mainnet unless `ALLOW_MAINNET=1`.

To deepen the practice pools later, from this folder:

```bash
CHAIN_PROFILE=ink-sepolia node scripts/deepen-pools.mjs
BROADCAST=1 CHAIN_PROFILE=ink-sepolia node scripts/deepen-pools.mjs
```

The first command only prints the plan. The copy floor stays the profile floor (0.0005 ETH on Ink Sepolia, 1 HYPE on Elysium Testnet).

## Deploy to a testnet

The deploy script stops **before sending any transaction** unless both of these are true:

1. `MIMIQO_TESTNET_OWNER_KEY` or `DEPLOYER_PRIVATE_KEY` is set in your environment. Copy `.env.example` to a file named `.env` on your machine and paste a **testnet-only** key there. Do not commit `.env`.
2. That key's address holds the profile's testnet native coin. The script tells you the address and how much it needs.

Ink Sepolia (default):

```bash
export CHAIN_PROFILE=ink-sepolia
export CHAIN_ID=763373
export MIMIQO_TESTNET_OWNER_KEY=0x...your-testnet-key...
node script/deploy-testnet.mjs
```

That deploy seeds five practice pools at 0.001 ETH each, about 0.005 ETH in total, plus about 0.003 ETH of L2 gas, so the full run stays inside about 0.008 ETH. The practice oracle prices ETH at $3,000, so $50 activation and $10 death still work. The 0.001 ETH pools sit above the 0.0005 ETH floor. Because 2% of a 0.001 ETH pool is only about $0.06, Ink Sepolia uses a $0.05 practice copy minimum so a small test copy can fill without huge slippage.

Elysium Testnet:

```bash
export CHAIN_PROFILE=elysium-testnet
export DEPLOYER_PRIVATE_KEY=0x...your-testnet-key...
node script/deploy-testnet.mjs
```

That keeps the previous 0.2 HYPE seed defaults and writes `deployments/99801.json`.

The deploy creates a practice exchange, a practice $MIMIQ, three practice meme coins, and a practice native/USD price. Those stand in until mainnet.

## What a Mimiq will and will not do

- Copy a buy with **20%** of the Mimiq's native coin (ETH on Ink, HYPE on Elysium), minimum **$1**, and never more than **2%** of that coin's liquidity.
- Copy a sale in the **same proportion** the holder sold.
- Copy trades of **$MIMIQ itself**.
- Skip coins under **5 minutes** old, pools under the liquidity floor, coins the holder created, and buy fees above the pool's normal fee.
- Buy each coin **once** per Mimiq.
- Spend at most **5% of collected fees** on its own gas.
- Pay the daily top 3 a **configurable** share of treasury fees. The engine and site default is **20%**. That number is a setting (`WINNER_TREASURY_SHARE_BPS`), not a fixed law. `Distributor.sol` itself still defaults to **1000** (10%); Ink Mainnet sets `winnerShareBps = 2000` (20%) in `DeployInkMainnet` before ownership is transferred.

The owner and the operator can **emergency-withdraw** the native coin from the fee contract. That power is intentional. Every withdrawal is emitted as `EmergencyWithdraw`.

More detail, in ordinary language, is on the site's **How it works** page and in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
