/**
 * Snakebyte progression: levels, worlds, coins, shop catalog, closet loadout,
 * and achievements.
 *
 * Everything here is a pure function over plain data so the rules stay
 * testable and the UI cannot drift from the persisted shape. Persistence lives
 * in `storage.ts`; rendering lives in the menu views.
 */
import type { Mode } from "./engine";
import { isCustomRules, type GameRules } from "./rules";
import {
  ACCESSORIES,
  CHARMS,
  accessoryById,
  charmById,
  ownsAccessory,
  ownsCharm,
  type AccessoryId,
  type CharmId,
} from "./accessories";
import {
  MAX_LEVEL_ID,
  recordClear,
  settleLevel,
  type LevelChallenge,
  type LevelOutcome,
} from "./challenges";

/* ------------------------------------------------------------------ levels */

export const LEVEL_CAP = 100;
/** Career levels extend to the level needed for the Snake God title. */
export const MAX_LEVEL = 10_000_000;
/** World 2 opens as soon as the player completes level 100. */
export const WORLD_TWO_LEVEL = LEVEL_CAP;

/** XP needed to step from `level` to `level + 1`; a slow, bounded climb. */
export function xpForLevel(level: number): number {
  const safe = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  if (safe >= MAX_LEVEL) return Number.POSITIVE_INFINITY;
  return 120 + safe;
}

/** XP accumulated before entering a career level, in constant time. */
function xpBeforeLevel(level: number): number {
  const steps = Math.max(0, Math.min(MAX_LEVEL - 1, Math.floor(level) - 1));
  return steps * 120 + (steps * (steps + 1)) / 2;
}

/** XP earned by one finished run. */
export function runXp(score: number, apples: number, mode: Mode): number {
  const safeScore = Math.max(0, Math.round(score));
  const safeApples = Math.max(0, Math.round(apples));
  const modeBonus = mode === "hard" ? 1.4 : mode === "medium" ? 1.15 : 1;
  return Math.round((safeApples * 6 + safeScore * 0.06 + 12) * modeBonus);
}

/**
 * Survival pay: coins accrue as the run's clock ticks, so simply staying alive
 * is money. Every `SURVIVAL_PAY_SECONDS` of playtime pays `SURVIVAL_PAY_COINS`
 * coins (difficulty-weighted), capped per run so an idle snake can never farm
 * the shop.
 */
export const SURVIVAL_PAY_SECONDS = 10;
export const SURVIVAL_PAY_COINS = 3;
export const SURVIVAL_PAY_CAP_SECONDS = 600;

/** Difficulty weight applied to survival pay. */
export function survivalModeMultiplier(mode: Mode): number {
  return mode === "hard" ? 2 : mode === "medium" ? 1.5 : 1;
}

/**
 * Coins earned for surviving `elapsedMs` of a live run. The HUD shows this
 * number growing while you play; it is paid out with the rest of the run.
 */
export function survivalCoins(elapsedMs: number, mode: Mode): number {
  const seconds = Math.max(0, Math.min(SURVIVAL_PAY_CAP_SECONDS, elapsedMs / 1000));
  const ticks = Math.floor(seconds / SURVIVAL_PAY_SECONDS);
  return Math.round(ticks * SURVIVAL_PAY_COINS * survivalModeMultiplier(mode));
}

/** Coins earned by one finished run (separate from the in-run "money" HUD). */
export function runCoins(score: number, apples: number, mode: Mode): number {
  const safeScore = Math.max(0, Math.round(score));
  const safeApples = Math.max(0, Math.round(apples));
  const modeBonus = mode === "hard" ? 2 : mode === "medium" ? 1.5 : 1;
  return Math.max(1, Math.round((safeApples * 2 + safeScore * 0.04 + 4) * modeBonus));
}

export type LevelState = {
  /** Total XP banked. */
  xp: number;
  level: number;
  /** XP accumulated inside the current level. */
  intoLevel: number;
  /** XP required to leave the current level. */
  required: number;
  /** 0..1 fill for the level bar. */
  progress: number;
  world: 1 | 2;
};

/** Folds lifetime XP into a level, world, and progress bar. */
export function levelState(totalXp: number): LevelState {
  const xp = Math.max(0, Math.floor(totalXp));
  let low = 1;
  let high = MAX_LEVEL;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (xpBeforeLevel(middle) <= xp) low = middle;
    else high = middle - 1;
  }
  const level = low;
  const intoLevel = xp - xpBeforeLevel(level);
  const required = xpForLevel(level);
  return {
    xp,
    level,
    intoLevel,
    required: Number.isFinite(required) ? required : 0,
    progress: Number.isFinite(required) ? Math.min(1, intoLevel / required) : 1,
    world: level >= WORLD_TWO_LEVEL ? 2 : 1,
  };
}

