import { isPersistenceTrusted } from "./integrity";
import { MODES, type Mode } from "./engine";
import {
  DEFAULT_LANGUAGE,
  normalizeLanguage,
  type LanguageCode,
} from "./i18n";
import { DEFAULT_SNAKE_COLOR, normalizeSnakeColor } from "./snakeColor";
import {
  backgroundById,
  defaultProgress,
  normalizeProgress,
  type BackgroundId,
  type Progress,
} from "./progress";
import {
  CUSTOM_BACKGROUND_ID,
  normalizeCustomBackground,
  type CustomBackground,
} from "./customBackground";
import {
  normalizeDisplaySize,
  type DisplaySize,
} from "./display";
import {
  DEFAULT_GAME_RULES,
  expectedRunScore,
  isCustomRules,
  normalizeGameRules,
  type GameRules,
} from "./rules";

const PREFIX = "bitarcade.snakebyte.v1.";
const SCORES_KEY = "scores";
const SNAKE_COLOR_KEY = "snakeColor";
const RULES_KEY = "rules";
const THEME_KEY = "theme";
const LANGUAGE_KEY = "language";
const CHAT_NICK_KEY = "chatNick";
const CHAT_OPEN_KEY = "chatOpen";
const PROGRESS_KEY = "progress";
/**
 * Uploaded pictures live beside progress, never inside it. They are device-local
 * by design: the account sync merges whole save records and a picture would make
 * every push huge and let another device overwrite it.
 */
const CUSTOM_BACKGROUND_KEY = "customBackground";
/** Which preset or picture is equipped. Also device-local, for the same reason. */
const BACKGROUND_CHOICE_KEY = "backgroundChoice";
/** Display preference: how much of the window the cabinet takes. */
const DISPLAY_SIZE_KEY = "displaySize";
const PANEL_TAB_KEY = "panelTab";
const CHAT_CHANNEL_KEY = "chatChannel";
const LEGACY_NETWORK_KEYS = ["liveEntries", "liveProfile", "best"];
export const MAX_SAVED_RUNS = 20;
export const RESERVED_CLASSIC_SLOTS = 5;
export const MAX_STORED_CHARS = 100_000;
/**
 * Custom `maxLength` caps and recoverable wall/body fragment losses let runs
 * legitimately collect far more than `COLS * ROWS` apples while remaining
 * bounded against runaway score inputs.
 */
export const MAX_APPLES = 10_000;
const MIN_DATE = Date.UTC(2024, 0, 1);
const FUTURE_ALLOWANCE_MS = 5 * 60_000;

export type Theme = "dark" | "light";

export type HighScore = {
  id: string;
  score: number;
  mode: Mode;
  apples: number;
  date: number;
  /** Optional for scores saved before custom rules existed. */
  rules?: GameRules;
};

function safeRead(key: string): string | null {
  if (!isPersistenceTrusted()) return null;
  try {
    const value = localStorage.getItem(PREFIX + key);
    return value !== null && value.length <= MAX_STORED_CHARS ? value : null;
  } catch {
    return null;
  }
}

export const INTEGRITY_BASELINE_KEY = "integrityBaseline";
/** Session key the Supabase client persists its tokens under. */
export const SESSION_KEY = "authSession";

export function readSetting<T>(key: string, fallback: T): T {
  const saved = safeRead(key);
  if (saved === null) return fallback;
  try {
    return JSON.parse(saved) as T;
  } catch {
    return fallback;
  }
}

export function saveSetting(key: string, value: unknown) {
  if (!isPersistenceTrusted()) return;
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length <= MAX_STORED_CHARS)
      localStorage.setItem(PREFIX + key, serialized);
  } catch {
    /* Play also works without storage. */
  }
}

export function readTheme(): Theme {
  const savedTheme = readSetting<unknown>(THEME_KEY, "dark");
  return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "dark";
}

export function saveTheme(theme: Theme) {
  saveSetting(THEME_KEY, theme);
}

