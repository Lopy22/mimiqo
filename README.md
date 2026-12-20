# Mimiqo

Mimiqo is a copy-trading protocol for the **Elysium testnet**. The coin is **$MIMQ**. The gas coin is **HYPE**.

A wallet that holds at least **$50 of $MIMQ** can activate one **Mimiq** on [mimiqo.xyz](https://mimiqo.xyz). Buying or receiving $MIMQ does **not** mint a Mimiq by itself. The holder connects that wallet and clicks **Activate Mimiq**. A Mimiq is a badge that cannot be transferred, plus its own wallet. That wallet copies the holder's trades. If the holder sells or sends $MIMQ and has less than **$10** left, the Mimiq dies. A price drop, on its own, does not kill it. After death, the same wallet can activate a new life once it holds $50 again.

This build is **testnet only** (chain **99801**). It will not deploy to, or send a transaction on, Elysium mainnet (chain 99901).

You do not need to create any folders. They are already in the project:

| Folder | What it is |
| --- | --- |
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

The site opens on a **sample day**, so you can read every kind of decision before anything is deployed. It says so on the page.

## Sigils

Each Mimiq is drawn as a mask from the wallet seed. The picture files in `web/public/sigils/` are the metals: bronze, silver, gold, platinum, diamond, legend, and the cracked stone used once a Mimiq is retired. That folder is already there. You do not need to add a folder to see the site.

## Run the tests

Install [Foundry](https://book.getfoundry.sh/getting-started/installation) once, so the `forge` command exists. Then, from this folder:

```bash
forge test --root contracts
cd engine && npm install && npm test
```

## Run the engine

From this folder, after `deployments/99801.json` exists:

```bash
cd engine && npm install && cd ..
# .env holds DEPLOYER_PRIVATE_KEY and a different OPERATOR_PRIVATE_KEY. Do not commit .env.
ENGINE_EXECUTE=0 npm run start --prefix engine
```

`ENGINE_EXECUTE=0` only watches. Set `ENGINE_EXECUTE=1` when the operator key is funded and `scripts/set-operator.mjs` has been run with `BROADCAST=1`. The process listens on `ENGINE_PORT` (default 8787). The site uses that feed when it can, and otherwise stays on the labeled sample day.

To deepen the practice pools later, from this folder:

```bash
node scripts/deepen-pools.mjs
BROADCAST=1 node scripts/deepen-pools.mjs
```

The first command only prints the plan. The copy floor stays 1 HYPE.

## Deploy to Elysium testnet

The deploy script stops **before sending any transaction** unless both of these are true:

1. `DEPLOYER_PRIVATE_KEY` is set in your environment. Copy `.env.example` to a file named `.env` on your machine and paste a **testnet-only** key there. Do not commit `.env`.
2. That key's address holds testnet HYPE on chain 99801. The script tells you the address and how much HYPE it needs (about 1.5 HYPE for the practice pools and gas).

```bash
export DEPLOYER_PRIVATE_KEY=0x...your-testnet-key...
node script/deploy-testnet.mjs
```

RPC: `https://testnet-rpc.elysium.kinetiq.xyz`
Explorer: `https://testnet.elysium.kinetiq.xyz`

Montra (the launchpad planned for later) is **not** on this testnet. The deploy creates a practice exchange, a practice $MIMQ, three practice meme coins, and a practice HYPE/USD price. Those stand in until mainnet.

## What a Mimiq will and will not do

- Copy a buy with **20%** of the Mimiq's HYPE, minimum **$1**, and never more than **2%** of that coin's liquidity.
- Copy a sale in the **same proportion** the holder sold.
- Copy trades of **$MIMQ itself**.
- Skip coins under **5 minutes** old, pools under the liquidity floor, coins the holder created, and buy fees above the pool's normal fee.
- Buy each coin **once** per Mimiq.
- Spend at most **5% of collected fees** on its own gas.
- Pay the daily top 3 a **configurable** share of treasury fees. The default is **10%**. That number is a setting (`WINNER_TREASURY_SHARE_BPS`), not a fixed law.

The owner and the operator can **emergency-withdraw** HYPE from the fee contract. That power is intentional. Every withdrawal is emitted as `EmergencyWithdraw`.

More detail, in ordinary language, is on the site's **How it works** page and in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