export function worldUnlocked(state: LevelState, world: 1 | 2): boolean {
  return world === 1 || state.level >= WORLD_TWO_LEVEL;
}

/* ------------------------------------------------------------------ catalog */

export type SkinStyle = "cute" | "royal" | "shadow";

export type Skin = {
  id: string;
  price: number;
  /** Base `#rrggbb`; the palette derives the rest. */
  color: string;
  style: SkinStyle;
  /** Free and pre-owned. */
  starter?: boolean;
};

/** Skins are the closet's cosmetic snake designs. */
export const SKINS: readonly Skin[] = [
  { id: "lime", price: 0, color: "#b7eb66", style: "cute", starter: true },
  { id: "mint", price: 120, color: "#63e6be", style: "cute" },
  { id: "cyan", price: 180, color: "#5ed5f5", style: "cute" },
  { id: "violet", price: 260, color: "#bd8cff", style: "cute" },
  { id: "magenta", price: 320, color: "#f07ad9", style: "cute" },
  { id: "coral", price: 420, color: "#ff8f7a", style: "cute" },
  { id: "gold", price: 640, color: "#f5d36b", style: "royal" },
  { id: "midnight", price: 980, color: "#2f3f74", style: "shadow" },
  { id: "peach", price: 1180, color: "#ffbdad", style: "cute" },
  { id: "aqua", price: 1360, color: "#72dfd1", style: "cute" },
  { id: "plum", price: 1540, color: "#a777c7", style: "cute" },
  { id: "cherry", price: 1720, color: "#ec6471", style: "cute" },
] as const;

export type BackgroundId =
  | "forest"
  | "midnight"
  | "sunset"
  | "candy"
  | "borealis"
  | "lava"
  | "circuit"
  | "christmas";

export type Background = {
  id: BackgroundId;
  price: number;
  starter?: boolean;
  /**
   * Only offered and owned during a set month (0-based, like `Date.getMonth`).
   * Seasonal boards are free: they are a reason to open the game that month,
   * not something to buy.
   */
  seasonal?: boolean;
  /** Months the board is available, 0 = January. Absent means all year. */
  months?: readonly number[];
};

export const BACKGROUNDS: readonly Background[] = [
  { id: "forest", price: 0, starter: true },
  { id: "midnight", price: 200 },
  { id: "sunset", price: 360 },
  { id: "candy", price: 520 },
  // Later additions, each a visibly different palette rather than a retint.
  { id: "borealis", price: 700 },
  { id: "lava", price: 880 },
  { id: "circuit", price: 1100 },
  /*
   * Free, and only for December. A seasonal board that costs coins would be
   * pointless — it is the reason to open the game this month, not a purchase.
   */
  { id: "christmas", price: 0, seasonal: true, months: [11] },
] as const;

/**
 * Auras are cosmetic glows painted around the snake while playing. Equipping
 * one is purely visual: it never changes rules or scoring.
 */
export type AuraId = "none" | "aurora" | "ember" | "dream" | "void";

export type Aura = {
  id: AuraId;
  price: number;
  /** Two glow colours, inner then outer. */
  colors: [string, string];
  starter?: boolean;
};

export const AURAS: readonly Aura[] = [
  { id: "none", price: 0, colors: ["transparent", "transparent"], starter: true },
  { id: "aurora", price: 240, colors: ["#7cf0d0", "#4f8dff"] },
  { id: "ember", price: 360, colors: ["#ffd27a", "#ff6a3d"] },
  { id: "dream", price: 480, colors: ["#ffb3f0", "#a06cff"] },
  { id: "void", price: 900, colors: ["#b18cff", "#3a1f6e"] },
] as const;

export function auraById(id: string): Aura | undefined {
  return AURAS.find((aura) => aura.id === id);
}

export type PowerUpId = "extraGrace" | "headStart" | "goldenTouch";

export type PowerUp = {
  id: PowerUpId;
  price: number;
};

/** Passive perks applied to a run while equipped in the closet. */
export const POWER_UPS: readonly PowerUp[] = [
  { id: "extraGrace", price: 150 },
  { id: "headStart", price: 220 },
  { id: "goldenTouch", price: 300 },
] as const;

export type ShopItemId = string;

export function skinById(id: string): Skin | undefined {
  return SKINS.find((skin) => skin.id === id);
}

/**
 * Whether a seasonal board is in season.
 *
 * `month` is injectable so the rules are testable at any date, and so a future
 * "preview next season" toggle would not need a second code path. Absent months
 * means all year; a non-seasonal board is always available.
 */
