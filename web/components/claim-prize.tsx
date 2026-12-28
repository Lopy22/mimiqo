"use client";

import { useEffect, useState } from "react";
import { createPublicClient, createWalletClient, custom, formatEther, http, type Address } from "viem";

const distAbi = [
  {
    type: "function",
    name: "pendingPrizes",
    stateMutability: "view",
    inputs: [{ name: "holder", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  { type: "function", name: "claimPendingPrize", stateMutability: "nonpayable", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

type Ethereum = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

export function ClaimPrize() {
  const [account, setAccount] = useState<Address | null>(null);
  const [pending, setPending] = useState(0n);
  const [distributor, setDistributor] = useState<Address | null>(null);
  const [rpcUrl, setRpcUrl] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stop = false;
    async function load() {
      const response = await fetch("/api/contracts", { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as { rpcUrl?: string; contracts?: { distributor?: Address } };
      if (stop) return;
      setRpcUrl(payload.rpcUrl ?? "");
      setDistributor(payload.contracts?.distributor ?? null);
      const ethereum = (window as Window & { ethereum?: Ethereum }).ethereum;
      if (!ethereum) return;
      const accounts = (await ethereum.request({ method: "eth_accounts" })) as Address[];
      if (!stop && accounts[0]) setAccount(accounts[0]);
    }
    void load();
    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    if (!account || !distributor || !rpcUrl) {
      setPending(0n);
      return;
    }
    let stop = false;
    const client = createPublicClient({ transport: http(rpcUrl) });
    void client
      .readContract({ address: distributor, abi: distAbi, functionName: "pendingPrizes", args: [account] })
      .then((value) => {
        if (!stop) setPending(value);
      })
      .catch(() => {
        if (!stop) setPending(0n);
      });
    return () => {
      stop = true;
    };
  }, [account, distributor, rpcUrl]);

  async function connect() {
    const ethereum = (window as Window & { ethereum?: Ethereum }).ethereum;
    if (!ethereum) {
      setMessage("Connect a wallet in this browser to see a pending prize.");
      return;
    }
    const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as Address[];
    setAccount(accounts[0] ?? null);
  }

  async function claim() {
    const ethereum = (window as Window & { ethereum?: Ethereum }).ethereum;
    if (!ethereum || !account || !distributor) return;
    setBusy(true);
    setMessage("");
    try {
      const wallet = createWalletClient({ account, transport: custom(ethereum) });
      const hash = await wallet.writeContract({
        address: distributor,
        abi: distAbi,
        functionName: "claimPendingPrize",
        chain: null,
        account,
      });
      setMessage(`Claim sent. Waiting for confirmation…`);
      const client = createPublicClient({ transport: http(rpcUrl) });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") {
        setMessage("The claim did not confirm. The pending prize is still shown.");
        return;
      }
      setMessage(`Claim confirmed. ${hash}`);
      setPending(0n);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The claim did not go through.");
    } finally {
      setBusy(false);
    }
  }

  if (!account) {
    return (
      <section className="panel-block claim-prize">
        <h2>Pending prize</h2>
        <p>If a daily prize could not be sent straight to your wallet, connect that wallet to claim it.</p>
        <button className="btn btn-ghost" type="button" onClick={() => void connect()}>Connect wallet</button>
      </section>
    );
  }

  if (pending === 0n) return null;

  return (
    <section className="panel-block claim-prize">
      <h2>Claim pending prize</h2>
      <p>
        {formatEther(pending)} ETH is waiting for this wallet. The daily prize pays your personal wallet. If that send failed, claim it here.
      </p>
      <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void claim()}>
        {busy ? "Claiming…" : "Claim Pending Prize"}
      </button>
      {message ? <p className="lede-sm">{message}</p> : null}
    </section>
  );
}
