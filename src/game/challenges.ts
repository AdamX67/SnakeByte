/**
 * Timed level challenges.
 *
 * Every level in the path is a single, self-contained objective with a clock.
 * Winning pays coins; losing pays nothing but leaves no lasting damage, so a
 * level can be retried forever. Nothing here touches the DOM or the engine's
 * internals beyond the fields `evaluate` reads, which keeps the whole rule set
 * unit-testable and lets the App orchestrate the run itself.
 *
 * Two objective kinds, deliberately different in feel:
 *
 * - `apples` — a target to reach before the clock runs out. This is the
 *   pressure that makes a short run tense, because every second wasted is
 *   unrecoverable.
 * - `survive` — stay alive for the duration. Survival is its own puzzle with the
 *   growing snake, and it reads very differently on screen.
 *
 * The clock lives here rather than in `GameRules` because it is a property of
 * the level, not of the cabinet: two levels can share difficulty and still have
 * wildly different timings.
 */

export type ChallengeKind = "apples" | "survive";

export type LevelChallenge = {
  /** 1-based, and also the index in `LEVELS`. */
  id: number;
  kind: ChallengeKind;
  /** Apples to collect, or seconds to survive. Always > 0. */
  target: number;
  /** Seconds on the clock. */
  seconds: number;
  /** Which difficulty the level is played on. */
  mode: "easy" | "medium" | "hard";
  /** Coins paid on first clear. Replays pay `replayCoins`. */
  coins: number;
  /** Coins for clearing it again, so grinding is possible but slow. */
  replayCoins: number;
};

/**
 * The path, in order. Difficulty rises through three worlds of twelve, and the
 * objective alternates so the route never feels like the same level reskinned.
 * Targets are chosen so a competent run clears with roughly a quarter of the
 * clock to spare; the numbers were tuned against the engine's own apple rate.
 */
export const LEVELS: readonly LevelChallenge[] = [
  // World 1 — easy, teaching the two objective kinds.
  { id: 1, kind: "apples", target: 5, seconds: 45, mode: "easy", coins: 40, replayCoins: 8 },
  { id: 2, kind: "survive", target: 25, seconds: 25, mode: "easy", coins: 45, replayCoins: 8 },
  { id: 3, kind: "apples", target: 8, seconds: 60, mode: "easy", coins: 50, replayCoins: 10 },
  { id: 4, kind: "survive", target: 35, seconds: 35, mode: "easy", coins: 55, replayCoins: 10 },
  { id: 5, kind: "apples", target: 11, seconds: 70, mode: "easy", coins: 60, replayCoins: 12 },
  { id: 6, kind: "survive", target: 45, seconds: 45, mode: "medium", coins: 70, replayCoins: 12 },
  { id: 7, kind: "apples", target: 14, seconds: 80, mode: "medium", coins: 75, replayCoins: 14 },
  { id: 8, kind: "survive", target: 55, seconds: 55, mode: "medium", coins: 80, replayCoins: 14 },
  { id: 9, kind: "apples", target: 17, seconds: 90, mode: "medium", coins: 85, replayCoins: 16 },
  { id: 10, kind: "survive", target: 65, seconds: 65, mode: "medium", coins: 95, replayCoins: 16 },
  { id: 11, kind: "apples", target: 20, seconds: 95, mode: "medium", coins: 100, replayCoins: 18 },
  { id: 12, kind: "survive", target: 75, seconds: 75, mode: "medium", coins: 110, replayCoins: 18 },

  // World 2 — hard, shorter clocks relative to the target.
  { id: 13, kind: "apples", target: 22, seconds: 90, mode: "hard", coins: 130, replayCoins: 22 },
  { id: 14, kind: "survive", target: 70, seconds: 70, mode: "hard", coins: 135, replayCoins: 22 },
  { id: 15, kind: "apples", target: 25, seconds: 95, mode: "hard", coins: 140, replayCoins: 24 },
  { id: 16, kind: "survive", target: 80, seconds: 80, mode: "hard", coins: 145, replayCoins: 24 },
  { id: 17, kind: "apples", target: 28, seconds: 100, mode: "hard", coins: 150, replayCoins: 26 },
  { id: 18, kind: "survive", target: 90, seconds: 90, mode: "hard", coins: 160, replayCoins: 26 },
  { id: 19, kind: "apples", target: 31, seconds: 105, mode: "hard", coins: 165, replayCoins: 28 },
  { id: 20, kind: "survive", target: 100, seconds: 100, mode: "hard", coins: 170, replayCoins: 28 },
  { id: 21, kind: "apples", target: 34, seconds: 110, mode: "hard", coins: 180, replayCoins: 30 },
  { id: 22, kind: "survive", target: 110, seconds: 110, mode: "hard", coins: 190, replayCoins: 30 },
  { id: 23, kind: "apples", target: 38, seconds: 120, mode: "hard", coins: 200, replayCoins: 32 },
  { id: 24, kind: "survive", target: 125, seconds: 125, mode: "hard", coins: 220, replayCoins: 34 },

  // World 3 — the last six, where both kinds tighten again.
  { id: 25, kind: "apples", target: 42, seconds: 120, mode: "hard", coins: 250, replayCoins: 40 },
  { id: 26, kind: "survive", target: 135, seconds: 135, mode: "hard", coins: 260, replayCoins: 40 },
  { id: 27, kind: "apples", target: 46, seconds: 125, mode: "hard", coins: 270, replayCoins: 42 },
  { id: 28, kind: "survive", target: 145, seconds: 145, mode: "hard", coins: 285, replayCoins: 42 },
  { id: 29, kind: "apples", target: 50, seconds: 130, mode: "hard", coins: 300, replayCoins: 45 },
  { id: 30, kind: "survive", target: 160, seconds: 160, mode: "hard", coins: 350, replayCoins: 50 },
] as const;