export function backgroundAvailable(bg: Background, month: number): boolean {
  if (!bg.seasonal) return true;
  if (!bg.months || !bg.months.length) return true;
  return bg.months.includes(month);
}

/**
 * Grants any seasonal board that is in season.
 *
 * Kept out of `normalizeProgress` on purpose: a validator must describe what it
 * was given, never add inventory of its own. This runs once when the app loads,
 * so the grant is visible in the save from then on — and ownership is *kept*
 * afterwards, because taking a board back in January would punish the player for
 * having enjoyed it.
 */
export function grantSeasonalBackgrounds(
  progress: Progress,
  month: number,
): Progress {
  const granted = [...progress.ownedBackgrounds];
  for (const bg of BACKGROUNDS) {
    if (
      bg.seasonal &&
      backgroundAvailable(bg, month) &&
      !granted.includes(bg.id)
    )
      granted.push(bg.id);
  }
  return granted.length === progress.ownedBackgrounds.length
    ? progress
    : { ...progress, ownedBackgrounds: granted };
}

/** The boards a player can see right now. */
export function backgroundsForMonth(month: number): Background[] {
  return BACKGROUNDS.filter((bg) => backgroundAvailable(bg, month));
}

export function backgroundById(id: string): Background | undefined {
  return BACKGROUNDS.find((bg) => bg.id === id);
}

export function powerUpById(id: string): PowerUp | undefined {
  return POWER_UPS.find((power) => power.id === id);
}

/** Resolves the equipped skin, falling back to the free starter design. */
export function resolveSkin(id: string): Skin {
  return skinById(id) ?? SKINS[0];
}

/* -------------------------------------------------------------- progression */

export const PROFILE_NAME_MAX = 20;
export const PROFILE_AVATAR_MAX_CHARS = 24_000;

export function normalizePlayerName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, PROFILE_NAME_MAX);
}

export function normalizeAvatarDataUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > PROFILE_AVATAR_MAX_CHARS) return "";
  return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
    ? value
    : "";
}

/** Career badge title shown alongside the player's level. */
export function playerTitle(level: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  if (safe >= 1_000) return "Snake God";
  if (safe >= 500) return "Serpent Legend";
  if (safe >= 100) return "Apple Champion";
  if (safe >= 10) return "Snake Scout";
  return "Hatchling";
}

export type Progress = {
  /** Player profile metadata is included in the normal synced save. */
  displayName: string;
  avatarDataUrl: string;
  xp: number;
  coins: number;
  /** Lifetime counters used by achievements. */
  stats: {
    runs: number;
    apples: number;
    bestScore: number;
    goldenApples: number;
    nightmareRuns: number;
    bestNightmareScore: number;
    wins: number;
    /** Lifetime milliseconds spent surviving live runs. */
    survivedMs: number;
    /** Longest single run, in milliseconds. */
    bestSurvivalMs: number;
  };
  ownedSkins: string[];
  /** The custom colour well is bought once; absent means not owned. */
  customColorOwned?: boolean;
  /** Legacy/tutorial clear ids. Later progress is stored as a compact frontier. */
  clearedLevels: number[];
  /** Highest sequentially-cleared challenge, keeping the 10M path compact. */
  highestLevelCleared: number;
  ownedAccessories: AccessoryId[];
  ownedCharms: CharmId[];
  equippedAccessory: AccessoryId;
  equippedCharm: CharmId;
  ownedBackgrounds: BackgroundId[];
  ownedPowerUps: PowerUpId[];
  ownedAuras: AuraId[];
  equippedSkin: string;
  equippedBackground: BackgroundId;
  equippedAura: AuraId;
  equippedPowerUps: PowerUpId[];
  unlockedAchievements: string[];
  claimedRewards: string[];
  nightmareUnlocked: boolean;
  nightmareEnabled: boolean;
};

export const MAX_EQUIPPED_POWER_UPS = 2;
export const NIGHTMARE_UNLOCK_TAPS = 5;
export const NIGHTMARE_SPEED_FACTOR = 2.8;

