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
import {
  AURAS,
  BACKGROUNDS,
  CUSTOM_COLOR_PRICE,
  POWER_UPS,
  SKINS,
  normalizeProgress,
  type Progress,
} from "./progress";
import { ACCESSORIES, CHARMS } from "./accessories";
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
/**
 * Which of two saves is further along.
 *
 * Coins used to be compared directly, which made *spending* look like going
 * backwards: buying a skin lowered your coin count, so a stale cloud copy with
 * more coins outranked the device that had just bought something. The merge
 * then restored the old save — item gone, coins refunded — every single time.
 *
 * What matters is not raw coins but **net worth**: coins plus everything spent
 * on permanent inventory. Buying an item converts coins into items at exactly
 * the catalog price, so net worth is unchanged and the purchase is never
 * punished. Spending is still visible through `xp` and the lifetime counters,
 * which only ever grow.
 */
export function netWorth(progress: Progress): number {
  const owns = (list: readonly string[] | undefined, id: string) =>
    Array.isArray(list) && list.includes(id);
  const skins = SKINS.reduce(
    (total, skin) =>
      owns(progress.ownedSkins, skin.id) ? total + skin.price : total,
    0,
  );
  const backgrounds = BACKGROUNDS.reduce(
    (total, bg) =>
      owns(progress.ownedBackgrounds, bg.id) ? total + bg.price : total,
    0,
  );
  const auras = AURAS.reduce(
    (total, aura) =>
      owns(progress.ownedAuras, aura.id) ? total + aura.price : total,
    0,
  );
  const powerUps = POWER_UPS.reduce(
    (total, power) =>
      owns(progress.ownedPowerUps, power.id) ? total + power.price : total,
    0,
  );
  const accessories = ACCESSORIES.reduce(
    (total, item) =>
      owns(progress.ownedAccessories, item.id) ? total + item.price : total,
    0,
  );
  const charms = CHARMS.reduce(
    (total, item) =>
      owns(progress.ownedCharms, item.id) ? total + item.price : total,
    0,
  );
  const customColor = progress.customColorOwned ? CUSTOM_COLOR_PRICE : 0;
  const coins = Number.isFinite(progress.coins) ? progress.coins : 0;
  return (
    coins + skins + backgrounds + auras + powerUps + accessories + charms + customColor
  );
}

export function compareSaves(a: Progress, b: Progress): number {
  const order: [number, number][] = [
    [a.xp, b.xp],
    [a.highestLevelCleared ?? 0, b.highestLevelCleared ?? 0],
    // Net worth instead of raw coins: a purchase is value-neutral, not a loss.
    [netWorth(a), netWorth(b)],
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
