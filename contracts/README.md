# Mimiqo contracts

Solidity for the Mimiqo protocol. Tests live in `test/Echoes.t.sol`.

```bash
forge test --root contracts
```

Deploy only through `node script/deploy-testnet.mjs` at the repository root. That script refuses every chain except Elysium testnet 99801.

A holder with at least $50 of $MIMQ calls `Bay.activate()` to mint their soulbound Mimiq. `spawn(holder)` remains an operator recovery path. The engine does not auto-spawn on `$MIMQ` transfers.

The human guide is the root `README.md`. The map of the system is `docs/ARCHITECTURE.md`.