export function defaultProgress(): Progress {
  return {
    displayName: "",
    avatarDataUrl: "",
    xp: 0,
    coins: 0,
    stats: {
      runs: 0,
      apples: 0,
      bestScore: 0,
      goldenApples: 0,
      nightmareRuns: 0,
      bestNightmareScore: 0,
      wins: 0,
      survivedMs: 0,
      bestSurvivalMs: 0,
    },
    ownedSkins: SKINS.filter((skin) => skin.starter).map((skin) => skin.id),
    customColorOwned: false,
    clearedLevels: [],
    highestLevelCleared: 0,
    ownedAccessories: ACCESSORIES.filter((item) => item.starter).map((item) => item.id),
    ownedCharms: CHARMS.filter((item) => item.starter).map((item) => item.id),
    equippedAccessory: "none",
    equippedCharm: "none",
    ownedBackgrounds: BACKGROUNDS.filter((bg) => bg.starter).map((bg) => bg.id),
    ownedPowerUps: [],
    ownedAuras: AURAS.filter((aura) => aura.starter).map((aura) => aura.id),
    equippedSkin: SKINS[0].id,
    equippedBackground: "forest",
    equippedAura: "none",
    equippedPowerUps: [],
    unlockedAchievements: [],
    claimedRewards: [],
    nightmareUnlocked: false,
    nightmareEnabled: false,
  };
}

/**
 * Coerces any persisted value into a valid Progress record. Unknown ids,
 * duplicate entries, and out-of-range numbers are dropped rather than trusted.
 */
