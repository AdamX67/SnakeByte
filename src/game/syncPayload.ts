/**
 * Pure merge rules for cross-device saves.
 *
 * This module deliberately imports nothing from Supabase and touches no DOM, so
 * the rules that decide whose save wins are unit-testable in Node. All three
 * functions are the trust boundary for data arriving from the server: a
 * malicious or buggy row must not be able to grant coins, unlock items, or forge
 * scores. `normalizeProgress` / `normalizeScore` already enforce the catalog and
 * numeric ranges, so they are reused instead of duplicated.
 */
import { normalizeProgress, type Progress } from "./progress";
import { normalizeScore, type HighScore } from "./storage";

/** Shape stored in `snakebyte_profiles.progress`. */
export type RemotePayload = {
  progress: Progress;
  scores: HighScore[];
  /** Client-side schema marker so future migrations can branch on it. */
  v: 1;
};

export function normalizePayload(value: unknown): RemotePayload {
  const raw = (value ?? {}) as Record<string, unknown>;
  const progress = normalizeProgress(raw.progress);
  const scores = Array.isArray(raw.scores)
    ? raw.scores
        .slice(0, 100)
        .map((entry) => normalizeScore(entry))
        .filter((entry): entry is HighScore => entry !== null)
    : [];
  return { progress, scores, v: 1 };
}


/**
 * Chooses between two payloads. The more advanced save wins *as a whole*: XP,
 * coins, counters, and inventory must stay mutually consistent, so individual
 * fields are never mixed across devices. Scores are unioned instead, because a
 * finished run is immutable and cannot conflict.
 */
export function mergePayloads(
  local: RemotePayload,
  remote: RemotePayload,
): { payload: RemotePayload; changedLocally: boolean } {
  // `> 0` keeps the local save on a tie, so an unchanged device does not
  // rewrite its row every time it syncs.
  const winner = compareSaves(remote.progress, local.progress) > 0 ? remote : local;

  const byId = new Map<string, HighScore>();
  for (const entry of [...local.scores, ...remote.scores]) {
    const existing = byId.get(entry.id);
    if (!existing || entry.score > existing.score) byId.set(entry.id, entry);
  }
  const scores = [...byId.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 100);

  return {
    payload: { progress: winner.progress, scores, v: 1 },
    changedLocally: winner === remote,
  };
}

/**
 * Ranks two saves the way a player would: XP first, because it only ever grows
 * and is the real measure of progress. Currency and lifetime counters break ties
 * so two devices with equal XP still converge on one answer.
 *
 * A single weighted number was tried first and was wrong: with a 50M coin cap,
 * a coin-rich but less experienced save outranked a genuinely more advanced one.
 */
export function compareSaves(a: Progress, b: Progress): number {
  const order: [number, number][] = [
    [a.xp, b.xp],
    [a.coins, b.coins],
    [a.stats.runs, b.stats.runs],
    [a.stats.apples, b.stats.apples],
    [a.stats.bestScore, b.stats.bestScore],
    [a.stats.wins ?? 0, b.stats.wins ?? 0],
  ];
  for (const [left, right] of order) {
    if (left !== right) return left > right ? 1 : -1;
  }
  return 0;
}

export function bestOf(scores: readonly HighScore[]): number {
  return scores.reduce((best, entry) => Math.max(best, entry.score), 0);
}
