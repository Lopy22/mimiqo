# Mimiqo architecture

The same codebase runs on Ink and Elysium. Select a profile with `CHAIN_PROFILE` or `CHAIN_ID`.

| Profile | Chain id | Native | RPC | Explorer |
| --- | --- | --- | --- | --- |
| `ink-sepolia` (default) | 763373 | ETH | `https://rpc-gel-sepolia.inkonchain.com` | `https://explorer-sepolia.inkonchain.com` |
| `ink` | 57073 | ETH | `https://rpc-gel.inkonchain.com` | `https://explorer.inkonchain.com` |
| `elysium-testnet` | 99801 | HYPE | `https://testnet-rpc.elysium.kinetiq.xyz` | `https://testnet.elysium.kinetiq.xyz` |
| `elysium` | 99901 | HYPE | `https://rpc.elysium.kinetiq.xyz` | `https://elysium.kinetiq.xyz/explorer` |

- Testnet deploy scripts accept `ink-sepolia` (763373) and `elysium-testnet` (99801) only.
- Mainnet profiles `ink` (57073) and `elysium` (99901) stay blocked unless `ALLOW_MAINNET=1` **and** that mainnet profile is selected.
- The engine re-reads `eth_chainId` and refuses to start if it does not match the selected profile.
- Addresses live in `deployments/<chainId>.json`. Engine state lives in `engine/data/state-<chainId>.json`. Existing `deployments/99801.json` stays valid for Elysium Testnet.

Ink Sepolia uses scaled practice economics: 0.001 ETH per pool, 0.0005 ETH liquidity floor, and a $3,000 practice ETH price, so $50 activation and $10 death still work without tripping the floor. Five pools take about 0.005 ETH, plus about 0.003 ETH of L2 gas, so a full deploy stays inside about 0.008 ETH. The practice copy minimum is $0.05, because 2% of a 0.001 ETH pool is about $0.06 at the $3,000 practice price.