export function normalizeProgress(value: unknown): Progress {
  const base = defaultProgress();
  if (!value || typeof value !== "object") return base;
  const raw = value as Record<string, unknown>;
  const num = (input: unknown, min: number, max: number, fallback: number) => {
    if (typeof input !== "number" || !Number.isFinite(input)) return fallback;
    return Math.max(min, Math.min(max, Math.round(input)));
  };
  const rawStats = (raw.stats ?? {}) as Record<string, unknown>;
  const ownedSkins = Array.isArray(raw.ownedSkins)
    ? [...new Set(raw.ownedSkins.filter((id) => typeof id === "string" && skinById(id)))]
    : [];
  const ownedBackgrounds = Array.isArray(raw.ownedBackgrounds)
    ? ([
        ...new Set(
          raw.ownedBackgrounds.filter(
            (id) => typeof id === "string" && backgroundById(id),
          ),
        ),
      ] as BackgroundId[])
    : [];
  const ownedPowerUps = Array.isArray(raw.ownedPowerUps)
    ? ([
        ...new Set(
          raw.ownedPowerUps.filter(
            (id) => typeof id === "string" && powerUpById(id),
          ),
        ),
      ] as PowerUpId[])
    : [];

  const ownedAuras = Array.isArray(raw.ownedAuras)
    ? ([
        ...new Set(
          raw.ownedAuras.filter((id) => typeof id === "string" && auraById(id)),
        ),
      ] as AuraId[])
    : [];
  for (const aura of AURAS)
    if (aura.starter && !ownedAuras.includes(aura.id)) ownedAuras.push(aura.id);

  for (const skin of SKINS) if (skin.starter && !ownedSkins.includes(skin.id)) ownedSkins.push(skin.id);
  for (const bg of BACKGROUNDS)
    if (bg.starter && !ownedBackgrounds.includes(bg.id)) ownedBackgrounds.push(bg.id);

  const equippedSkin =
    typeof raw.equippedSkin === "string" &&
    ownedSkins.includes(raw.equippedSkin) &&
    skinById(raw.equippedSkin)
      ? raw.equippedSkin
      : base.equippedSkin;
  const equippedBackground =
    typeof raw.equippedBackground === "string" &&
    ownedBackgrounds.includes(raw.equippedBackground as BackgroundId) &&
    backgroundById(raw.equippedBackground)
      ? (raw.equippedBackground as BackgroundId)
      : base.equippedBackground;
  const equippedPowerUps = Array.isArray(raw.equippedPowerUps)
    ? ([
        ...new Set(
          raw.equippedPowerUps.filter(
            (id) =>
              typeof id === "string" &&
              powerUpById(id) &&
              ownedPowerUps.includes(id as PowerUpId),
          ),
        ),
      ].slice(0, MAX_EQUIPPED_POWER_UPS) as PowerUpId[])
    : [];

  /*
   * Level clears. Only real level ids survive, deduplicated and sorted, so a
   * hand-edited save cannot claim id 999 for a payout that does not exist.
   */
  const clearedLevels = Array.isArray(raw.clearedLevels)
    ? [
        ...new Set(
          raw.clearedLevels.filter(
            (id): id is number =>
              typeof id === "number" &&
              Number.isInteger(id) &&
              id >= 1 &&
              id <= Math.min(MAX_LEVEL_ID, 30),
          ),
        ),
      ].sort((a, b) => a - b)
    : [];
  let legacyFrontier = 0;
  for (const id of clearedLevels) {
    if (id !== legacyFrontier + 1) break;
    legacyFrontier = id;
  }
  const highestLevelCleared = Math.max(
    legacyFrontier,
    num(raw.highestLevelCleared, 0, MAX_LEVEL_ID, 0),
  );
  const ownedAccessories = Array.isArray(raw.ownedAccessories)
    ? ([
        ...new Set(
          raw.ownedAccessories.filter(
            (id) => typeof id === "string" && accessoryById(id),
          ),
        ),
      ] as AccessoryId[])
    : [];
  for (const item of ACCESSORIES)
    if (item.starter && !ownedAccessories.includes(item.id)) ownedAccessories.push(item.id);
  const ownedCharms = Array.isArray(raw.ownedCharms)
    ? ([
        ...new Set(
          raw.ownedCharms.filter(
            (id) => typeof id === "string" && charmById(id),
          ),
        ),
      ] as CharmId[])
    : [];
  for (const item of CHARMS)
    if (item.starter && !ownedCharms.includes(item.id)) ownedCharms.push(item.id);
  const equippedAccessory =
    typeof raw.equippedAccessory === "string" &&
    accessoryById(raw.equippedAccessory) &&
    ownedAccessories.includes(raw.equippedAccessory as AccessoryId)
      ? (raw.equippedAccessory as AccessoryId)
      : "none";
  const equippedCharm =
    typeof raw.equippedCharm === "string" &&
    charmById(raw.equippedCharm) &&
    ownedCharms.includes(raw.equippedCharm as CharmId)
      ? (raw.equippedCharm as CharmId)
      : "none";

  return {
    displayName: normalizePlayerName(raw.displayName),
    avatarDataUrl: normalizeAvatarDataUrl(raw.avatarDataUrl),
    xp: num(raw.xp, 0, 50_000_000, 0),
    coins: num(raw.coins, 0, 50_000_000, 0),
    clearedLevels,
    highestLevelCleared,
    ownedAccessories,
    ownedCharms,
    equippedAccessory,
    equippedCharm,
    stats: {
      runs: num(rawStats.runs, 0, 1_000_000, 0),
      apples: num(rawStats.apples, 0, 50_000_000, 0),
      bestScore: num(rawStats.bestScore, 0, 9_999_999, 0),
      goldenApples: num(rawStats.goldenApples, 0, 50_000_000, 0),
      nightmareRuns: num(rawStats.nightmareRuns, 0, 1_000_000, 0),
      bestNightmareScore: num(rawStats.bestNightmareScore, 0, 9_999_999, 0),
      wins: num(rawStats.wins, 0, 1_000_000, 0),
      survivedMs: num(rawStats.survivedMs, 0, 2_000_000_000_000, 0),
      bestSurvivalMs: num(
        rawStats.bestSurvivalMs,
        0,
        2_000_000_000_000,
        0,
      ),
    },
    ownedSkins,
    customColorOwned: raw.customColorOwned === true,
    ownedBackgrounds,
    ownedPowerUps,
    ownedAuras,
    equippedSkin,
    equippedBackground,
    equippedAura:
      typeof raw.equippedAura === "string" &&
      ownedAuras.includes(raw.equippedAura as AuraId)
        ? (raw.equippedAura as AuraId)
        : "none",
    equippedPowerUps,
    unlockedAchievements: Array.isArray(raw.unlockedAchievements)
      ? [...new Set(raw.unlockedAchievements.filter((id) => typeof id === "string"))]
      : [],
    claimedRewards: Array.isArray(raw.claimedRewards)
      ? [...new Set(raw.claimedRewards.filter((id) => typeof id === "string"))]
      : [],
    nightmareUnlocked: raw.nightmareUnlocked === true,
    nightmareEnabled: raw.nightmareUnlocked === true && raw.nightmareEnabled === true,
  };
}

export type RunResult = {
  score: number;
  apples: number;
  mode: Mode;
  goldenApples: number;
  nightmare: boolean;
  won: boolean;
  rules: GameRules;
  /** Wall-clock milliseconds the snake stayed alive in this run. */
  survivedMs?: number;
};

export type RunReward = {
  xp: number;
  coins: number;
  levelBefore: LevelState;
  levelAfter: LevelState;
  /** Extra coins granted by levels crossed during this run. */
  levelBonus: number;
  /** Coins granted purely for staying alive. */
  survival: number;
  /** Milliseconds survived, echoed for the run summary. */
  survivedMs: number;
};

/** Level-ups pay a coin bonus so progress always feels rewarding. */
export function levelUpBonus(from: LevelState, to: LevelState): number {
  return Math.max(0, to.level - from.level) * 25;
}