export function readLanguage(): LanguageCode {
  return normalizeLanguage(readSetting<unknown>(LANGUAGE_KEY, DEFAULT_LANGUAGE));
}

export function saveLanguage(language: unknown): LanguageCode {
  const normalized = normalizeLanguage(language);
  saveSetting(LANGUAGE_KEY, normalized);
  return normalized;
}

/** Chat nickname is cosmetic and stored only in this browser. */
export function readChatNickname(): string {
  const saved = readSetting<unknown>(CHAT_NICK_KEY, "");
  return typeof saved === "string" ? saved.slice(0, 16).replace(/\s+/g, " ").trim() : "";
}

export function saveChatNickname(nickname: string) {
  saveSetting(CHAT_NICK_KEY, nickname.slice(0, 16).replace(/\s+/g, " ").trim());
}

/** Chat is collapsed by default on small screens; the choice persists. */
export function readChatOpen(): boolean {
  return readSetting<unknown>(CHAT_OPEN_KEY, false) === true;
}

export function saveChatOpen(open: boolean) {
  saveSetting(CHAT_OPEN_KEY, open);
}

/**
 * The local chat room: a `{ [messageId]: row }` record. Rows are validated by
 * `localChat.ts` on every read, so this adapter only enforces shape and size.
 */
export function readChatChannel(): Record<string, unknown> {
  const saved = readSetting<unknown>(CHAT_CHANNEL_KEY, {});
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  return saved as Record<string, unknown>;
}

export function writeChatChannel(rows: Record<string, unknown>) {
  saveSetting(CHAT_CHANNEL_KEY, rows);
}

/** Remove network-era artifacts from older releases; never touch local scores. */
export function cleanupLegacyRemoteData() {
  if (!isPersistenceTrusted()) return;
  try {
    for (const key of LEGACY_NETWORK_KEYS)
      localStorage.removeItem(PREFIX + key);
  } catch {
    /* Nothing to clean when storage is unavailable. */
  }
}

export function readMode(): Mode {
  const saved = readSetting<unknown>("mode", "easy");
  return typeof saved === "string" &&
    Object.prototype.hasOwnProperty.call(MODES, saved)
    ? (saved as Mode)
    : "easy";
}

export function readSnakeColor(): string {
  return (
    normalizeSnakeColor(
      readSetting<unknown>(SNAKE_COLOR_KEY, DEFAULT_SNAKE_COLOR),
    ) ?? DEFAULT_SNAKE_COLOR
  );
}

export function saveSnakeColor(value: unknown): string | null {
  const normalized = normalizeSnakeColor(value);
  if (!normalized) return null;
  saveSetting(SNAKE_COLOR_KEY, normalized);
  return normalized;
}

/** Progression, shop, closet, and achievements, validated shape and all. */
export function readProgress(): Progress {
  return normalizeProgress(readSetting<unknown>(PROGRESS_KEY, defaultProgress()));
}

/** The uploaded picture, already validated, or null when there is none. */
export function readCustomBackground(): CustomBackground | null {
  return normalizeCustomBackground(
    readSetting<unknown>(CUSTOM_BACKGROUND_KEY, null),
  );
}

