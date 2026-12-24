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

export function formatUsdApprox(eth: number, nativeUsd: number | undefined): string | null {
  if (!nativeUsd || !Number.isFinite(nativeUsd) || nativeUsd <= 0 || !Number.isFinite(eth)) return null;
  const usd = eth * nativeUsd;
  if (usd > 0 && usd < 0.01) return "<$0.01";
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatEthValue(value: number, symbol: string): string {
  if (!Number.isFinite(value) || value === 0) return `0 ${symbol}`;
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs < 0.000001) return `<0.0001 ${symbol}`;
  if (abs < 0.01) return `${sign}${trimFrac(abs, 6)} ${symbol}`;
  return `${sign}${abs.toFixed(4)} ${symbol}`;
}