/** Applies one finished run to a progress record, returning the next record. */
export function applyRun(progress: Progress, run: RunResult): { next: Progress; reward: RunReward } {
  const levelBefore = levelState(progress.xp);
  const gainedXp = runXp(run.score, run.apples, run.mode);
  const survivedMs = Math.max(0, Math.round(run.survivedMs ?? 0));
  const gainedSurvival = survivalCoins(survivedMs, run.mode);
  const gainedCoins = runCoins(run.score, run.apples, run.mode) + gainedSurvival;
  const nextXp = Math.min(50_000_000, progress.xp + gainedXp);
  const levelAfter = levelState(nextXp);
  const levelBonus = levelUpBonus(levelBefore, levelAfter);
  const next: Progress = {
    ...progress,
    xp: nextXp,
    coins: Math.min(50_000_000, progress.coins + gainedCoins + levelBonus),
    stats: {
      runs: progress.stats.runs + 1,
      apples: progress.stats.apples + Math.max(0, Math.round(run.apples)),
      bestScore: Math.max(progress.stats.bestScore, Math.round(run.score)),
      goldenApples: progress.stats.goldenApples + Math.max(0, Math.round(run.goldenApples)),
      nightmareRuns: progress.stats.nightmareRuns + (run.nightmare ? 1 : 0),
      bestNightmareScore: run.nightmare
        ? Math.max(progress.stats.bestNightmareScore, Math.round(run.score))
        : progress.stats.bestNightmareScore,
      wins: progress.stats.wins + (run.won ? 1 : 0),
      survivedMs: (progress.stats.survivedMs ?? 0) + survivedMs,
      bestSurvivalMs: Math.max(progress.stats.bestSurvivalMs ?? 0, survivedMs),
    },
  };
  return {
    next,
    reward: {
      xp: gainedXp,
      coins: gainedCoins + levelBonus,
      levelBefore,
      levelAfter,
      levelBonus,
      survival: gainedSurvival,
      survivedMs,
    },
  };
}

/* ------------------------------------------------------------------ economy */

export type PurchaseResult =
  | { ok: true; next: Progress }
  | { ok: false; reason: "unknown" | "owned" | "coins" };

export type PurchaseKind =
  | "skin"
  | "background"
  | "powerUp"
  | "aura"
  | "accessory"
  | "charm";

/** Buys a shop item and adds it to the closet inventory. */
export function purchase(progress: Progress, kind: PurchaseKind, id: string): PurchaseResult {
  const catalog =
    kind === "skin"
      ? SKINS.find((item) => item.id === id)
      : kind === "background"
        ? BACKGROUNDS.find((item) => item.id === id)
        : kind === "aura"
          ? AURAS.find((item) => item.id === id)
          : kind === "accessory"
            ? ACCESSORIES.find((item) => item.id === id)
            : kind === "charm"
              ? CHARMS.find((item) => item.id === id)
              : POWER_UPS.find((item) => item.id === id);
  if (!catalog) return { ok: false, reason: "unknown" };
  const owned =
    kind === "skin"
      ? progress.ownedSkins.includes(id)
      : kind === "background"
        ? progress.ownedBackgrounds.includes(id as BackgroundId)
        : kind === "aura"
          ? (progress.ownedAuras ?? []).includes(id as AuraId)
          : kind === "accessory"
            ? ownsAccessory(progress.ownedAccessories, id as AccessoryId)
            : kind === "charm"
              ? ownsCharm(progress.ownedCharms, id as CharmId)
              : progress.ownedPowerUps.includes(id as PowerUpId);
  if (owned) return { ok: false, reason: "owned" };
  if (progress.coins < catalog.price) return { ok: false, reason: "coins" };
  const next: Progress = {
    ...progress,
    coins: progress.coins - catalog.price,
    ownedSkins: kind === "skin" ? [...progress.ownedSkins, id] : progress.ownedSkins,
    ownedBackgrounds:
      kind === "background"
        ? [...progress.ownedBackgrounds, id as BackgroundId]
        : progress.ownedBackgrounds,
    ownedPowerUps:
      kind === "powerUp"
        ? [...progress.ownedPowerUps, id as PowerUpId]
        : progress.ownedPowerUps,
    ownedAuras:
      kind === "aura"
        ? [...(progress.ownedAuras ?? ["none"]), id as AuraId]
        : (progress.ownedAuras ?? ["none"]),
    ownedAccessories:
      kind === "accessory"
        ? [...(progress.ownedAccessories ?? []), id as AccessoryId]
        : (progress.ownedAccessories ?? []),
    ownedCharms:
      kind === "charm"
        ? [...(progress.ownedCharms ?? []), id as CharmId]
        : (progress.ownedCharms ?? []),
  };
  return { ok: true, next };
}

