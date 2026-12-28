import type { Entry, Position } from "@/lib/present";

function trimFrac(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

export function formatNativeAmount(weiOrLabel: string, symbol: string): string {
  const raw = weiOrLabel.trim();
  if (/^\d{8,}$/.test(raw)) {
    const eth = Number(BigInt(raw)) / 1e18;
    if (eth > 0 && eth < 0.000001) return `<0.0001 ${symbol}`;
    if (eth > 0 && eth < 0.01) return `${trimFrac(eth, 6)} ${symbol}`;
    return `${eth.toFixed(4)} ${symbol}`;
  }
  return raw.includes(symbol) ? raw : raw;
}

export function formatTokenAmount(label: string, symbol?: string): string {
  const raw = label.trim();
  const numeric = raw.replace(/,/g, "").replace(new RegExp(`\\s*${symbol ?? ""}$`), "");
  if (/^\d{8,}$/.test(numeric)) {
    const tokens = Number(BigInt(numeric)) / 1e18;
    return `${formatTokenNumber(tokens)}${symbol ? ` ${symbol}` : ""}`;
  }
  const value = Number(numeric);
  if (!Number.isFinite(value)) return raw;
  return `${formatTokenNumber(value)}${symbol && !raw.includes(symbol) ? ` ${symbol}` : ""}`;
}

function formatTokenNumber(value: number): string {
  if (Math.abs(value) >= 1000) return Math.round(value).toLocaleString("en-US");
  if (Math.abs(value) >= 1) return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (value === 0) return "0";
  return trimFrac(value, 4);
}

export function formatTradeAmount(entry: Entry, nativeSymbol: string): string {
  if (!entry.amount) return "—";
  const raw = entry.amount.trim();
  if (/^\d{8,}$/.test(raw)) {
    if (entry.kind === "copy_sell") return formatTokenAmount(raw, entry.tokenSymbol);
    return formatNativeAmount(raw, nativeSymbol);
  }
  if (entry.kind === "copy_sell" && !/[A-Za-z]/.test(raw)) return formatTokenAmount(raw, entry.tokenSymbol);
  return raw.replaceAll("HYPE", nativeSymbol);
}

export function formatBagAmount(position: Position): string {
  return formatTokenAmount(position.amount, position.symbol);
}

export function parseNativeAmount(label: string | undefined): number | null {
  if (!label) return null;
  const raw = label.trim();
  if (!raw || raw === "—" || /swept/i.test(raw)) return raw && /swept/i.test(raw) ? 0 : null;
  const negative = raw.startsWith("-") || raw.startsWith("−");
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

export function formatUsd(usd: number): string {
  if (!Number.isFinite(usd)) return "$0.00";
  const sign = usd < 0 ? "-" : "";
  const abs = Math.abs(usd);
  if (abs === 0) return "$0.00";
  if (abs < 0.01) return `${sign}<$0.01`;
  if (abs >= 1000) {
    if (abs >= 10_000) {
      const compact = abs / 1000;
      const text = compact >= 100 ? compact.toFixed(0) : compact.toFixed(1).replace(/\.0$/, "");
      return `${sign}$${text}K`;
    }
    return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
  }
  return `${sign}$${abs.toFixed(2)}`;
}

export function formatUsdApprox(eth: number, nativeUsd: number | undefined): string | null {
  if (!nativeUsd || !Number.isFinite(nativeUsd) || nativeUsd <= 0 || !Number.isFinite(eth)) return null;
  return formatUsd(eth * nativeUsd);
}

export function usdFromLabel(label: string | undefined, ethUsd: number | undefined): string | null {
  const eth = parseNativeAmount(label);
  if (eth === null) return null;
  return formatUsdApprox(eth, ethUsd);
}

export function withUsdLabel(label: string, ethUsd: number | undefined): string {
  const usd = usdFromLabel(label, ethUsd);
  return usd ? `${label} (${usd})` : label;
}

export function formatEthValue(value: number, symbol: string): string {
  if (!Number.isFinite(value) || value === 0) return `0 ${symbol}`;
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs < 0.000001) return `<0.0001 ${symbol}`;
  if (abs < 0.01) return `${sign}${trimFrac(abs, 6)} ${symbol}`;
  return `${sign}${abs.toFixed(4)} ${symbol}`;
}

/** Card balances always show four decimals, including `0.0000 ETH`. */
export function formatCardBalance(label: string | undefined, symbol: string): string {
  const amount = parseNativeAmount(label);
  if (amount === null || !Number.isFinite(amount)) return `0.0000 ${symbol}`;
  return `${amount.toFixed(4)} ${symbol}`;
}

export function cardBalancePositive(label: string | undefined): boolean {
  const amount = parseNativeAmount(label);
  return amount !== null && Number.isFinite(amount) && amount > 0;
}
