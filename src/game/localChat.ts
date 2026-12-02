/**
 * Snakebyte local chat.
 *
 * Chat used to depend on a Firebase Realtime Database: a network origin in the
 * CSP, a firewall allowlist entry, a REST + Server-Sent-Events transport, and a
 * "not configured" state until somebody pasted project credentials into the
 * source. Now there is no network at all.
 *
 * The lobby lives in this browser. Messages are kept in a versioned,
 * size-bounded record in the app's storage adapter, validated with the exact
 * same rules the remote protocol used (`chat.ts`). Open tabs sync through the
 * browser's `storage` event, and in-page watchers are notified directly, so two
 * tabs on the same device chat in real time with zero infrastructure. The same
 * file still works untouched if a real multiplayer transport is added later.
 *
 * Notes on the design:
 * - Every read is re-validated, exactly like a hostile peer's row would be.
 * - Writes are capped per run window and pruned by the retention window, so the
 *   store can never grow without bound.
 * - Nothing here touches the network, so the application firewall keeps denying
 *   every outbound call.
 */
import {
  CHAT_KEEP_MS,
  MAX_ROOM_LENGTH,
  composeChatRecord,
  normalizeChatMessage,
  selectChatWindow,
  type ChatDraftInput,
  type ChatMessage,
} from "./chat";
import { readChatChannel, writeChatChannel } from "./storage";

export type ChatStatus =
  | { state: "local" }
  | { state: "error"; message: string };

export type ChatStreamHandlers = {
  onStatus: (status: ChatStatus) => void;
  onMessages: (messages: ChatMessage[]) => void;
};

/**
 * In-page subscribers: the sending tab never receives its own `storage` event,
 * so `sendChatMessage` notifies watchers directly. Other tabs still hear the
 * write through the browser's `storage` event.
 */
const listeners = new Set<() => void>();

/** Bounds a single stored row, in bytes, before it is even parsed. */
const MAX_ROW_BYTES = 4_096;

type StoredRecord = Record<string, unknown>;

function isStoredRow(value: unknown): value is StoredRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Reads and validates the stored room. Expired and malformed rows are dropped
 * rather than surfaced, so a hand-edited storage entry cannot inject markup,
 * oversize payloads, or stale history.
 */
export function readLocalChat(now = Date.now()): ChatMessage[] {
  const raw = readChatChannel();
  if (!raw) return [];
  const messages: ChatMessage[] = [];
  for (const [key, value] of Object.entries(raw)) {
    if (!isStoredRow(value)) continue;
    try {
      if (JSON.stringify(value).length > MAX_ROW_BYTES) continue;
    } catch {
      continue;
    }
    const message = normalizeChatMessage(key, value, now);
    if (message) messages.push(message);
  }
  return selectChatWindow(messages, MAX_ROOM_LENGTH);
}

/** Drops expired rows and anything that is no longer a valid message. */
export function writeLocalChat(
  messages: readonly ChatMessage[],
  now = Date.now(),
): ChatMessage[] {
  const kept = selectChatWindow(
    messages.filter((message) => now - message.sentAt <= CHAT_KEEP_MS),
    MAX_ROOM_LENGTH,
  );
  const record: StoredRecord = {};
  const stored: ChatMessage[] = [];
  for (const message of kept) {
    // Validate the exact row that will be stored. `composeChatRecord` would
    // happily coerce an unknown kind into a text message, so the strict reader
    // gets the first word: anything it would drop is dropped here too.
    const candidate = {
      kind: message.kind,
      nick: message.nick,
      text: message.text,
      sentAt: message.sentAt,
      ...(message.kind === "score" ? { card: message.card } : {}),
    };
    if (!normalizeChatMessage(message.id, candidate, now)) continue;
    const row = composeChatRecord(
      {
        kind: message.kind,
        nick: message.nick,
        text: message.text,
        sentAt: message.sentAt,
        card: message.card ?? null,
      },
      message.sentAt,
    );
    if (row) {
      record[message.id] = row;
      // Push the normalized form: the reader caps nicknames and text, so the
      // caller must never receive the unbounded input it handed in.
      const normalized = normalizeChatMessage(message.id, row, now);
      if (normalized) stored.push(normalized);
    }
  }
  writeChatChannel(record);
  return stored;
}

/** Deterministic-ish, collision-resistant key for a new local message. */
function messageKey(now: number) {
  const random = Math.random().toString(36).slice(2, 8);
  return `m${now.toString(36)}${random}`;
}

export type SendResult =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; reason: "rate-limited" | "invalid" };

/**
 * Appends one validated message to the local lobby and notifies other tabs.
 * The full room is re-read first so two open tabs never overwrite each other's
 * newest message.
 */
export function sendChatMessage(
  input: ChatDraftInput,
  options: { now?: number } = {},
): SendResult {
  const now = options.now ?? Date.now();
  const record = composeChatRecord(input, now);
  if (!record) return { ok: false, reason: "invalid" };
  const message = normalizeChatMessage(messageKey(now), record, now);
  if (!message) return { ok: false, reason: "invalid" };
  const existing = readLocalChat(now);
  const next = writeLocalChat([...existing, message], now);
  // Notify after the write so every listener re-reads the new room.
  for (const listener of listeners) listener();
  return { ok: true, messages: next };
}

/**
 * Watches the local lobby. Returns a disposer that removes every listener, so
 * collapsing or unmounting the dock can never leak a handle.
 */
export function watchChatRoom(
  handlers: ChatStreamHandlers,
  options: { win?: Window & typeof globalThis } = {},
): () => void {
  const win = options.win ?? window;
  handlers.onStatus({ state: "local" });
  const emit = () => handlers.onMessages(readLocalChat());
  emit();

  const onStorage = (event: Event) => {
    const storageEvent = event as StorageEvent;
    if (storageEvent.key && !storageEvent.key.endsWith("chat")) return;
    emit();
  };

  listeners.add(emit);
  win.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(emit);
    win.removeEventListener("storage", onStorage);
  };
}

/** Retention is applied on the write path, so there is no separate prune call. */