/** A palette colour is usable only when its matching catalog skin is owned. */
export function ownsSkinColor(progress: Progress, hex: string): boolean {
  const normalized = hex.toLowerCase();
  return SKINS.some(
    (skin) =>
      skin.color.toLowerCase() === normalized &&
      progress.ownedSkins.includes(skin.id),
  );
}

/** Retained only for net-worth compatibility with legacy saves; no colour well is sold. */
export const CUSTOM_COLOR_PRICE = 700;

export function equipSkin(progress: Progress, id: string): Progress {
  if (!progress.ownedSkins.includes(id)) return progress;
  return { ...progress, equippedSkin: id };
}

export function equipAura(progress: Progress, id: AuraId): Progress {
  if (!(progress.ownedAuras ?? ["none"]).includes(id)) return progress;
  return { ...progress, equippedAura: id };
}

/**
 * Pays out a finished level.
 *
 * Two separate guards, because they protect different things: `settleLevel`
 * decides the rate (first clear vs replay vs nothing), while `recordClear` is
 * what makes a level "already cleared" next time. Both are pure, and the pair is
 * what stops a double-payout — a second settle for the same level sees the id in
 * `clearedLevels` and pays only the replay rate.
 */
export function applyLevelResult(
  progress: Progress,
  level: LevelChallenge,
  won: boolean,
): { next: Progress; outcome: LevelOutcome } {
  const frontier = progress.highestLevelCleared ?? 0;
  const alreadyCleared = level.id <= frontier || progress.clearedLevels.includes(level.id);
  const outcome = settleLevel(level, won, alreadyCleared);
  const nextFrontier = won ? Math.max(frontier, level.id) : frontier;
  const next: Progress = {
    ...progress,
    coins: Math.min(50_000_000, progress.coins + outcome.coins),
    highestLevelCleared: nextFrontier,
    // Preserve the compact legacy list for the authored opening chapter only.
    clearedLevels:
      won && level.id <= 30
        ? recordClear(progress.clearedLevels, level.id)
        : progress.clearedLevels,
  };
  return { next, outcome };
}

/** Wears an accessory the player owns. Unowned requests change nothing. */
export function equipAccessory(
  progress: Progress,
  id: AccessoryId,
): Progress {
  if (!ownsAccessory(progress.ownedAccessories, id)) return progress;
  return { ...progress, equippedAccessory: id };
}

/**
 * Equips the single charm slot.
 *
 * Passing `"none"` clears it. There is exactly one slot on purpose: charms are
 * mechanical, and letting several stack would let a player remove the challenge
 * a level was built around.
 */
export function equipCharm(progress: Progress, id: CharmId): Progress {
  if (!ownsCharm(progress.ownedCharms, id)) return progress;
  return { ...progress, equippedCharm: id };
}

export function equipBackground(progress: Progress, id: BackgroundId): Progress {
  if (!progress.ownedBackgrounds.includes(id)) return progress;
  return { ...progress, equippedBackground: id };
}

/** Toggles one perk, respecting the owned inventory and the slot limit. */
export function togglePowerUp(progress: Progress, id: PowerUpId): Progress {
  if (!progress.ownedPowerUps.includes(id)) return progress;
  const equipped = progress.equippedPowerUps.includes(id)
    ? progress.equippedPowerUps.filter((item) => item !== id)
    : progress.equippedPowerUps.length >= MAX_EQUIPPED_POWER_UPS
      ? [...progress.equippedPowerUps.slice(1), id]
      : [...progress.equippedPowerUps, id];
  return { ...progress, equippedPowerUps: equipped };
}

/**
 * Applies equipped perks to the player's rule set. The result still goes
 * through `normalizeGameRules`, and saved leaderboard entries keep the base
 * rules so perks cannot forge an impossible score.
 */
export function applyLoadout(rules: GameRules, powerUps: readonly PowerUpId[]): GameRules {
  const next: GameRules = { ...rules };
  if (powerUps.includes("extraGrace")) next.wallGraceMs = Math.min(5_000, next.wallGraceMs + 600);
  if (powerUps.includes("headStart"))
    next.startingLength = Math.min(next.maxLength, next.startingLength + 2);
  if (powerUps.includes("goldenTouch")) next.goldenEvery = Math.max(2, next.goldenEvery - 1);
  return next;
}

/* ------------------------------------------------------------- achievements */

