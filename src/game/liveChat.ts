/**
 * Firebase Realtime Database transport for Snakebyte live chat.
 *
 * This is the only application module allowed to touch browser network APIs.
 * It uses the documented Realtime Database REST API plus its Server-Sent
 * Events stream, which gives live updates without shipping the Firebase SDK:
 *
 *   GET  <databaseURL><path>.json?print=silent   → EventSource stream
 *   POST <databaseURL><path>.json                → append one message
 *
 * Everything it emits is already validated by `chat.ts`; malformed peer data
 * is dropped before React can render it. The application firewall in
 * `firewall.ts` permits exactly this one origin and denies every other fetch,
 * XHR, WebSocket, EventSource, or beacon call.
 */
import {
  CHAT_KEEP_MS,
  composeChatRecord,
  normalizeChatMessage,
  selectChatWindow,
  type ChatDraftInput,
  type ChatMessage,
} from "./chat";
import {
  firebaseConfig,
  isLiveChatConfigured,
  LIVE_CHAT_ORIGIN,
  LIVE_CHAT_PATH,
} from "./firebaseConfig";

export type ChatStatus =
  | { state: "unconfigured" }
  | { state: "connecting" }
  | { state: "live" }
  | { state: "error"; message: string };

export type ChatStreamHandlers = {
  onStatus: (status: ChatStatus) => void;
  onMessages: (messages: ChatMessage[]) => void;
};

const MAX_PAYLOAD_BYTES = 4_096;
const BASE_RETRY_MS = 2_000;
const MAX_RETRY_MS = 30_000;

function messagesUrl(extra = "") {
  const base = firebaseConfig.databaseURL.replace(/\/+$/, "");
  return `${base}${LIVE_CHAT_PATH}.json${extra}`;
}

/** Applies one Firebase streaming `patch` event to the local mirror. */
function applyChatPatch(
  rows: Map<string, unknown>,
  path: unknown,
  data: unknown,
): Map<string, unknown> {
  if (typeof path !== "string" || !path.startsWith("/")) return rows;
  const key = path.slice(1);
  if (!key || key.includes("/")) return rows;
  const next = new Map(rows);
  if (data === null || data === undefined) next.delete(key);
  else next.set(key, data);
  return next;
}

/**
 * Opens the live message stream. Returns a disposer that closes every network
 * handle, so unmounting the sidebar can never leak a connection.
 */
export function watchChatRoom(
  handlers: ChatStreamHandlers,
  options: { win?: Window & typeof globalThis } = {},
): () => void {
  if (!isLiveChatConfigured()) {
    handlers.onStatus({ state: "unconfigured" });
    return () => {};
  }
  const win = options.win ?? window;
  let retryMs = BASE_RETRY_MS;
  let retryTimer: number | undefined;
  let source: EventSource | undefined;
  let closed = false;

  handlers.onStatus({ state: "connecting" });
  // Mirror of the room's children: the initial `put` is the full snapshot and
  // each later `patch` names one child (`/‑key`) whose value may be null when
  // the row was deleted by retention pruning.
  let rows = new Map<string, unknown>();

  const emit = () => {
    const now = Date.now();
    const messages: ChatMessage[] = [];
    for (const [key, value] of rows) {
      const message = normalizeChatMessage(key, value, now);
      if (message) messages.push(message);
    }
    handlers.onMessages(selectChatWindow(messages));
  };

  const connect = () => {
    if (closed) return;
    try {
      source = new win.EventSource(messagesUrl("?print=silent"));
    } catch {
      scheduleRetry();
      return;
    }
    source.addEventListener("open", () => {
      retryMs = BASE_RETRY_MS;
      handlers.onStatus({ state: "live" });
    });
    const readPayload = (event: Event) => {
      // Shape-check instead of `instanceof`: MessageEvent identity differs
      // across realms (iframes, workers, some test harnesses).
      const data = (event as MessageEvent).data;
      if (typeof data !== "string") return null;
      try {
        return JSON.parse(data) as { path?: unknown; data?: unknown };
      } catch {
        return null;
      }
    };
    source.addEventListener("put", (event) => {
      // The first `put` carries the complete path value.
      const payload = readPayload(event);
      if (!payload) {
        handlers.onStatus({ state: "error", message: "Unreadable chat update" });
        return;
      }
      if (payload.path !== "/" && payload.path !== "" && payload.path !== undefined) {
        rows = applyChatPatch(rows, payload.path, payload.data);
      } else {
        rows = new Map(
          payload.data && typeof payload.data === "object"
            ? Object.entries(payload.data as Record<string, unknown>)
            : [],
        );
      }
      emit();
    });
    source.addEventListener("patch", (event) => {
      const payload = readPayload(event);
      if (!payload) {
        handlers.onStatus({ state: "error", message: "Unreadable chat update" });
        return;
      }
      if (payload.path === "/" || payload.path === "") {
        rows = new Map(
          payload.data && typeof payload.data === "object"
            ? Object.entries(payload.data as Record<string, unknown>)
            : [],
        );
      } else {
        rows = applyChatPatch(rows, payload.path, payload.data);
      }
      emit();
    });
    source.addEventListener("error", () => {
      handlers.onStatus({ state: "connecting" });
      source?.close();
      source = undefined;
      scheduleRetry();
    });
  };

  const scheduleRetry = () => {
    if (closed || retryTimer !== undefined) return;
    retryTimer = win.setTimeout(() => {
      retryTimer = undefined;
      retryMs = Math.min(Math.round(retryMs * 1.8), MAX_RETRY_MS);
      connect();
    }, retryMs);
  };

  connect();

  return () => {
    closed = true;
    source?.close();
    source = undefined;
    if (retryTimer !== undefined) win.clearTimeout(retryTimer);
    retryTimer = undefined;
  };
}

export type SendResult =
  | { ok: true }
  | { ok: false; reason: "unconfigured" | "rate-limited" | "invalid" | "failed" };

/** Appends one validated message and resolves once the database accepted it. */
export async function sendChatMessage(
  input: ChatDraftInput,
  options: { win?: Window & typeof globalThis; now?: number } = {},
): Promise<SendResult> {
  if (!isLiveChatConfigured()) return { ok: false, reason: "unconfigured" };
  const record = composeChatRecord(input, options.now ?? Date.now());
  if (!record) return { ok: false, reason: "invalid" };
  const body = JSON.stringify(record);
  if (new TextEncoder().encode(body).length > MAX_PAYLOAD_BYTES)
    return { ok: false, reason: "invalid" };

  const win = options.win ?? window;
  try {
    const response = await win.fetch(messagesUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "error",
      keepalive: false,
    });
    if (!response.ok) return { ok: false, reason: "failed" };
    return { ok: true };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/**
 * Deletes messages older than the retention window. Database rules restrict
 * deletes to rows that are already expired, so this can only prune history.
 */
export async function pruneChatRoom(
  messages: readonly ChatMessage[],
  options: {
    win?: Window & typeof globalThis;
    now?: number;
    keepMs?: number;
  } = {},
): Promise<boolean> {
  if (!isLiveChatConfigured()) return false;
  const now = options.now ?? Date.now();
  const keepMs = options.keepMs ?? CHAT_KEEP_MS;
  const expired = messages.filter((message) => now - message.sentAt > keepMs);
  if (!expired.length) return false;
  const win = options.win ?? window;
  try {
    const response = await win.fetch(messagesUrl(), {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(expired.map((message) => [message.id, null])),
      ),
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "error",
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Exposed for the firewall and the tests: the only origin the chat may reach. */
export const CHAT_ORIGIN = LIVE_CHAT_ORIGIN;
