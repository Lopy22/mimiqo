const WAD = 10n ** 18n;

export function hypeToUsd(hypeWei: bigint, hypeUsdWad: bigint): bigint {
  return (hypeWei * hypeUsdWad) / WAD;
}

export function formatHype(wei: bigint): string {
  const sign = wei < 0n ? "-" : "";
  const value = wei < 0n ? -wei : wei;
  const whole = value / WAD;
  const frac = (value % WAD) / 10n ** 14n;
  return `${sign}${whole}.${frac.toString().padStart(4, "0")}`;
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
