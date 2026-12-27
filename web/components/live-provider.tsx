"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Book, Entry, Kind } from "@/lib/present";

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(query.matches);
    const onChange = () => setReduce(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduce;
}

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

function extraEvents(symbol: string): Array<Pick<Entry, "kind" | "tokenSymbol" | "reason" | "amount" | "name">> {
  return [
  {
    kind: "copy_buy",
    name: "Ada",
    tokenSymbol: "KELP",
    reason: `Copied the buy with 20% of this Mimiq's ${symbol} (0.6400 ${symbol}).`,
    amount: `0.64 ${symbol}`,
  },
  {
    kind: "skip",
    name: "Bo",
    tokenSymbol: "SNAP",
    reason: "Skipped. This coin is only 18 seconds old, and Mimiqs wait 5 minutes.",
  },
  {
    kind: "copy_sell",
    name: "Cid",
    tokenSymbol: "GLASS",
    reason: "Copied the sale. The holder sold 10.00% of their bag, so this Mimiq sold the same share.",
    amount: "9,000 GLASS",
  },
  {
    kind: "claim",
    name: "All living",
    tokenSymbol: symbol,
    reason: "A fee drop just landed. Half stays with the treasury. Half is shared by every living Mimiq.",
    amount: `0.50 ${symbol}`,
  },
  {
    kind: "spawn",
    name: "New wallet",
    tokenSymbol: "MIMIQ",
    reason: "Activated a Mimiq on mimiqo.xyz. This wallet holds at least $50 of $MIMIQ and chose to put a Mimiq to work.",
  },
  {
    kind: "hold",
    name: "Dee",
    tokenSymbol: "MIMIQ",
    reason: "Left it alive. The price fell, but the holder did not sell or transfer. Price drops alone never kill a Mimiq.",
  },
  {
    kind: "death",
    name: "Dee",
    tokenSymbol: "MIMIQ",
    reason: "This Mimiq dies. The holder sold or transferred $MIMIQ and now holds less than $10.",
    amount: "under $10",
  },
  {
    kind: "skip",
    name: "Ada",
    tokenSymbol: "NOVA",
    reason: "Skipped. The buy fee is 30.00% and the pool's normal fee is 1.00%. That is an anti-snipe window.",
  },
  ];
}

function holderFor(book: Book, name: string): string {
  const known = book.echoes.find((echo) => echo.name === name)?.holder;
  if (known) return known;
  if (name === "New wallet") return "0x5555555555555555555555555555555555555555";
  return book.echoes[0]?.holder ?? "0x0000000000000000000000000000000000000000";
}