export function saveCustomBackground(value: CustomBackground | null): boolean {
  if (!isPersistenceTrusted()) return false;
  try {
    if (value === null) {
      localStorage.removeItem(PREFIX + CUSTOM_BACKGROUND_KEY);
      return true;
    }
    const normalized = normalizeCustomBackground(value);
    if (!normalized) return false;
    localStorage.setItem(
      PREFIX + CUSTOM_BACKGROUND_KEY,
      JSON.stringify(normalized),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * What the board is showing. Stored separately from `Progress` so that
 * equipping a picture never has to touch — or be overwritten by — the synced
 * save record. Unknown values fall back to the default preset.
 */
export function readBackgroundChoice(): BackgroundChoice {
  const raw = readSetting<unknown>(BACKGROUND_CHOICE_KEY, null);
  if (raw === CUSTOM_BACKGROUND_ID) return CUSTOM_BACKGROUND_ID;
  if (typeof raw === "string" && backgroundById(raw)) {
    return raw as BackgroundId;
  }
  return "forest";
}

export function readDisplaySize(): DisplaySize {
  return normalizeDisplaySize(readSetting<unknown>(DISPLAY_SIZE_KEY, null));
}

export function saveDisplaySize(value: DisplaySize) {
  saveSetting(DISPLAY_SIZE_KEY, value);
}

export function saveBackgroundChoice(value: BackgroundChoice) {
  saveSetting(BACKGROUND_CHOICE_KEY, value);
}

export function saveProgress(value: Progress): boolean {
  if (!isPersistenceTrusted()) return false;
  try {
    const normalized = normalizeProgress(value);
    const serialized = JSON.stringify(normalized);
    if (serialized.length > MAX_STORED_CHARS) return false;
    localStorage.setItem(PREFIX + PROGRESS_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

/** A preset id, or the id standing for the player's own uploaded picture. */
export type BackgroundChoice = BackgroundId | typeof CUSTOM_BACKGROUND_ID;

export type PanelTab = "levels" | "shop" | "closet" | "settings";
export const PANEL_TABS: readonly PanelTab[] = [
  "levels",
  "shop",
  "closet",
  "settings",
];

export function readPanelTab(): PanelTab {
  const saved = readSetting<unknown>(PANEL_TAB_KEY, "levels");
  return typeof saved === "string" && PANEL_TABS.includes(saved as PanelTab)
    ? (saved as PanelTab)
    : "levels";
}

export function savePanelTab(tab: PanelTab) {
  saveSetting(PANEL_TAB_KEY, tab);
}

export function readGameRules(): GameRules {
  return normalizeGameRules(
    readSetting<unknown>(RULES_KEY, DEFAULT_GAME_RULES),
  );
}

export function saveGameRules(value: unknown) {
  saveSetting(RULES_KEY, normalizeGameRules(value));
}

/**
 * The score a run must have for its mode and apple count. This mirrors the
 * engine's golden-apple rule and rejects casually edited or corrupted local
 * records. It is an integrity check, not a trust boundary: a person can always
 * edit their own storage, but this board never ranks anyone else.
 */
export function expectedScore(mode: Mode, apples: number) {
  return expectedRunScore(DEFAULT_GAME_RULES, mode, apples);
}

export function normalizeScore(value: unknown): HighScore | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Partial<HighScore>;
  const now = Date.now();
  if (
    typeof entry.id !== "string" ||
    !/^[a-zA-Z0-9_-]{8,96}$/.test(entry.id) ||
    typeof entry.mode !== "string" ||
    !Object.prototype.hasOwnProperty.call(MODES, entry.mode) ||
    typeof entry.apples !== "number" ||
    !Number.isInteger(entry.apples) ||
    entry.apples < 1 ||
    entry.apples > MAX_APPLES ||
    typeof entry.score !== "number" ||
    !Number.isInteger(entry.score) ||
    entry.score < 1 ||
    entry.score > 9_999_999 ||
    entry.score !==
      expectedRunScore(
        normalizeGameRules(entry.rules ?? DEFAULT_GAME_RULES),
        entry.mode as Mode,
        entry.apples,
      ) ||
    typeof entry.date !== "number" ||
    !Number.isFinite(entry.date) ||
    entry.date < MIN_DATE ||
    entry.date > now + FUTURE_ALLOWANCE_MS
  )
    return null;
  // Copy only validated fields so unexpected properties cannot travel through.
  return {
    id: entry.id,
    score: entry.score,
    mode: entry.mode as Mode,
    apples: entry.apples,
    date: entry.date,
    rules: normalizeGameRules(entry.rules ?? DEFAULT_GAME_RULES),
  };
}

export function sortScores(entries: HighScore[]) {
  return [...entries].sort(
    (a, b) => b.score - a.score || a.date - b.date || a.id.localeCompare(b.id),
  );
}

/**
 * Caps the leaderboard at `MAX_SAVED_RUNS` while reserving up to
 * `RESERVED_CLASSIC_SLOTS` entries for Classic-rule runs so high-multiplier
 * custom runs cannot evict every Classic personal best.
 */
export function selectLeaderboardRuns(entries: HighScore[]): HighScore[] {
  const sorted = sortScores(entries);
  if (sorted.length <= MAX_SAVED_RUNS) return sorted;

  const top = sorted.slice(0, MAX_SAVED_RUNS);
  const classicRuns = sorted.filter((entry) => !isCustomRules(entry.rules));
  const targetClassicCount = Math.min(
    RESERVED_CLASSIC_SLOTS,
    classicRuns.length,
  );
  const currentClassicCount = top.filter(
    (entry) => !isCustomRules(entry.rules),
  ).length;
  if (currentClassicCount >= targetClassicCount) return top;

  const preservedClassic = classicRuns.slice(0, targetClassicCount);
  const preservedIds = new Set(preservedClassic.map((entry) => entry.id));
  const remainingSlots = MAX_SAVED_RUNS - preservedClassic.length;
  const others = sorted
    .filter((entry) => !preservedIds.has(entry.id))
    .slice(0, remainingSlots);
  return sortScores([...preservedClassic, ...others]);
}

export function readScores(): HighScore[] {
  const raw = safeRead(SCORES_KEY);
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const unique = new Map<string, HighScore>();
  for (const value of parsed.slice(0, 100)) {
    const entry = normalizeScore(value);
    if (entry) unique.set(entry.id, entry);
  }
  return selectLeaderboardRuns([...unique.values()]);
}

/** Returns false when storage rejected or is unavailable for the write. */
export function saveScores(entries: HighScore[]): boolean {
  if (!isPersistenceTrusted()) return false;
  const unique = new Map<string, HighScore>();
  for (const raw of entries.slice(0, 100)) {
    const entry = normalizeScore(raw);
    if (entry) unique.set(entry.id, entry);
  }
  const payload = selectLeaderboardRuns([...unique.values()]);
  try {
    localStorage.setItem(PREFIX + SCORES_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearScores() {
  if (!isPersistenceTrusted()) return;
  try {
    localStorage.removeItem(PREFIX + SCORES_KEY);
  } catch {
    /* Nothing to clear when storage is unavailable. */
  }
}

function randomId() {
  try {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  } catch {
    return `${Date.now()}-${Array.from({ length: 12 }, () =>
      Math.floor(Math.random() * 16).toString(16),
    ).join("")}`;
  }
}

export function newScoreEntry(
  score: number,
  mode: Mode,
  apples: number,
  rules: GameRules = DEFAULT_GAME_RULES,
): HighScore | null {
  const entry: HighScore = {
    id: randomId(),
    score,
    mode,
    apples,
    date: Date.now(),
    rules: normalizeGameRules(rules),
  };
  return normalizeScore(entry);
}

/** `m:ss` clock used by the survival HUD and run summary. */
export const formatClock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

export const formatScore = (score: number) =>
  Math.floor(score).toString().padStart(5, "0");

/**
 * Minimal storage surface the Supabase client persists its session through.
 *
 * The client needs to write tokens, but `localStorage` is only legal behind this
 * adapter, so it is handed this instead of the raw API. Every call goes through
 * the existing prefix and trust checks, which means a session is refused exactly
 * when the rest of the save would be refused.
 */
export const sessionStorageAdapter = {
  getItem(key: string): string | null {
    return safeRead(key);
  },
  setItem(key: string, value: string) {
    if (!isPersistenceTrusted()) return;
    try {
      if (value.length <= MAX_STORED_CHARS)
        localStorage.setItem(PREFIX + key, value);
    } catch {
      /* A session that cannot be saved simply is not remembered. */
    }
  },
  removeItem(key: string) {
    if (!isPersistenceTrusted()) return;
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* Signing out of a session that cannot be written is already done. */
    }
  },
};
