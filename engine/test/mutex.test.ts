import { describe, expect, it } from "vitest";
import { createMutex } from "../src/mutex.js";

describe("operator mutex", () => {
  it("serializes concurrent activate and runTick work with zero overlap", async () => {
    const mutex = createMutex();
    let active = 0;
    let maxActive = 0;
    const order: string[] = [];

    async function job(name: string, ms: number) {
      await mutex.runExclusive(async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        order.push(`${name}-start`);
        await new Promise((resolve) => setTimeout(resolve, ms));
        order.push(`${name}-end`);
        active -= 1;
      });
    }

    await Promise.all([job("activate", 30), job("runTick", 10), job("checkpoint", 10)]);
    expect(maxActive).toBe(1);
    expect(order).toEqual([
      "activate-start",
      "activate-end",
      "runTick-start",
      "runTick-end",
      "checkpoint-start",
      "checkpoint-end",
    ]);
  });
});
