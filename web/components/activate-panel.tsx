"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  formatUnits,
  http,
  type Address,
  type EIP1193Provider,
} from "viem";
import { BrokerPortrait } from "@/components/broker-portrait";
import { friendlyError } from "@/lib/activate-errors";
import {
  DEFAULT_CHAIN,
  EMPTY_CONTRACTS,
  bayAbi,
  erc20Abi,
  explorerTx,
  isZeroAddress,
  nextTokenId,
  type ChainMeta,
  type ContractBook,
} from "@/lib/chain";
import { brokerOf, callSign } from "@/lib/broker";
import { shortAddress } from "@/lib/present";

type Ethereum = EIP1193Provider & {
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
};

type Status = {
  account: Address;
  chainId: number;
  mimqBalance: bigint;
  valueUsd: bigint;
  mintUsd: bigint;
  wallet: Address;
  tokenId: bigint;
  paused: boolean;
  lives: bigint;
  predictedWallet: Address;
  symbol: string;
  decimals: number;
  baySupportsActivate: boolean;
};

type Phase = "idle" | "connecting" | "switching" | "reading" | "pending" | "success" | "error";

declare global {
  interface Window {
    ethereum?: Ethereum;
  }
}

function money(wad: bigint): string {
  const whole = wad / 10n ** 18n;
  const cents = (wad % 10n ** 18n) / 10n ** 16n;
  return `$${whole}.${cents.toString().padStart(2, "0")}`;
}

function tokens(amount: bigint, decimals: number): string {
  const text = formatUnits(amount, decimals);
  const [whole, frac = ""] = text.split(".");
  return `${Number(whole).toLocaleString("en-US")}${frac ? `.${frac.slice(0, 4)}` : ""}`;
}

async function loadChain(): Promise<ChainMeta> {
  try {
    const response = await fetch("/api/contracts", { cache: "no-store" });
    if (!response.ok) return { ...DEFAULT_CHAIN, contracts: EMPTY_CONTRACTS };
    const body = (await response.json()) as Partial<ChainMeta> & { contracts?: ContractBook };
    return {
      ...DEFAULT_CHAIN,
      ...body,
      chainIdHex: (body.chainIdHex ?? DEFAULT_CHAIN.chainIdHex) as `0x${string}`,
      contracts: body.contracts ?? EMPTY_CONTRACTS,
    };
  } catch {
    return { ...DEFAULT_CHAIN, contracts: EMPTY_CONTRACTS };
  }
}