export type AchievementId =
  | "firstBite"
  | "appleTen"
  | "appleHundred"
  | "runFive"
  | "scoreThousand"
  | "levelTen"
  | "levelFifty"
  | "worldTwo"
  | "goldenTen"
  | "nightmareFirst"
  | "nightmareAce"
  | "victory"
  | "shopper"
  | "glowUp"
  | "collector"
  | "survivor"
  | "endurance";

export type Achievement = {
  id: AchievementId;
  reward: number;
  /** Returns true when the milestone has been met. */
  test: (progress: Progress) => boolean;
};

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "firstBite", reward: 20, test: (p) => p.stats.apples >= 1 },
  { id: "appleTen", reward: 40, test: (p) => p.stats.apples >= 10 },
  { id: "appleHundred", reward: 120, test: (p) => p.stats.apples >= 100 },
  { id: "runFive", reward: 60, test: (p) => p.stats.runs >= 5 },
  { id: "scoreThousand", reward: 150, test: (p) => p.stats.bestScore >= 1_000 },
  { id: "levelTen", reward: 100, test: (p) => levelState(p.xp).level >= 10 },
  { id: "levelFifty", reward: 300, test: (p) => levelState(p.xp).level >= 50 },
  { id: "worldTwo", reward: 800, test: (p) => levelState(p.xp).level >= WORLD_TWO_LEVEL },
  { id: "goldenTen", reward: 120, test: (p) => p.stats.goldenApples >= 10 },
  { id: "nightmareFirst", reward: 200, test: (p) => p.stats.nightmareRuns >= 1 },
  { id: "nightmareAce", reward: 500, test: (p) => p.stats.bestNightmareScore >= 500 },
  { id: "victory", reward: 250, test: (p) => p.stats.wins >= 1 },
  {
    id: "shopper",
    reward: 80,
    test: (p) =>
      p.ownedSkins.length +
        p.ownedBackgrounds.length +
        p.ownedPowerUps.length +
        Math.max(0, (p.ownedAuras ?? []).length - 1) >=
      3,
  },
  { id: "glowUp", reward: 260, test: (p) => (p.ownedAuras ?? []).length >= 3 },
  // Staying alive is its own skill: a minute in one run, then ten minutes total.
  {
    id: "survivor",
    reward: 180,
    test: (p) => (p.stats.bestSurvivalMs ?? 0) >= 60_000,
  },
  {
    id: "endurance",
    reward: 420,
    test: (p) => (p.stats.survivedMs ?? 0) >= 600_000,
  },
  {
    id: "collector",
    reward: 600,
    test: (p) =>
      SKINS.every((skin) => p.ownedSkins.includes(skin.id)) &&
      BACKGROUNDS.every((bg) => p.ownedBackgrounds.includes(bg.id)),
  },
] as const;

export function achievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((item) => item.id === id);
}

/** Marks every newly satisfied achievement and pays its reward exactly once. */
export function settleAchievements(progress: Progress): {
  next: Progress;
  unlocked: Achievement[];
  reward: number;
} {
  const unlocked = ACHIEVEMENTS.filter(
    (item) =>
      !progress.unlockedAchievements.includes(item.id) && item.test(progress),
  );
  if (!unlocked.length) return { next: progress, unlocked: [], reward: 0 };
  const reward = unlocked.reduce((sum, item) => sum + item.reward, 0);
  return {
    next: {
      ...progress,
      coins: Math.min(50_000_000, progress.coins + reward),
      unlockedAchievements: [
        ...progress.unlockedAchievements,
        ...unlocked.map((item) => item.id),
      ],
    },
    unlocked,
    reward,
  };
}

/* ---------------------------------------------------------------- nightmare */

/** Five taps on the build stamp unlock the secret mode. */
export function registerNightmareTap(progress: Progress, taps: number): {
  progress: Progress;
  unlockedNow: boolean;
} {
  if (progress.nightmareUnlocked) return { progress, unlockedNow: false };
  if (taps < NIGHTMARE_UNLOCK_TAPS) return { progress, unlockedNow: false };
  return {
    progress: { ...progress, nightmareUnlocked: true, nightmareEnabled: true },
    unlockedNow: true,
  };
}

export function setNightmareEnabled(progress: Progress, enabled: boolean): Progress {
  if (!progress.nightmareUnlocked) return progress;
  return { ...progress, nightmareEnabled: enabled };
}

/** Shortens the engine tick while Nightmare Mode is active. */
export function nightmareInterval(intervalMs: number): number {
  return Math.max(22, Math.round(intervalMs / NIGHTMARE_SPEED_FACTOR));
}

/** Custom-rule runs are tracked so shared leaderboard cards stay honest. */
export function rulesSnapshot(rules: GameRules) {
  return { custom: isCustomRules(rules), rules };
}
