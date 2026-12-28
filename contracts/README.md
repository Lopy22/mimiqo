# Mimiqo contracts

Solidity for the Mimiqo protocol. Tests live in `test/Echoes.t.sol`.

```bash
forge test --root contracts
```

Testnet deploy stays `node script/deploy-testnet.mjs`. That script follows `CHAIN_PROFILE` and accepts Ink Sepolia 763373 or Elysium Testnet 99801. It refuses Ink mainnet 57073 and Elysium mainnet 99901.

Ink mainnet uses `node script/deploy-ink-mainnet.mjs`. It requires `CHAIN_PROFILE=ink`, `ALLOW_MAINNET=1`, and an existing `MIMQ_TOKEN`. The default is a dry run. It does not deploy a mock token or mock meme pools.

A holder with at least $50 of $MIMIQ calls `Bay.activate()` to mint their soulbound Mimiq. `spawn(holder)` remains an operator recovery path. The engine does not auto-spawn on `$MIMIQ` transfers.

The human guide is the root `README.md`. The map of the system is `docs/ARCHITECTURE.md`.
