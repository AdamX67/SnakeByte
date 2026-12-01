/**
 * Snakebyte live chat protocol.
 *
 * This module is deliberately transport-free: it owns validation, limits,
 * normalization, and realtime Database payload shaping. The Realtime Database
 * transport itself lives in `liveChat.ts` so every browser API used by the
 * network layer stays in one audited place.
 */
import { MODES, type Mode } from "./engine";
import { SNAKE_COLOR_PRESETS } from "./snakeColor";

export const MAX_NICKNAME_LENGTH = 16;
export const MAX_MESSAGE_LENGTH = 160;
export const MAX_ROOM_MESSAGES = 60;
export const MAX_ROOM_LENGTH = 48;
export const CHAT_KEEP_MS = 12 * 60 * 60 * 1000;
export const MESSAGE_RATE_LIMIT_MS = 1_200;
export const SCORE_RATE_LIMIT_MS = 6_000;

export type ChatMessageKind = "text" | "score";

export type ScoreCard = {
  score: number;
  mode: Mode;
  apples: number;
  /** Raw `#rrggbb` snake color the run was played with. */
  snakeColor: string;
  /** Preset id (`lime`, `mint`, …) or `custom`; receivers localize it. */
  colorId: string;
  /** Localized color label captured at share time, for older/newer clients. */
  colorName: string;
  /** True when the run used custom rules instead of the Classic preset. */
  customRules: boolean;
};

export type ChatMessage = {
  id: string;
  kind: ChatMessageKind;
  nick: string;
  text: string;
  sentAt: number;
  card?: ScoreCard;
};

export type ChatDraft = {
  kind?: unknown;
  nick?: unknown;
  text?: unknown;
  sentAt?: unknown;
  card?: unknown;
};

export type ChatDraftInput = {
  kind: ChatMessageKind;
  nick: string;
  text?: string;
  sentAt?: number;
  card?: ScoreCard | null;
};

const MODE_NAMES = Object.keys(MODES) as Mode[];
const COLOR_IDS = new Set<string>([
  ...SNAKE_COLOR_PRESETS.map((preset) => preset.id),
  "custom",
]);

/** Collapses control characters and whitespace so chat rows stay single-line. */
export function sanitizeChatText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeNickname(value: unknown): string {
  return sanitizeChatText(value).slice(0, MAX_NICKNAME_LENGTH);
}

export function normalizeChatText(value: unknown): string {
  return sanitizeChatText(value).slice(0, MAX_MESSAGE_LENGTH);
}

/** Scores are integers bounded by what a legitimate run can produce. */
export function normalizeCardScore(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(9_999_999, Math.round(value)));
}

export function normalizeCardApples(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(10_000, Math.round(value)));
}

export function normalizeColorId(value: unknown): string {
  return typeof value === "string" && COLOR_IDS.has(value) ? value : "custom";
}

export function normalizeScoreCard(value: unknown): ScoreCard | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const mode =
    typeof raw.mode === "string" && MODE_NAMES.includes(raw.mode as Mode)
      ? (raw.mode as Mode)
      : null;
  if (!mode) return null;
  const score = normalizeCardScore(raw.score);
  if (score <= 0) return null;
  return {
    score,
    mode,
    apples: normalizeCardApples(raw.apples),
    snakeColor:
      typeof raw.snakeColor === "string" && /^#[0-9a-f]{6}$/i.test(raw.snakeColor)
        ? raw.snakeColor.toLowerCase()
        : "#b7eb66",
    colorId: normalizeColorId(raw.colorId),
    colorName: sanitizeChatText(raw.colorName).slice(0, 24),
    customRules: raw.customRules === true,
  };
}

/**
 * Validates one Realtime Database child value. Anything that is not a
 * well-formed, freshly-created message is dropped rather than rendered, so a
 * hostile or buggy peer cannot inject markup, huge payloads, or stale rows.
 */
export function normalizeChatMessage(
  key: unknown,
  value: unknown,
  now = Date.now(),
): ChatMessage | null {
  if (typeof key !== "string" || !key) return null;
  if (!value || typeof value !== "object") return null;
  const draft = value as ChatDraft;
  const kind = draft.kind === "score" ? "score" : draft.kind === "text" ? "text" : null;
  if (!kind) return null;
  const nick = normalizeNickname(draft.nick);
  if (!nick) return null;
  const sentAt =
    typeof draft.sentAt === "number" && Number.isFinite(draft.sentAt)
      ? Math.round(draft.sentAt)
      : 0;
  if (!sentAt || sentAt > now + 60_000 || now - sentAt > CHAT_KEEP_MS) return null;
  if (kind === "text") {
    const text = normalizeChatText(draft.text);
    if (!text) return null;
    return { id: key, kind, nick, text, sentAt };
  }
  const card = normalizeScoreCard(draft.card);
  if (!card) return null;
  return { id: key, kind, nick, text: "", sentAt, card };
}

/** Sorts newest-last and caps the ring buffer; shared by snapshot and stream. */
export function selectChatWindow(
  messages: readonly ChatMessage[],
  limit = MAX_ROOM_MESSAGES,
): ChatMessage[] {
  const unique = new Map<string, ChatMessage>();
  for (const message of messages) unique.set(message.id, message);
  return [...unique.values()]
    .sort((a, b) => a.sentAt - b.sentAt || a.id.localeCompare(b.id))
    .slice(-Math.max(1, limit));
}

/** Builds the exact Realtime Database `POST` body for a new chat message. */
export function composeChatRecord(input: ChatDraftInput, now = Date.now()) {
  const kind: ChatMessageKind = input.kind === "score" ? "score" : "text";
  const nick = normalizeNickname(input.nick);
  const record: Record<string, unknown> = { kind, nick, sentAt: now };
  if (kind === "text") {
    const text = normalizeChatText(input.text);
    if (!text) return null;
    record.text = text;
  } else {
    const card = normalizeScoreCard(input.card);
    if (!card) return null;
    record.card = card;
  }
  return record;
}

/** Rate limiting is per action type so chat and score shares never block each other. */
export function canSendNow(
  lastSentAt: number | undefined,
  now: number,
  minIntervalMs: number,
): boolean {
  if (typeof lastSentAt !== "number" || !Number.isFinite(lastSentAt)) return true;
  return now - lastSentAt >= minIntervalMs;
}

/** Returns ISO-ish database-safe keys used by `PUT`-based pruning. */
export function shouldPrune(sentAt: number, now: number): boolean {
  return now - sentAt > CHAT_KEEP_MS;
}
