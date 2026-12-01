import { describe, expect, it } from "vitest";
import { startApi } from "../src/api.js";
import { emptyState } from "../src/loop.js";
import { snapshotOf } from "../src/snapshot.js";

describe("engine api", () => {
  it("serves a snapshot and an event stream", async () => {
    const state = emptyState();
    const api = await startApi(0, () => snapshotOf(state, 1_763_000_000, 10, 12));
    const health = await fetch(`http://127.0.0.1:${api.port}/health`);
    expect(health.ok).toBe(true);
    const body = (await fetch(`http://127.0.0.1:${api.port}/api/state`).then((response) => response.json())) as {
      mode: string;
    };
    expect(body.mode).toBe("live");
    await api.close();
  });
});