Ink mainnet `$MIMIQ` is planned to launch on [Hookit](https://www.hookit.fun/), a Uniswap V4 hook venue. Reference addresses, recorded and **not called**:

| Piece | Address |
| --- | --- |
| Uniswap V4 PoolManager | `0x360e68faccca8ca495c1b759fd9eee466db9fb32` |
| Universal Router | `0x112908dac86e20e7241b0927479ea3bf935d1fa0` |

Ink mainnet deploy uses `DeployInkMainnet` and an existing Hookit `$MIMIQ` address. It does not deploy a mock token or mock meme pools. `InkVenue` routes allowlisted tokens through HookitRouterV3 with a live quote and a 3% slippage cap. The engine watches those allowlisted tokens and the Hookit router. The Hookit fee claimer is off unless `HOOKIT_CLAIM=1`, reads `feeEscrow()` from `MasterLaunchHook` on every run, and defaults to `DRY_RUN`. Hookit `$MIMIQ` is planned with a 1% base fee plus a 2% Fixed Hook Tax (3% total swap fee), 100% Hook to Creator, Buyback Vesting off, so 2.6% of swap volume in ETH reaches FeeEscrow from day 1.

Elysium mainnet still has the earlier Montra reference addresses, recorded and **not called**:

| Piece | Address |
| --- | --- |
| Router | `0xc6e9a8e1a99023b67067b8a3605403b8d7b3a157` |
| Factory | `0x38d3ef3a06d18fa3286fb5deafe611be725fcd15` |
| LaunchHook | `0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec` |
| Lens | `0xb4c202910c40c3a83f6c55683460790aaec487d4` |

Testnet uses `MockVenue`. Native/USD is `IPriceOracle`. Testnet deploy uses `PoolPriceOracle` over a practice stablecoin pool. Tests also use `MockPriceOracle` when they need to move the price by hand.

`MontraFeeAdapter.claimCreatorFees(poolId)` implements `IFeeAdapter`, calls `LaunchHook.claim(poolId, adapter)` and then `Distributor.deposit()`. Tests run that against `MockLaunchHook` only. The engine's calldata builder throws if the hook is the Elysium mainnet Montra address.

```mermaid
flowchart LR
  holder[Holder wallet]
  bay[Bay]
  nft[Mimiq NFT]
  wallet[Mimiq wallet clone]
  router[Router]
  venue[Venue]
  dist[Distributor]
  engine[Engine]

  holder -->|activate on mimiqo.xyz| bay
  engine -->|kill / trade| bay
  bay -->|mint or burn| nft
  bay -->|CREATE2 clone| wallet
  engine -->|execute| wallet
  wallet -->|buy / sell, minOut| router
  router --> venue
  venue -->|fees| dist
  dist -->|claim| wallet
  bay -->|sweep on death| dist
```

## Contracts

### Mimiq NFT

Soulbound ERC-721. ERC-5192 `locked` is always true. `transferFrom`, both `safeTransferFrom` overloads, `approve`, and `setApprovalForAll` revert with `Soulbound`. The first token id is the holder address. A later life uses a different id, so its seed and mask are new. A burned id stays dead. `seedOf`, `traitsOf`, and `svgOf` are pure functions of the id. `tokenURI` is on-chain SVG, base64 JSON. Only Bay mints and burns. A wallet has at most one living Mimiq. After death, $50 and a new activation mint a new one.

### Mimiq wallet

EIP-1167 minimal proxy. The first clone's salt is the holder, so `predictWallet` matches that address. A later life gets a new clone with a different salt. The dead clone stays deployed and cannot be reinitialized, so its trades and approvals do not move to the new Mimiq.

- `execute(target, value, data)` — operator only, target must be on Bay's whitelist, and the clone must still be the living wallet.
- `approveToken` — operator only, spender must be whitelisted.
- `sweep` — Bay only. Sends the whole native balance. Used inside `kill`.
- `holder()` — the wallet the Mimiq belongs to.

The hot operator key cannot add whitelist targets. Only the owner can. Pause blocks `activate`, operator `spawn`, and `execute`. `kill` still works so a paused system can wind down.

### Bay

Factory and registry.

- `activate()` — the holder (`msg.sender`) opts in. Not paused, no living Mimiq, `holderValueUsd(msg.sender) >= $50`. Protocol contracts and Mimiq wallets cannot call it. Reentrancy-guarded.
- `spawn(holder)` — operator recovery path with the same mint rules. The engine does **not** call it. A `$MIMIQ` transfer never auto-spawns.
- `kill(holder, reason)` — operator. Does **not** read price. Sweeps the native coin, asks the distributor to recycle, burns the NFT.
- `walletOf`, `cloneOf` (same address), `echoOf` (token id, or 0).
- `setOperator`, `pause` / `unpause`.

`holderValueUsd` is balance × $MIMIQ spot in the native coin × native/USD.

### Router

`buy(token, amount, minOut)` and `sell(token, amount, minOut)` revert with `minOut` unless the quote and the fill are both at least `minOut`. `quoteBuy` / `quoteSell` are the same math the venue uses. `setVenue` lets the owner point at a different adapter later.

### Distributor

`TREASURY_BPS` is the constant **5000**. `deposit()` emits `FeesDeposited(total, toEchoes, toTreasury, liveCount)`.

Accounting is per living Mimiq (reward-per-share). `pending` and `accrue` read the claimable amount. `claim` pays the Mimiq wallet, not the caller.

`recycle` runs on death. The dead Mimiq is removed first, then its unclaimed rewards plus the swept native coin are credited to whoever is still alive. If nobody is left, that native coin joins the treasury. This is not a 50/50 deposit.

`winnerShareBps` defaults to **1000** (10% of the treasury balance) in `Distributor.sol`. Ink Mainnet sets `winnerShareBps = 2000` (20%) in `DeployInkMainnet` before ownership is transferred. It is a parameter: `setWinnerShareBps` is owner-only. `payWinners` sends an equal slice of that share to one, two, or three living holders' personal wallets. It checks Bay and the Mimiq NFT, and rejects a dead Mimiq or a zero holder. A direct push uses a gas stipend. If the holder wallet reverts, that share is credited to `pendingPrizes` and the other winners are still paid. The holder later calls `claimPendingPrize`. The Mimiq wallet stays locked: there is no holder withdraw, and Mimiq capital remains arena ammo until the death sweep.

`emergencyWithdraw(to, amount)` is callable by the owner **or** the Bay operator. It emits `EmergencyWithdraw(caller, to, amount)`. It can take treasury native coin and, if asked for more, native coin owed to Mimiqs. That insolvency is the point of the hatch. After a withdrawal that eats into Mimiq funds, later claims can revert until the shortfall is repaired.

### Practice venue

`MockVenue` is a constant-product pool. It stores `creator` and `createdAt`, a normal fee and a current buy fee, and pays fees to the distributor. Buys and sells emit `Swap`. The token emits ERC-20 `Transfer`. The engine treats a transfer as a trade only when that token was swapped, or the counterparty is the router or the venue. `tx.from` on a Uniswap v4-style swap is the router, so the holder is taken from the transfer, not from the swap sender.

## Engine

Node, TypeScript. It polls `eth_getLogs` over HTTP. A page at the node's log cap is split by block range, and queries are filtered by address.

Pure modules, all unit-tested:

| Module | Rule |
| --- | --- |
| `decisions.ts` / `sizing.ts` | 20% of the native coin, $1 minimum, 2% liquidity cap, 5 minute age, liquidity floor, creator ban, buy-fee above normal, one buy per coin, proportional sell, $MIMIQ included |
| `death.ts` | Kill only after a balance decrease that leaves value under $10. Exact $10 stays. Price-only moves stay. |
| `gas.ts` | Spend up to 5% of observed `FeesDeposited` totals. The next wei is refused. Skips do not spend gas. |
| `winners.ts` | Alive, profit, at least one trade. Sort by day trading PnL, then percent gain, then older Mimiq. CSV export. |
| `detect.ts` | Transfers plus `tx.from`. Router-originated swaps attribute to the holder. |
| `venues.ts` | Keeper calldata for the fee adapter. Refuses a chain that does not match the profile, refuses mainnet unless opted in, and refuses the Elysium mainnet Montra hook on testnet. |

Day trading PnL is realized profit on sells that day (average cost, so older bags are costed correctly) plus the mark-to-market of coins bought that day and still held. Fee claims are not profit.

The engine indexes `Spawned` events from Bay. A wallet that activates on mimiqo.xyz is tracked as a living Mimiq, its trades are watched and copied, and the $10 death rule still applies. `$MIMIQ` `Transfer` events do not spawn. Passive buyers, snipers, and bots never auto-mint, dilute the fee pool, or spend operator gas.

The process defaults to watch-only. `ENGINE_EXECUTE=1` plus `OPERATOR_PRIVATE_KEY` is required before it will send, and it re-reads `eth_chainId` and refuses a mismatch with the selected profile.

## Website

Next.js. The feed, Activate / My Mimiq, `/mimiq/<wallet>`, winners with a CSV download, and a plain-language guide. `/me` connects an injected EVM wallet, switches to the active profile, reads `$MIMIQ` balance and `Bay.holderValueUsd`, and lets a qualified holder call `Bay.activate()`. `/api/contracts` returns `chainId`, `chainName`, `nativeSymbol`, `rpcUrl`, `explorerUrl`, and the deployed addresses. With no live engine, the pages show a labeled sample day in the same sentence shape the engine writes.

## Trust

The holder activates their own Mimiq. The operator key can still spawn as a recovery path, and it can kill, trade through whitelisted targets, pause, pay winners, and emergency-withdraw. It cannot widen the whitelist or change the winner percentage. The owner can. Kill does not check price, so a bad operator can kill a Mimiq that should live. The engine is what enforces the $10 rule, and its tests lock that rule.