export function ActivatePanel() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [account, setAccount] = useState<Address | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [message, setMessage] = useState("");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [chain, setChain] = useState<ChainMeta>({ ...DEFAULT_CHAIN, contracts: EMPTY_CONTRACTS });

  const ethereum = typeof window === "undefined" ? undefined : window.ethereum;
  const publicClient = useMemo(() => createPublicClient({ transport: http(chain.rpcUrl) }), [chain.rpcUrl]);

  const readStatus = useCallback(async (holder: Address, meta: ChainMeta) => {
    setPhase("reading");
    if (isZeroAddress(meta.contracts.bay) || isZeroAddress(meta.contracts.echoToken)) {
      throw new Error(`No Bay is deployed on ${meta.chainName} yet`);
    }
    const client = createPublicClient({ transport: http(meta.rpcUrl) });
    const rpcChain = await client.getChainId();
    if ((rpcChain === 57073 || rpcChain === 99901) && meta.isTestnet) throw new Error(`mainnet ${rpcChain}`);
    if (rpcChain !== meta.chainId) throw new Error(`chain ${rpcChain}`);
    let chainId = rpcChain;
    if (window.ethereum) {
      const chainHex = (await window.ethereum.request({ method: "eth_chainId" })) as string;
      chainId = Number.parseInt(chainHex, 16);
    }

    const book = meta.contracts;
    const [mimqBalance, valueUsd, wallet, tokenId, paused, lives, predictedWallet, symbol, decimals, mintUsd] = await Promise.all([
      client.readContract({ address: book.echoToken, abi: erc20Abi, functionName: "balanceOf", args: [holder] }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "holderValueUsd", args: [holder] }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "walletOf", args: [holder] }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "echoOf", args: [holder] }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "paused" }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "lives", args: [holder] }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "predictWallet", args: [holder] }),
      client.readContract({ address: book.echoToken, abi: erc20Abi, functionName: "symbol" }),
      client.readContract({ address: book.echoToken, abi: erc20Abi, functionName: "decimals" }),
      client.readContract({ address: book.bay, abi: bayAbi, functionName: "MINT_USD" }).catch(() => 50n * 10n ** 18n),
    ]);

    let baySupportsActivate = true;
    try {
      await client.simulateContract({
        account: holder,
        address: book.bay,
        abi: bayAbi,
        functionName: "activate",
      });
    } catch (error) {
      const raw = error instanceof Error ? `${error.message} ${(error as { shortMessage?: string }).shortMessage ?? ""}` : String(error);
      baySupportsActivate = /below \$50|live|paused|\bholder\b/i.test(raw);
    }

    const next: Status = {
      account: holder,
      chainId,
      mimqBalance,
      valueUsd,
      mintUsd,
      wallet,
      tokenId,
      paused,
      lives,
      predictedWallet,
      symbol,
      decimals: Number(decimals),
      baySupportsActivate,
    };
    setStatus(next);
    setPhase("idle");
    return next;
  }, []);

  const refresh = useCallback(async (holder?: Address | null) => {
    const who = holder ?? account;
    if (!who) return;
    try {
      const meta = await loadChain();
      setChain(meta);
      await readStatus(who, meta);
      setMessage("");
    } catch (error) {
      setPhase("error");
      setMessage(friendlyError(error, chain));
    }
  }, [account, chain, readStatus]);

  useEffect(() => {
    void loadChain().then(setChain);
  }, []);

  useEffect(() => {
    if (!ethereum?.on) return;
    const onAccounts = (...args: unknown[]) => {
      const list = args[0] as string[] | undefined;
      const next = list?.[0] as Address | undefined;
      setAccount(next ?? null);
      setStatus(null);
      setTxHash(null);
      if (next) void refresh(next);
    };
    const onChain = () => {
      if (account) void refresh(account);
    };
    ethereum.on("accountsChanged", onAccounts);
    ethereum.on("chainChanged", onChain);
    return () => {
      ethereum.removeListener?.("accountsChanged", onAccounts);
      ethereum.removeListener?.("chainChanged", onChain);
    };
  }, [account, ethereum, refresh]);

  async function connect() {
    if (!window.ethereum) {
      setPhase("error");
      setMessage("No wallet was found in this browser. Install MetaMask, Rabby, or another EVM wallet, then reload.");
      return;
    }
    setPhase("connecting");
    setMessage("");
    try {
      const meta = await loadChain();
      setChain(meta);
      const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as Address[];
      const next = accounts[0];
      if (!next) throw new Error("No account");
      setAccount(next);
      const chainHex = (await window.ethereum.request({ method: "eth_chainId" })) as string;
      const chainId = Number.parseInt(chainHex, 16);
      if ((chainId === 57073 || chainId === 99901) && meta.isTestnet) {
        setPhase("error");
        setMessage(`This wallet is on mainnet. Switch to ${meta.chainName}, chain ${meta.chainId}. This site will not send a mainnet transaction.`);
        return;
      }
      await refresh(next);
    } catch (error) {
      setPhase("error");
      setMessage(friendlyError(error, chain));
    }
  }

  async function switchNetwork() {
    if (!window.ethereum) return;
    setPhase("switching");
    setMessage("");
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: chain.chainIdHex }],
      });
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code === 4902) {
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
              chainId: chain.chainIdHex,
              chainName: chain.chainName,
              nativeCurrency: { name: chain.nativeName, symbol: chain.nativeSymbol, decimals: chain.nativeDecimals },
              rpcUrls: [chain.rpcUrl],
              blockExplorerUrls: [chain.explorerUrl],
            }],
          });
        } catch (addError) {
          setPhase("error");
          setMessage(friendlyError(addError, chain));
          return;
        }
      } else {
        setPhase("error");
        setMessage(friendlyError(error, chain));
        return;
      }
    }
    if (account) await refresh(account);
    else setPhase("idle");
  }

  async function activate() {
    if (!account || !window.ethereum || !status) return;
    if (status.chainId !== chain.chainId) {
      await switchNetwork();
      return;
    }
    if (status.paused) {
      setPhase("error");
      setMessage("Mimiqo is paused. New Mimiqs cannot be activated until the owner unpauses it.");
      return;
    }
    if (status.wallet !== "0x0000000000000000000000000000000000000000") {
      setPhase("error");
      setMessage("This wallet already has a living Mimiq.");
      return;
    }
    if (status.valueUsd < status.mintUsd) {
      setPhase("error");
      setMessage(`This wallet holds ${money(status.valueUsd)} of $MIMQ. It needs ${money(status.mintUsd - status.valueUsd)} more to reach $50.`);
      return;
    }
    setPhase("pending");
    setMessage(`Confirm Activate Mimiq in your wallet. You pay the ${chain.isTestnet ? "testnet " : ""}gas. Mimiqo does not take your $MIMQ.`);
    setTxHash(null);
    try {
      const walletClient = createWalletClient({
        account,
        transport: custom(window.ethereum),
      });
      const hash = await walletClient.writeContract({
        address: chain.contracts.bay,
        abi: bayAbi,
        functionName: "activate",
        chain: {
          id: chain.chainId,
          name: chain.chainName,
          nativeCurrency: { name: chain.nativeName, symbol: chain.nativeSymbol, decimals: chain.nativeDecimals },
          rpcUrls: { default: { http: [chain.rpcUrl] } },
        },
      });
      setTxHash(hash);
      setMessage(`Activation sent. Waiting for ${chain.chainName} to confirm it.`);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("activate reverted");
      await refresh(account);
      setPhase("success");
      setMessage("Your Mimiq is on duty. The engine will start watching this wallet after it sees the activation.");
    } catch (error) {
      setPhase("error");
      setMessage(friendlyError(error, chain));
    }
  }

  const walletChainWrong = status ? status.chainId !== chain.chainId : false;
  const living = Boolean(status && status.wallet !== "0x0000000000000000000000000000000000000000");
  const shortfall = status && status.valueUsd < status.mintUsd ? status.mintUsd - status.valueUsd : 0n;
  const previewId = status ? (living ? `0x${status.tokenId.toString(16)}` : nextTokenId(status.account, status.lives)) : null;
  const preview = previewId ? brokerOf(previewId) : null;
  const neededTokens = useMemo(() => {
    if (!status || shortfall === 0n || status.valueUsd === 0n || status.mimqBalance === 0n) return null;
    return (shortfall * status.mimqBalance) / status.valueUsd + 1n;
  }, [shortfall, status]);

  return (
    <section className="activate panel-block" id="activate">
      <header className="block-head">
        <h2>Activate Mimiq</h2>
        <span>{chain.chainName} · {chain.chainId}</span>
      </header>
      <div className="activate-body">
        <p className="hero-copy">
          Connect the wallet that holds $MIMQ. If it holds at least $50, click Activate Mimiq.
          Buying $MIMQ does not mint a broker by itself. You choose when it comes on duty.
        </p>

        {!account ? (
          <button className="btn btn-primary" type="button" onClick={() => void connect()} disabled={phase === "connecting"}>
            {phase === "connecting" ? "Connecting…" : "Connect wallet"}
          </button>
        ) : (
          <div className="activate-grid">
            <div className="stack">
              <dl className="kv">
                <div><dt>Wallet</dt><dd className="mono">{shortAddress(account)}</dd></div>
                <div><dt>Network</dt><dd>{status ? (status.chainId === chain.chainId ? chain.chainName : `Chain ${status.chainId}`) : "Reading…"}</dd></div>
                <div><dt>$MIMQ balance</dt><dd>{status ? `${tokens(status.mimqBalance, status.decimals)} ${status.symbol}` : "—"}</dd></div>
                <div><dt>Dollar value</dt><dd>{status ? money(status.valueUsd) : "—"}</dd></div>
                <div><dt>Mint line</dt><dd>$50.00</dd></div>
                <div><dt>Bay</dt><dd>{status ? (status.paused ? "Paused" : "Open") : "—"}</dd></div>
              </dl>

              {walletChainWrong ? (
                <div className="activate-note">
                  <p>This wallet is not on {chain.chainName}. Switch to chain {chain.chainId} before activating.</p>
                  <button className="btn btn-primary" type="button" onClick={() => void switchNetwork()}>Switch to {chain.chainName}</button>
                </div>
              ) : null}

              {status?.paused ? (
                <p className="activate-note">Mimiqo is paused. You can still read this wallet, but Activate Mimiq will wait until the owner unpauses.</p>
              ) : null}

              {status && !living && status.valueUsd < status.mintUsd ? (
                <p className="activate-note">
                  This wallet holds {tokens(status.mimqBalance, status.decimals)} {status.symbol}, worth {money(status.valueUsd)}.
                  It needs {money(shortfall)} more
                  {neededTokens ? ` (about ${tokens(neededTokens, status.decimals)} ${status.symbol} at the current price)` : ""} to reach $50.
                </p>
              ) : null}

              {living && status ? (
                <p className="activate-note">
                  This wallet already has a living Mimiq.{" "}
                  <Link className="text-link" href={`/mimiq/${status.account}`}>Open the live profile</Link>
                </p>
              ) : null}

              {status && !status.baySupportsActivate ? (
                <p className="activate-note">
                  This Bay was deployed before opt-in activation. Reads still work. Activate Mimiq needs the updated Bay on chain {chain.chainId}.
                </p>
              ) : null}

              <div className="hero-actions">
                {!living ? (
                  <button
                    className="btn btn-primary"
                    type="button"
                    onClick={() => void activate()}
                    disabled={!status || phase === "pending" || phase === "reading" || status.paused || status.valueUsd < status.mintUsd || walletChainWrong}
                  >
                    {phase === "pending" ? "Activating…" : "Activate Mimiq"}
                  </button>
                ) : (
                  <Link className="btn btn-primary" href={`/mimiq/${account}`}>View my Mimiq</Link>
                )}
                <button className="btn btn-ghost" type="button" onClick={() => void refresh(account)} disabled={phase === "reading" || phase === "pending"}>
                  Refresh
                </button>
              </div>
            </div>

            {preview && status ? (
              <div className="activate-preview">
                <p className="eyebrow">{living ? "Living mask" : "Mask preview"}</p>
                <BrokerPortrait address={status.account} seed={previewId ?? status.account} size={168} />
                <strong>{preview.archetype}</strong>
                <span>{callSign(status.account)} · {preview.material}</span>
                <p className="form-hint">
                  {living
                    ? `Mimiq wallet ${shortAddress(status.wallet)}`
                    : `Predicted Mimiq wallet ${shortAddress(status.predictedWallet)}`}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {message ? (
          <p className={phase === "error" ? "form-error" : "form-hint"} role={phase === "error" ? "alert" : "status"}>
            {message}
            {txHash ? (
              <>
                {" "}
                <a className="text-link" href={explorerTx(txHash, chain.explorerUrl)} target="_blank" rel="noreferrer">View the transaction</a>
              </>
            ) : null}
            {phase === "success" && account ? (
              <>
                {" "}
                <Link className="text-link" href={`/mimiq/${account}`}>Open your Mimiq</Link>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}
