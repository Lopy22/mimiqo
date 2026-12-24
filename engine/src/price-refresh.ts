export const CHECKPOINT_REFRESH_MS = 15 * 60 * 1000;
export const CHECKPOINT_MAX_AGE_MS = 60 * 60 * 1000;

/** True when the checkpoint should be refreshed, well before the 1 hour expiry. */
export function shouldRefreshCheckpoint(lastRefreshMs: number, nowMs: number, intervalMs = CHECKPOINT_REFRESH_MS): boolean {
  if (lastRefreshMs <= 0) return true;
  return nowMs - lastRefreshMs >= intervalMs;
}

export function checkpointWouldExpire(lastRefreshMs: number, nowMs: number, maxAgeMs = CHECKPOINT_MAX_AGE_MS): boolean {
  if (lastRefreshMs <= 0) return true;
  return nowMs - lastRefreshMs >= maxAgeMs;
}
