# Mimiqo contracts

Solidity for the Mimiqo protocol. Tests live in `test/Echoes.t.sol`.

```bash
forge test --root contracts
```

Deploy only through `node script/deploy-testnet.mjs` at the repository root. That script refuses every chain except Elysium testnet 99801.

The human guide is the root `README.md`. The map of the system is `docs/ARCHITECTURE.md`.