export function LiveProvider({ book, children }: { book: Book; children: ReactNode }) {
  const reduce = usePrefersReducedMotion();
  const [events, setEvents] = useState<Entry[]>(book.entries);
  const [linkedBook, setLinkedBook] = useState<Book | null>(book.mode === "live" ? book : null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const liveStart = book.mode === "live";
  const [hypeCopied, setHypeCopied] = useState(book.stats?.hypeCopied ?? (liveStart ? 0 : 18.4));
  const [fees, setFees] = useState(book.stats?.fees ?? (liveStart ? 0 : 6.2));
  const [block, setBlock] = useState<number | null>(book.stats?.block ?? null);
  const [blockLive, setBlockLive] = useState(typeof book.stats?.block === "number");
  const [latencyMs, setLatencyMs] = useState<number | null>(book.stats?.latencyMs ?? null);
  const script = useRef(0);
  const seen = useRef(new Set(book.entries.map((entry) => entry.id)));
  const scrolling = useRef(false);

  useEffect(() => {
    let idle = 0;
    const onScroll = () => {
      scrolling.current = true;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        scrolling.current = false;
      }, 180);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idle);
    };
  }, []);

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
        if (book.mode !== "live") setBlock((current) => (current ?? 12_480_200) + 1);
        setLatencyMs(null);
      }
    };
    void pollBlock();
    const timer = window.setInterval(() => {
      if (!scrolling.current) void pollBlock();
    }, 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [book.mode, book.rpcUrl]);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let retry = 0;
    let source: EventSource | null = null;

    const apply = (next: Book & { stats?: { hypeCopied?: number; fees?: number; block?: number | null; latencyMs?: number | null } }) => {
      window.clearTimeout(timer);
      setLinkedBook({
        ...book,
        ...next,
        nativeUsd: typeof (next as Book).ethUsd === "number"
          ? (next as Book).ethUsd
          : typeof (next as Book).nativeUsd === "number"
            ? (next as Book).nativeUsd
            : book.ethUsd ?? book.nativeUsd,
        ethUsd: typeof (next as Book).ethUsd === "number"
          ? (next as Book).ethUsd
          : typeof (next as Book).nativeUsd === "number"
            ? (next as Book).nativeUsd
            : book.ethUsd ?? book.nativeUsd,
        mode: "live",
        echoes: Array.isArray(next.echoes) ? next.echoes : [],
        entries: Array.isArray(next.entries) ? next.entries : [],
        winners: Array.isArray(next.winners) ? next.winners : [],
      });
      setEvents(next.entries ?? []);
      if (typeof next.stats?.hypeCopied === "number") setHypeCopied(next.stats.hypeCopied);
      else setHypeCopied(0);
      if (typeof next.stats?.fees === "number") setFees(next.stats.fees);
      else if (typeof next.stats?.totalFeesCollected === "number") setFees(next.stats.totalFeesCollected);
      else setFees(0);
      if (typeof next.stats?.block === "number") {
        setBlock(next.stats.block);
        setBlockLive(true);
      }
      if (typeof next.stats?.latencyMs === "number") setLatencyMs(next.stats.latencyMs);
      const latest = next.entries?.[0];
      if (latest) {
        setPulse({
          id: latest.id,
          kind: latest.kind,
          holder: latest.holder,
          name: latest.name,
          tokenSymbol: latest.tokenSymbol,
          reason: latest.reason,
        });
      }
    };

    const push = () => {
      if (scrolling.current) {
        timer = window.setTimeout(push, 200);
        return;
      }
      const extras = extraEvents(book.nativeSymbol ?? "ETH");
      const template = extras[script.current % extras.length];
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
    const connect = async () => {
      try {
        const response = await fetch("/api/engine/state", { cache: "no-store" });
        if (!response.ok) throw new Error("down");
        const payload = (await response.json()) as Book & {
          connected?: boolean;
          stats?: { hypeCopied?: number; fees?: number; block?: number | null; latencyMs?: number | null };
        };
        if (payload.connected === false) throw new Error("down");
        if (cancelled) return;
        apply(payload);
        source?.close();
        source = new EventSource("/api/engine/events");
        source.onmessage = (message) => {
          if (!cancelled) apply(JSON.parse(message.data) as Book);
        };
        source.onerror = () => {
          source?.close();
          if (cancelled) return;
          if (book.mode !== "live") {
            setLinkedBook(null);
            timer = window.setTimeout(push, 900);
          }
          retry = window.setTimeout(() => void connect(), 10000);
        };
      } catch {
        if (cancelled) return;
        if (book.mode !== "live") {
          setLinkedBook(null);
          timer = window.setTimeout(push, reduce ? 8000 : 7000);
        }
        retry = window.setTimeout(() => void connect(), 10000);
      }
    };

    void connect();
    return () => {
      cancelled = true;
      source?.close();
      window.clearTimeout(timer);
      window.clearTimeout(retry);
    };
  }, [book, reduce]);

  const shown = linkedBook ?? book;
  const living = shown.echoes.filter((echo) => echo.alive).length;
  const value = useMemo<LiveValue>(
    () => ({
      book: shown,
      events,
      pulse,
      hypeCopied,
      living,
      fees,
      block,
      blockLive,
      latencyMs,
      sample: linkedBook === null,
    }),
    [shown, events, pulse, hypeCopied, living, fees, block, blockLive, latencyMs, linkedBook],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