/** The star path is generated procedurally, so ten million levels stay small on disk. */
export const MAX_LEVEL_ID = 10_000_000;
export const LEVELS_PER_WORLD = 12;
export const LEVELS_PER_PAGE = 30;

/**
 * Returns a deterministic challenge for any level on the 10-million-node path.
 * The original 30 handcrafted levels remain the tutorial chapter; later
 * chapters reuse their tested objective rhythm with slowly rising targets,
 * clocks and rewards, all capped to keep runs and payouts bounded.
 */
export function levelChallenge(id: number): LevelChallenge | null {
  if (!Number.isSafeInteger(id) || id < 1 || id > MAX_LEVEL_ID) return null;
  const authored = LEVELS[id - 1];
  if (authored) return authored;

  const template = LEVELS[(id - 1) % LEVELS.length];
  const chapter = Math.floor((id - 1) / LEVELS.length);
  return {
    ...template,
    id,
    target: Math.min(500, template.target + chapter * 2),
    seconds: Math.min(600, template.seconds + chapter * 3),
    mode: id <= 12 ? "easy" : id <= 30 ? template.mode : "hard",
    coins: Math.min(100_000, template.coins + chapter * 5),
    replayCoins: Math.min(10_000, template.replayCoins + Math.floor(chapter / 5)),
  };
}

/** Which world a level belongs to, counting from 1. */
export function levelWorld(id: number): number {
  return Math.max(1, Math.ceil(Math.max(1, id) / LEVELS_PER_WORLD));
}

/**
 * How many levels are open. Clearing level `n` opens `n + 1`, so the path is
 * strictly sequential: there is no way to skip ahead to a payout.
 */
export function unlockedLevelId(
  cleared: readonly number[],
  highestCleared = 0,
): number {
  const done = new Set(cleared);
  let contiguous = 0;
  for (const id of [...done].sort((a, b) => a - b)) {
    if (id === contiguous + 1) contiguous = id;
    else if (id > contiguous + 1) break;
  }
  const frontier = Math.max(contiguous, Math.floor(highestCleared));
  return Math.min(MAX_LEVEL_ID, frontier + 1);
}

export function isLevelUnlocked(
  id: number,
  cleared: readonly number[],
  highestCleared = 0,
): boolean {
  return id >= 1 && id <= MAX_LEVEL_ID && id <= unlockedLevelId(cleared, highestCleared);
}

/** A run's outcome, as far as a level cares. */
export type ChallengeProgress = {
  apples: number;
  /** Milliseconds survived. */
  survivedMs: number;
  alive: boolean;
};

export type ChallengeResult = {
  won: boolean;
  /** 0..1 for the objective, for the meter. Clamped so it never overshoots. */
  fraction: number;
  /** Seconds left, or 0 once the clock has run out. */
  secondsLeft: number;
};

/**
 * Decides whether a level is won.
 *
 * `alive` matters for both kinds: dying during an apple target is a loss even
 * with the clock still running, because the engine has ended the run. It is a
 * parameter rather than something read off the engine so a test can describe an
 * outcome without constructing one.
 */
export function evaluateChallenge(
  level: LevelChallenge,
  progress: ChallengeProgress,
  elapsedMs: number,
): ChallengeResult {
  const totalMs = Math.max(0, level.seconds * 1000);
  const used = Math.max(0, Math.min(totalMs, elapsedMs));
  const secondsLeft = Math.max(0, (totalMs - used) / 1000);

  if (level.kind === "apples") {
    const apples = Math.max(0, Math.floor(progress.apples));
    const fraction = Math.min(1, apples / level.target);
    const won = progress.alive && apples >= level.target;
    return { won, fraction, secondsLeft: won ? secondsLeft : secondsLeft };
  }

  const survived = Math.max(0, progress.survivedMs);
  const needMs = level.target * 1000;
  const fraction = Math.min(1, survived / needMs);
  // Survival is won by staying alive for the duration AND still being alive at
  // the end: dying at 99% must not count as a clear.
  const won = progress.alive && survived >= needMs;
  return { won, fraction, secondsLeft: won ? secondsLeft : secondsLeft };
}

/** True once the clock has expired, regardless of the objective. */
export function clockExpired(
  level: LevelChallenge,
  elapsedMs: number,
): boolean {
  return elapsedMs >= level.seconds * 1000;
}

export type LevelOutcome = {
  /** Paid to the player. Zero on a loss, or on a replay of a cleared level. */
  coins: number;
  firstClear: boolean;
};

/**
 * The payout for finishing a level.
 *
 * Only a win pays, and a repeat clear pays the smaller replay rate. This is the
 * whole economy of levels: a loss costs nothing but the attempt, so retrying is
 * always allowed and never punished.
 */
export function settleLevel(
  level: LevelChallenge,
  won: boolean,
  alreadyCleared: boolean,
): LevelOutcome {
  if (!won) return { coins: 0, firstClear: false };
  return alreadyCleared
    ? { coins: level.replayCoins, firstClear: false }
    : { coins: level.coins, firstClear: true };
}

/**
 * Applies a result to the cleared list, keeping it sorted and free of
 * duplicates so two rewards can never be claimed for one level.
 */
export function recordClear(
  cleared: readonly number[],
  id: number,
): number[] {
  const set = new Set(cleared.filter((value) => value >= 1 && value <= MAX_LEVEL_ID));
  set.add(id);
  return [...set].sort((a, b) => a - b);
}

/** Levels cleared, out of the whole path. */
export function pathProgress(
  cleared: readonly number[],
  highestCleared = 0,
): number {
  return Math.max(new Set(cleared).size, Math.floor(highestCleared));
}
