const WAD = 10n ** 18n;

export function hypeToUsd(hypeWei: bigint, hypeUsdWad: bigint): bigint {
  return (hypeWei * hypeUsdWad) / WAD;
}

export function formatTokenAmount(wei: bigint): string {
  const sign = wei < 0n ? "-" : "";
  const value = wei < 0n ? -wei : wei;
  const whole = value / WAD;
  if (whole >= 1000n) return `${sign}${whole.toLocaleString("en-US")}`;
  if (whole >= 1n) {
    const frac = (value % WAD) / 10n ** 16n;
    if (frac === 0n) return `${sign}${whole.toLocaleString("en-US")}`;
    return `${sign}${whole.toLocaleString("en-US")}.${frac.toString().padStart(2, "0").replace(/0+$/, "")}`;
  }
  return `${sign}${formatHype(value)}`;
}

export function formatEventAmount(
  amount: string | undefined,
  kind: string,
  tokenSymbol: string,
  nativeSymbol: string,
): string | undefined {
  if (!amount) return amount;
  const trimmed = amount.trim();
  if (!/^\d{8,}$/.test(trimmed)) return amount;
  const wei = BigInt(trimmed);
  if (kind === "copy_sell") return `${formatTokenAmount(wei)} ${tokenSymbol}`;
  const native = formatHype(wei);
  if (wei > 0n && wei < 10n ** 12n) return `<0.0001 ${nativeSymbol}`;
  return `${native} ${nativeSymbol}`;
}

/** Four decimal places for Mimiq card balances. Zero is always `0.0000`. */
export function formatCardHype(wei: bigint): string {
  const sign = wei < 0n ? "-" : "";
  const value = wei < 0n ? -wei : wei;
  const scaled = (value * 10_000n + WAD / 2n) / WAD;
  const whole = scaled / 10_000n;
  const frac = scaled % 10_000n;
  return `${sign}${whole}.${frac.toString().padStart(4, "0")}`;
}

export function formatHype(wei: bigint): string {
  const sign = wei < 0n ? "-" : "";
  const value = wei < 0n ? -wei : wei;
  const whole = value / WAD;
  if (value > 0n && value < 10n ** 16n) {
    let digits = 6;
    let frac = (value % WAD) / 10n ** 12n;
    while (frac === 0n && digits < 12) {
      digits += 1;
      frac = (value % WAD) / 10n ** BigInt(18 - digits);
    }
    const text = frac.toString().padStart(digits, "0").replace(/0+$/, "");
    return `${sign}${whole}.${text || "0"}`;
  }
  const frac = (value % WAD) / 10n ** 14n;
  return `${sign}${whole}.${frac.toString().padStart(4, "0")}`;
}

export function formatUsdWad(wad: bigint): string {
  const whole = wad / WAD;
  const cents = (wad % WAD) / 10n ** 16n;
  if (cents === 0n) return `$${whole}`;
  return `$${whole}.${cents.toString().padStart(2, "0")}`;
}

export function formatUsd(wad: bigint): string {
  const sign = wad < 0n ? "-" : "";
  const value = wad < 0n ? -wad : wad;
  const whole = value / WAD;
  const cents = (value % WAD) / 10n ** 16n;
  return `${sign}$${whole}.${cents.toString().padStart(2, "0")}`;
}

export function bpsToPercent(bps: bigint): string {
  const whole = bps / 100n;
  const frac = bps % 100n;
  return `${whole}.${frac.toString().padStart(2, "0")}`;
}

export function sameAddress(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
