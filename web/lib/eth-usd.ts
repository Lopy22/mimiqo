const TTL_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 2500;

type PriceCache = {
  price: number;
  fetchedAt: number;
};

let cache: PriceCache | null = null;
let inflight: Promise<number | undefined> | null = null;

function positivePrice(value: unknown): number | undefined {
  const price = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) return undefined;
  return price;
}

async function readJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error(`price ${response.status}`);
  return response.json();
}

async function fetchCoinbase(): Promise<number | undefined> {
  const payload = (await readJson("https://api.coinbase.com/v2/prices/ETH-USD/spot")) as {
    data?: { amount?: string };
  };
  return positivePrice(payload.data?.amount);
}

async function fetchCoinGecko(): Promise<number | undefined> {
  const payload = (await readJson("https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd")) as {
    ethereum?: { usd?: number };
  };
  return positivePrice(payload.ethereum?.usd);
}

async function refreshPrice(): Promise<number | undefined> {
  try {
    const coinbase = await fetchCoinbase();
    if (coinbase) {
      cache = { price: coinbase, fetchedAt: Date.now() };
      return coinbase;
    }
  } catch {
    /* try the fallback */
  }
  try {
    const gecko = await fetchCoinGecko();
    if (gecko) {
      cache = { price: gecko, fetchedAt: Date.now() };
      return gecko;
    }
  } catch {
    /* keep the last good price */
  }
  return cache?.price;
}

export async function liveEthUsd(): Promise<number | undefined> {
  if (cache && Date.now() - cache.fetchedAt < TTL_MS) return cache.price;
  if (!inflight) {
    inflight = refreshPrice().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

export function bookEthUsd(book: { ethUsd?: number; nativeUsd?: number }): number | undefined {
  return positivePrice(book.ethUsd) ?? positivePrice(book.nativeUsd);
}

export async function resolveEthUsd(existing?: number): Promise<number | undefined> {
  const fromBook = positivePrice(existing);
  if (fromBook) return fromBook;
  return liveEthUsd();
}
