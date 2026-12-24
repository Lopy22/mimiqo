import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { EngineState, PublicEvent } from "./loop.js";

export type Snapshot = {
  mode: "live";
  chainId: number;
  chainName: string;
  nativeSymbol?: string;
  rpcUrl: string;
  explorerUrl: string;
  dayLabel: string;
  winnerShareLabel: string;
  entries: PublicEvent[];
  echoes: unknown[];
  winners: unknown[];
  scorecard?: Record<string, unknown>;
  stats: {
    hypeCopied: number;
    living: number;
    fees: number;
    block: number | null;
    latencyMs: number | null;
    livingCount?: number;
    deadCount?: number;
    totalRecycledNative?: number;
    totalRecycledEth?: number;
    totalFeesCollected?: number;
    treasuryBalance?: number;
    avgLivingBalance?: number;
  };
};

type Listener = (chunk: string) => void;

export function startApi(port: number, read: () => Snapshot): Promise<{ port: number; close: () => Promise<void>; notify: () => void }> {
  const listeners = new Set<Listener>();
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    res.setHeader("access-control-allow-origin", "*");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (url.pathname === "/health") {
      json(res, { ok: true });
      return;
    }
    if (url.pathname === "/api/state") {
      json(res, read());
      return;
    }
    if (url.pathname === "/api/winners") {
      const snap = read();
      json(res, { winners: snap.winners, dayLabel: snap.dayLabel });
      return;
    }
    if (url.pathname === "/events") {
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      const send: Listener = (chunk) => res.write(chunk);
      listeners.add(send);
      send(`data: ${JSON.stringify(read())}\n\n`);
      req.on("close", () => listeners.delete(send));
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, process.env.ENGINE_HOST ?? "127.0.0.1", () => {
      const addr = server.address();
      const bound = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        port: bound,
        notify: () => {
          const chunk = `data: ${JSON.stringify(read())}\n\n`;
          for (const listener of listeners) listener(chunk);
        },
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
  });
}

function json(res: ServerResponse, body: unknown) {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

export function clientGone(_req: IncomingMessage): boolean {
  return false;
}
