import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { emptyState, type EngineState } from "./loop.js";

export async function loadState(file: string): Promise<EngineState> {
  try {
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw) as EngineState;
    if (!parsed || !Array.isArray(parsed.echoes) || !Array.isArray(parsed.events)) return emptyState();
    const state = { ...emptyState(), ...parsed };
    for (const echo of state.echoes) {
      echo.echoBalance = BigInt(echo.echoBalance);
      echo.hypeBalance = BigInt(echo.hypeBalance);
      echo.echoValueUsd = echo.echoValueUsd ?? "0";
      echo.positionHype = echo.positionHype ?? {};
    }
    state.fills = state.fills.map((fill) => ({ ...fill, hype: BigInt(fill.hype), tokens: BigInt(fill.tokens) }));
    state.recycled = state.recycled ?? "0";
    state.treasuryBalance = state.treasuryBalance ?? "0";
    state.echoLiability = state.echoLiability ?? "0";
    state.unclaimedFees = state.unclaimedFees ?? "0";
    state.feeEscrowAddress = state.feeEscrowAddress ?? null;
    return state;
  } catch {
    return emptyState();
  }
}

export async function saveState(file: string, state: EngineState): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(state, (_key, value) => (typeof value === "bigint" ? value.toString() : value), 2));
  await rename(tmp, file);
}
