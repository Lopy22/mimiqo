export type Kind = "copy_buy" | "copy_sell" | "skip" | "spawn" | "death" | "hold" | "claim";

export type Entry = {
  id: string;
  at: string;
  holder: string;
  name: string;
  echoWallet: string;
  kind: Kind;
  tokenSymbol: string;
  reason: string;
  amount?: string;
};

export type Position = {
  symbol: string;
  amount: string;
  valueHype: string;
};

export type EchoProfile = {
  holder: string;
  name: string;
  echoWallet: string;
  alive: boolean;
  spawnedAt: string;
  hypeBalance: string;
  echoValueUsd: string;
  positions: Position[];
  dayPnlHype: string;
  tradeCount: number;
  percentLabel: string;
  summary: string;
  /** On-chain id. The first life is the holder address. A later life is a different id, so the mask changes. */
  tokenId?: string;
};

export type Winner = {
  rank: number;
  holder: string;
  name: string;
  echoWallet: string;
  dayPnlHype: string;
  dayPnlWei: string;
  percentBps: number;
  percentLabel: string;
  tradeCount: number;
  spawnedAt: number;
};

export type Book = {
  mode: "sample" | "live";
  chainId: number;
  chainName: string;
  nativeSymbol?: string;
  rpcUrl: string;
  explorerUrl: string;
  dayLabel: string;
  winnerShareLabel: string;
  entries: Entry[];
  echoes: EchoProfile[];
  winners: Winner[];
};

export function isAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

export function shortAddress(value: string): string {
  if (!value.startsWith("0x") || value.length < 10) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function echoesFor(book: Book, wallet: string): EchoProfile[] {
  const needle = wallet.toLowerCase();
  return book.echoes.filter(
    (echo) => echo.holder.toLowerCase() === needle || echo.echoWallet.toLowerCase() === needle,
  );
}

export function findEcho(book: Book, wallet: string): EchoProfile | undefined {
  const matches = echoesFor(book, wallet);
  return matches.find((echo) => echo.alive) ?? matches[matches.length - 1];
}

export function entriesFor(book: Book, wallet: string): Entry[] {
  const echo = findEcho(book, wallet);
  const needle = (echo?.holder ?? wallet).toLowerCase();
  return book.entries.filter((entry) => entry.holder.toLowerCase() === needle);
}

export function kindLabel(kind: Kind): string {
  switch (kind) {
    case "copy_buy":
      return "Copied a buy";
    case "copy_sell":
      return "Copied a sale";
    case "skip":
      return "Skipped";
    case "spawn":
      return "Mimiq born";
    case "death":
      return "Mimiq died";
    case "hold":
      return "Left alive";
    case "claim":
      return "Claimed fees";
  }
}
