"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPublicClient, formatUnits, http, type Address } from "viem";
import { BrokerPortrait } from "@/components/broker-portrait";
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
import { isAddress, shortAddress } from "@/lib/present";

type Preview = {
  account: Address;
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
};

type Phase = "idle" | "reading" | "pending" | "success" | "error";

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

function cleanAddress(value: string): string {
  return value.trim();
}

function validPaste(value: string): boolean {
  const next = cleanAddress(value);
  return isAddress(next) && !isZeroAddress(next);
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
  const [address, setAddress] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [mimiqWallet, setMimiqWallet] = useState<string | null>(null);
  const [previewNote, setPreviewNote] = useState("");
  const [chain, setChain] = useState<ChainMeta>({ ...DEFAULT_CHAIN, contracts: EMPTY_CONTRACTS });

  const pasted = cleanAddress(address);
  const ready = validPaste(pasted);

  const readPreview = useCallback(async (holder: Address, meta: ChainMeta) => {
    if (isZeroAddress(meta.contracts.bay) || isZeroAddress(meta.contracts.echoToken)) {
      throw new Error("No Bay is deployed on this chain yet.");
    }
    const client = createPublicClient({ transport: http(meta.rpcUrl) });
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
    const next: Preview = {
      account: holder,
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
    };
    setPreview(next);
    return next;
  }, []);

  useEffect(() => {
    void loadChain().then(setChain);
  }, []);

  useEffect(() => {
    if (!ready) {
      setPreview(null);
      setPreviewNote(pasted ? "Paste a valid wallet address, starting with 0x and 40 letters or numbers after it." : "");
      return;
    }
    let stop = false;
    const holder = pasted as Address;
    setPreviewNote("");
    setPhase((current) => (current === "pending" || current === "success" ? current : "reading"));
    void loadChain()
      .then(async (meta) => {
        if (stop) return;
        setChain(meta);
        await readPreview(holder, meta);
        if (!stop) setPhase((current) => (current === "pending" || current === "success" ? current : "idle"));
      })
      .catch(() => {
        if (!stop) {
          setPreview(null);
          setPreviewNote("This wallet could not be read from the chain yet. You can still click Activate Mimiq.");
          setPhase((current) => (current === "pending" || current === "success" ? current : "idle"));
        }
      });
    return () => {
      stop = true;
    };
  }, [pasted, ready, readPreview]);

  async function activate() {
    if (!ready) {
      setPhase("error");
      setMessage("");
      setPreviewNote("Paste a valid wallet address, starting with 0x and 40 letters or numbers after it.");
      return;
    }
    setPhase("pending");
    setMessage("Activating this Mimiq. No wallet connection is needed.");
    setTxHash(null);
    setMimiqWallet(null);
    try {
      const response = await fetch("/api/activate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: pasted }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        holder?: string;
        mimiqWallet?: string;
        txHash?: string;
      };
      if (response.status === 409 && payload.mimiqWallet) {
        setPhase("error");
        setMimiqWallet(payload.mimiqWallet);
        setMessage(payload.error || "This wallet already has a living Mimiq.");
        return;
      }
      if (!response.ok || !payload.ok) {
        setPhase("error");
        setMessage(payload.error || "The activation did not go through. Try again in a moment.");
        return;
      }
      setTxHash(payload.txHash ?? null);
      setMimiqWallet(payload.mimiqWallet ?? null);
      setPhase("success");
      setMessage("Your Mimiq is alive. The engine is watching this wallet.");
      try {
        await readPreview(pasted as Address, chain);
      } catch {
        /* the success state already has the new wallet */
      }
    } catch {
      setPhase("error");
      setMessage("The activation service is unreachable. Try again in a moment.");
    }
  }

  const living = Boolean(preview && preview.wallet !== "0x0000000000000000000000000000000000000000");
  const shortfall = preview && preview.valueUsd < preview.mintUsd ? preview.mintUsd - preview.valueUsd : 0n;
  const previewId = preview ? (living ? `0x${preview.tokenId.toString(16)}` : nextTokenId(preview.account, preview.lives)) : null;
  const mask = previewId ? brokerOf(previewId) : null;
  const neededTokens = useMemo(() => {
    if (!preview || shortfall === 0n || preview.valueUsd === 0n || preview.mimqBalance === 0n) return null;
    return (shortfall * preview.mimqBalance) / preview.valueUsd + 1n;
  }, [preview, shortfall]);
  const profileHref = ready ? `/mimiq/${pasted}` : "/me";

  return (
    <section className="activate panel-block" id="activate">
      <header className="block-head">
        <h2>Activate Mimiq</h2>
        <span>{chain.chainName} · {chain.chainId}</span>
      </header>
      <div className="activate-body">
        <p className="hero-copy">
          Paste the wallet that holds $MIMIQ. If it holds at least $50, click Activate Mimiq.
          No wallet connection is needed. Buying $MIMIQ does not mint a Mimiq by itself.
        </p>

        <form
          className="lookup"
          onSubmit={(event) => {
            event.preventDefault();
            void activate();
          }}
        >
          <label htmlFor="activate-wallet">Wallet address</label>
          <div className="lookup-row">
            <input
              id="activate-wallet"
              name="activate-wallet"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value);
                setMessage("");
                setTxHash(null);
                setPhase("idle");
              }}
              placeholder="0x…"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={address && !ready ? true : undefined}
              aria-describedby={previewNote ? "activate-wallet-note" : undefined}
            />
          </div>
          {previewNote ? (
            <p id="activate-wallet-note" className={ready ? "form-hint" : "form-error"} role={ready ? "status" : "alert"}>
              {previewNote}
            </p>
          ) : null}
        </form>

        {preview ? (
          <div className="activate-grid">
            <div className="stack">
              <dl className="kv">
                <div><dt>Wallet</dt><dd className="mono">{shortAddress(preview.account)}</dd></div>
                <div><dt>Network</dt><dd>{chain.chainName}</dd></div>
                <div><dt>$MIMIQ balance</dt><dd>{`${tokens(preview.mimqBalance, preview.decimals)} ${preview.symbol}`}</dd></div>
                <div><dt>Dollar value</dt><dd>{money(preview.valueUsd)}</dd></div>
                <div><dt>Activate at</dt><dd>$50.00</dd></div>
                <div><dt>Bay</dt><dd>{preview.paused ? "Paused" : "Open"}</dd></div>
              </dl>

              {preview.paused ? (
                <p className="activate-note">Mimiqo is paused. New Mimiqs cannot be activated until the owner unpauses it.</p>
              ) : null}

              {!living && preview.valueUsd < preview.mintUsd ? (
                <p className="activate-note">
                  This wallet holds {tokens(preview.mimqBalance, preview.decimals)} {preview.symbol}, worth {money(preview.valueUsd)}.
                  It needs {money(shortfall)} more
                  {neededTokens ? ` (about ${tokens(neededTokens, preview.decimals)} ${preview.symbol} at the current price)` : ""} to reach $50.
                </p>
              ) : null}

              {living ? (
                <p className="activate-note">
                  This wallet already has a living Mimiq.{" "}
                  <Link className="text-link" href={profileHref}>Open the live profile</Link>
                </p>
              ) : null}
            </div>

            {mask ? (
              <div className="activate-preview">
                <p className="eyebrow">{living ? "Living mask" : "Mask preview"}</p>
                <BrokerPortrait address={preview.account} seed={previewId ?? preview.account} size={168} />
                <strong>{mask.archetype}</strong>
                <span>{callSign(preview.account)} · {mask.material}</span>
                <p className="form-hint">
                  {living
                    ? `Mimiq wallet ${shortAddress(preview.wallet)}`
                    : `Predicted Mimiq wallet ${shortAddress(preview.predictedWallet)}`}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="hero-actions">
          {living ? (
            <Link className="btn btn-primary" href={profileHref}>View profile</Link>
          ) : (
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => void activate()}
              disabled={phase === "pending" || Boolean(preview?.paused) || Boolean(preview && preview.valueUsd < preview.mintUsd)}
            >
              {phase === "pending" ? "Activating…" : "Activate Mimiq"}
            </button>
          )}
          {ready ? (
            <Link className="btn btn-ghost" href={profileHref}>View profile</Link>
          ) : (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setPhase("error");
                setMessage("");
                setPreviewNote("Paste a valid wallet address, starting with 0x and 40 letters or numbers after it.");
              }}
            >
              View profile
            </button>
          )}
        </div>

        {message ? (
          <p className={phase === "error" ? "form-error" : "form-hint"} role={phase === "error" ? "alert" : "status"}>
            {message}
            {txHash ? (
              <>
                {" "}
                <a className="text-link" href={explorerTx(txHash, chain.explorerUrl)} target="_blank" rel="noreferrer">View the transaction</a>
              </>
            ) : null}
            {(phase === "success" || (phase === "error" && mimiqWallet)) && ready ? (
              <>
                {" "}
                <Link className="text-link" href={profileHref}>Open this Mimiq</Link>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}
