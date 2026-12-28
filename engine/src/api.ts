import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { EngineState, PublicEvent } from "./loop.js";
import { trustedClientIp, type ActivateService } from "./activate.js";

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

export type ApiOptions = {
  activate?: ActivateService;
  execute?: () => boolean;
  hasSigner?: () => boolean;
};

export function startApi(
  port: number,
  read: () => Snapshot,
  options: ApiOptions = {},
): Promise<{ port: number; close: () => Promise<void>; notify: () => void }> {
  const listeners = new Set<Listener>();
  const server = createServer((req, res) => {
    void handle(req, res, read, listeners, options);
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

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  read: () => Snapshot,
  listeners: Set<Listener>,
  options: ApiOptions,
) {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type, x-mimiqo-client-ip, x-mimiqo-proxy-secret");
  res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (url.pathname === "/health") {
    json(res, 200, { ok: true });
    return;
  }
  if (url.pathname === "/api/state") {
    json(res, 200, read());
    return;
  }
  if (url.pathname === "/api/winners") {
    const snap = read();
    json(res, 200, { winners: snap.winners, dayLabel: snap.dayLabel });
    return;
  }
  if (url.pathname === "/api/activate") {
    if (req.method !== "POST") {
      json(res, 405, { error: "Send a wallet address with POST to activate a Mimiq." });
      return;
    }
    if (!options.activate) {
      json(res, 503, { error: "Activation is paused while the engine is in read-only mode." });
      return;
    }
    try {
      const body = await readJson(req);
      const address = body && typeof body === "object" && "address" in body ? (body as { address: unknown }).address : undefined;
      const result = await options.activate.handle({
        address,
        ip: trustedClientIp(req.headers, req.socket.remoteAddress ?? "unknown"),
        execute: options.execute?.() ?? false,
        hasSigner: options.hasSigner?.() ?? false,
      });
      json(res, result.status, result.body);
    } catch {
      json(res, 400, { error: "Send a JSON body with a wallet address to activate a Mimiq." });
    }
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
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 4_096) throw new Error("body");
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function clientGone(_req: IncomingMessage): boolean {
  return false;
}
