"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import type { Book, Entry, Kind } from "@/lib/present";

export type Pulse = {
  id: string;
  kind: Kind;
  holder: string;
  name: string;
  tokenSymbol: string;
  reason: string;
};

type LiveValue = {
  book: Book;
  events: Entry[];
  pulse: Pulse | null;
  hypeCopied: number;
  living: number;
  fees: number;
  block: number | null;
  blockLive: boolean;
  latencyMs: number | null;
  sample: boolean;
};

const LiveContext = createContext<LiveValue | null>(null);

export function useLive(): LiveValue {
  const value = useContext(LiveContext);
  if (!value) throw new Error("useLive must sit inside LiveProvider");
  return value;
}

const EXTRA: Array<Pick<Entry, "kind" | "tokenSymbol" | "reason" | "amount" | "name">> = [
  {
    kind: "copy_buy",
    name: "Ada",
    tokenSymbol: "KELP",
    reason: "Copied the buy with 20% of this Echo's HYPE (0.6400 HYPE).",
    amount: "0.64 HYPE",
  },
  {
    kind: "skip",
    name: "Bo",
    tokenSymbol: "SNAP",
    reason: "Skipped. This coin is only 18 seconds old, and Echoes wait 5 minutes.",
  },
  {
    kind: "copy_sell",
    name: "Cid",
    tokenSymbol: "GLASS",
    reason: "Copied the sale. The holder sold 10.00% of their bag, so this Echo sold the same share.",
    amount: "9,000 GLASS",
  },
  {
    kind: "claim",
    name: "All living",
    tokenSymbol: "HYPE",
    reason: "A fee drop just landed. Half stays with the treasury. Half is shared by every living Echo.",
    amount: "0.50 HYPE",
  },
  {
    kind: "spawn",
    name: "New wallet",
    tokenSymbol: "ECHO",
    reason: "Minted an Echo. This wallet holds at least $50 of $ECHO, and it has never had an Echo before.",
  },
  {
    kind: "hold",
    name: "Dee",
    tokenSymbol: "ECHO",
    reason: "Left it alive. The price fell, but the holder did not sell or transfer. Price drops alone never kill an Echo.",
  },
  {
    kind: "death",
    name: "Dee",
    tokenSymbol: "ECHO",
    reason: "This Echo dies. The holder sold or transferred $ECHO and now holds less than $10.",
    amount: "under $10",
  },
  {
    kind: "skip",
    name: "Ada",
    tokenSymbol: "NOVA",
    reason: "Skipped. The buy fee is 30.00% and the pool's normal fee is 1.00%. That is an anti-snipe window.",
  },
];

function holderFor(book: Book, name: string): string {
  const known = book.echoes.find((echo) => echo.name === name)?.holder;
  if (known) return known;
  if (name === "New wallet") return "0x5555555555555555555555555555555555555555";
  return book.echoes[0]?.holder ?? "0x0000000000000000000000000000000000000000";
}

export function LiveProvider({ book, children }: { book: Book; children: ReactNode }) {
  const reduce = useReducedMotion();
  const [events, setEvents] = useState<Entry[]>(book.entries);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [hypeCopied, setHypeCopied] = useState(18.4);
  const [fees, setFees] = useState(6.2);
  const [block, setBlock] = useState<number | null>(null);
  const [blockLive, setBlockLive] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const script = useRef(0);
  const seen = useRef(new Set(book.entries.map((entry) => entry.id)));

  useEffect(() => {
    let stop = false;
    const pollBlock = async () => {
      const started = performance.now();
      try {
        const response = await fetch(book.rpcUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
        });
        const json = (await response.json()) as { result?: string };
        if (!stop && json.result) {
          setBlock(Number.parseInt(json.result, 16));
          setBlockLive(true);
          setLatencyMs(Math.round(performance.now() - started));
          return;
        }
      } catch {
        /* sample clock below */
      }
      if (!stop) {
        setBlockLive(false);
        setBlock((current) => (current ?? 12_480_200) + 1);
        setLatencyMs(null);
      }
    };
    void pollBlock();
    const timer = window.setInterval(pollBlock, 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [book.rpcUrl]);

  useEffect(() => {
    if (book.mode === "live") {
      const pull = async () => {
        try {
          const next = (await fetch("/api/state").then((response) => response.json())) as Book;
          const fresh = next.entries.filter((entry) => !seen.current.has(entry.id));
          if (fresh.length === 0) return;
          fresh.forEach((entry) => seen.current.add(entry.id));
          setEvents((current) => [...fresh, ...current].slice(0, 60));
          const latest = fresh[0];
          setPulse({
            id: latest.id,
            kind: latest.kind,
            holder: latest.holder,
            name: latest.name,
            tokenSymbol: latest.tokenSymbol,
            reason: latest.reason,
          });
        } catch {
          /* keep the last book */
        }
      };
      const timer = window.setInterval(pull, 2000);
      return () => window.clearInterval(timer);
    }

    let timer = 0;
    const push = () => {
      const template = EXTRA[script.current % EXTRA.length];
      script.current += 1;
      const holder = holderFor(book, template.name);
      const entry: Entry = {
        id: `live-${Date.now()}-${script.current}`,
        at: new Date().toISOString(),
        holder,
        echoWallet: book.echoes.find((echo) => echo.holder === holder)?.echoWallet ?? "—",
        ...template,
      };
      seen.current.add(entry.id);
      setEvents((current) => [entry, ...current].slice(0, 48));
      setPulse({
        id: entry.id,
        kind: entry.kind,
        holder,
        name: entry.name,
        tokenSymbol: entry.tokenSymbol,
        reason: entry.reason,
      });
      if (entry.kind === "copy_buy" || entry.kind === "copy_sell") {
        setHypeCopied((value) => value + 0.2 + (script.current % 5) * 0.11);
      }
      if (entry.kind === "claim") setFees((value) => value + 0.5);
      const wait = reduce ? 4500 : 1100 + Math.round(Math.random() * 1700);
      timer = window.setTimeout(push, wait);
    };
    timer = window.setTimeout(push, reduce ? 2000 : 900);
    return () => window.clearTimeout(timer);
  }, [book, reduce]);

  const living = book.echoes.filter((echo) => echo.alive).length;
  const value = useMemo<LiveValue>(
    () => ({
      book,
      events,
      pulse,
      hypeCopied,
      living,
      fees,
      block,
      blockLive,
      latencyMs,
      sample: book.mode !== "live",
    }),
    [book, events, pulse, hypeCopied, living, fees, block, blockLive, latencyMs],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
