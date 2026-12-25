import { type Address, type PublicClient, type WalletClient, zeroAddress } from "viem";
import type { Addresses } from "./addresses.js";
import type { ActivateChain } from "./activate.js";
import type { Mutex } from "./mutex.js";

const bayActivateAbi = [
  { type: "function", name: "walletOf", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "address" }] },
  { type: "function", name: "activateFor", stateMutability: "nonpayable", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "address" }] },
] as const;

export function createActivateChain(input: {
  client: PublicClient;
  wallet: WalletClient | null;
  addresses: Addresses;
  refresh: () => Promise<void>;
  mutex: Mutex;
}): ActivateChain {
  return {
    async walletOf(holder) {
      return input.client.readContract({
        address: input.addresses.bay,
        abi: bayActivateAbi,
        functionName: "walletOf",
        args: [holder],
      });
    },
    async simulateActivateFor(holder) {
      const account = input.wallet?.account;
      if (!account) throw new Error("operator");
      await input.client.simulateContract({
        account,
        address: input.addresses.bay,
        abi: bayActivateAbi,
        functionName: "activateFor",
        args: [holder],
      });
    },
    async sendActivateFor(holder) {
      const wallet = input.wallet;
      const account = wallet?.account;
      if (!wallet || !account) throw new Error("operator");
      return input.mutex.runExclusive(async () => {
        const hash = await wallet.writeContract({
          account,
          chain: wallet.chain,
          address: input.addresses.bay,
          abi: bayActivateAbi,
          functionName: "activateFor",
          args: [holder],
        });
        const receipt = await input.client.waitForTransactionReceipt({ hash, confirmations: 1, timeout: 90_000 });
        if (receipt.status !== "success") throw new Error("activate reverted");
        const mimiqWallet = await input.client.readContract({
          address: input.addresses.bay,
          abi: bayActivateAbi,
          functionName: "walletOf",
          args: [holder],
        });
        if (!mimiqWallet || mimiqWallet === zeroAddress) throw new Error("activate missing wallet");
        return { txHash: hash, mimiqWallet };
      });
    },
    refresh: () => input.mutex.runExclusive(input.refresh),
  };
}

export type { Address };
