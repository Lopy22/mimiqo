export type LogPage = { logs: unknown[]; capped: boolean };

/**
 * eth_getLogs on this RPC is capped around 10k rows. When a page comes back capped,
 * split the block range and ask again. Filter by address and topic at the call site
 * so a page is less likely to hit the cap in the first place.
 */
export async function getLogsChunked(
  fetchPage: (fromBlock: number, toBlock: number) => Promise<LogPage>,
  fromBlock: number,
  toBlock: number,
): Promise<unknown[]> {
  if (toBlock < fromBlock) return [];
  const out: unknown[] = [];
  const stack: Array<[number, number]> = [[fromBlock, toBlock]];
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) break;
    const [from, to] = next;
    const page = await fetchPage(from, to);
    if (page.capped && from < to) {
      const mid = Math.floor((from + to) / 2);
      stack.push([mid + 1, to], [from, mid]);
      continue;
    }
    out.push(...page.logs);
  }
  return out;
}

export function isLogCapError(error: unknown): boolean {
  const message = String(error instanceof Error ? error.message : error).toLowerCase();
  return (
    message.includes("10000") ||
    message.includes("10k") ||
    message.includes("too many") ||
    message.includes("query returned more than") ||
    message.includes("log response size exceeded")
  );
}
