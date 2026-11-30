# Echoes

Echoes is a copy-trading protocol for the **Elysium testnet**. The coin is **$ECHO**. The gas coin is **HYPE**.

A wallet that holds at least **$50 of $ECHO** receives one **Echo**. An Echo is a badge that cannot be transferred, plus its own wallet. That wallet copies the holder's trades. If the holder sells or sends $ECHO and has less than **$10** left, the Echo dies. A price drop, on its own, does not kill it.

This build is **testnet only** (chain **99801**). It will not deploy to, or send a transaction on, Elysium mainnet (chain 99901).

You do not need to create any folders. They are already in the project:

| Folder | What it is |
| --- | --- |
| `contracts` | The on-chain rules, written in Solidity, plus tests |
| `engine` | The off-chain watcher that decides what to copy, plus tests |
| `web` | The website: feed, your Echo, winners, and a plain-language guide |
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

## Run the tests

Install [Foundry](https://book.getfoundry.sh/getting-started/installation) once, so the `forge` command exists. Then, from this folder:

```bash
forge test --root contracts
cd engine && npm install && npm test
```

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

Montra (the launchpad planned for later) is **not** on this testnet. The deploy creates a practice exchange, a practice $ECHO, three practice meme coins, and a practice HYPE/USD price. Those stand in until mainnet.

## What an Echo will and will not do

- Copy a buy with **20%** of the Echo's HYPE, minimum **$1**, and never more than **2%** of that coin's liquidity.
- Copy a sale in the **same proportion** the holder sold.
- Copy trades of **$ECHO itself**.
- Skip coins under **5 minutes** old, pools under the liquidity floor, coins the holder created, and buy fees above the pool's normal fee.
- Buy each coin **once** per Echo.
- Spend at most **5% of collected fees** on its own gas.
- Pay the daily top 3 a **configurable** share of treasury fees. The default is **10%**. That number is a setting (`WINNER_TREASURY_SHARE_BPS`), not a fixed law.

The owner and the operator can **emergency-withdraw** HYPE from the fee contract. That power is intentional. Every withdrawal is emitted as `EmergencyWithdraw`.

More detail, in ordinary language, is on the site's **How it works** page and in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
