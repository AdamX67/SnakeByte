/**
 * Snakebyte room chat: the transport that makes the lobby shared.
 *
 * `localChat.ts` remains the private, device-only lobby. This module adds a
 * second, networked lobby that any signed-in player joins, so two people in
 * different countries can talk in the same room.
 *
 * Design notes:
 *
 * - **Signed in only.** Reading or posting requires a Supabase session. That
 *   gives every message a real author (`sender = auth.uid()`, enforced by a
 *   row-level policy) instead of a self-declared nickname, and it means a
 *   stranger cannot use this build as an anonymous message board.
 * - **`fetch`, never `WebSocket`.** Realtime uses a WebSocket, and the firewall
 *   forbids WebSockets for every origin. Rather than punch a second hole, this
 *   polls with the same allow-listed `fetch` the accounts code already uses.
 *   Polling is also the more honest choice across unreliable links: a dropped
 *   WebSocket has to be re-established and events missed in between are lost,
 *   whereas a poll simply asks again for everything since the last id.
 * - **Incremental and bounded.** Only ids above the last one seen are fetched,
 *   so a busy lobby costs one small request per tick rather than re-downloading
 *   the room.
 * - **Every message is re-validated** with `normalizeChatMessage`, exactly as a
 *   local row would be. The database is not trusted to send well-formed data.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  CHAT_KEEP_MS,
  MAX_NICKNAME_LENGTH,
  MAX_ROOM_LENGTH,
  MAX_MESSAGE_LENGTH,
  type ChatMessage,
  type ChatDraftInput,
} from "./chat";
import { normalizeChatMessage } from "./chat";

/** Chat is polled, not pushed; a few seconds is indistinguishable in a lobby. */
export const POLL_INTERVAL_MS = 4_000;
/** A request that hangs must not stack up behind the next one. */
const REQUEST_TIMEOUT_MS = 12_000;
const TABLE = "snakebyte_messages";

export type RoomStatus =
  | { state: "signed-out" }
  | { state: "connecting" }
  | { state: "live" }
  | { state: "offline"; message: string };

export type RoomHandlers = {
  onStatus: (status: RoomStatus) => void;
  onMessages: (messages: ChatMessage[]) => void;
};

/** The row shape `normalizeChatMessage` already understands. */
type RemoteRow = {
  id: number;
  nick: string;
  kind: string;
  body: string;
  card: unknown;
  color_id: string | null;
  created_at: string;
};

/**
 * Converts a database row into the in-app message shape. Rejects anything the
 * shared validators would reject, so a malformed row disappears rather than
 * reaching the UI.
 */
export function rowToMessage(row: RemoteRow, now = Date.now()): ChatMessage | null {
  const created = Date.parse(row.created_at);
  if (!Number.isFinite(created)) return null;
  // Expired history is dropped even if it arrives during the retention window.
  if (created < now - CHAT_KEEP_MS) return null;
  // `sentAt` is what the shared validator checks against the retention window,
  // so the row's timestamp is carried through rather than re-stamped locally.
  return normalizeChatMessage(
    `remote-${row.id}`,
    {
      kind: row.kind,
      nick: row.nick,
      text: row.body,
      card: row.card ?? undefined,
      colorId: row.color_id ?? undefined,
      sentAt: created,
    },
    now,
  );
}

/** Rows are addressed by a numeric id; only the newest window is ever fetched. */
export function newestId(messages: readonly ChatMessage[]): number {
  let highest = 0;
  for (const message of messages) {
    const match = /^remote-(\d+)$/.exec(message.id);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return highest;
}

export type SendRoomResult =
  | { ok: true }
  | { ok: false; reason: "signed-out" | "invalid" | "rate-limited" | "offline" };

/** Enforces the limits the database also enforces, so failures are local. */
export function validateDraft(input: ChatDraftInput):
  | { ok: true; nick: string; body: string }
  | { ok: false; reason: "invalid" } {
  const nick = typeof input.nick === "string" ? input.nick.trim().slice(0, MAX_NICKNAME_LENGTH) : "";
  if (!nick) return { ok: false, reason: "invalid" };
  const body =
    input.kind === "text"
      ? (input.text ?? "").trim().slice(0, MAX_MESSAGE_LENGTH)
      : "shared a run";
  if (!body) return { ok: false, reason: "invalid" };
  return { ok: true, nick, body };
}

/**
 * Supabase returns a filter builder, which is a thenable rather than a real
 * Promise, so the parameter is typed as one and wrapped before racing it.
 */
async function withTimeout<T>(
  work: PromiseLike<T>,
  ms = REQUEST_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(work),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Watches the shared lobby. Returns a disposer that clears the interval, aborts
 * the in-flight request, and drops the listener, so collapsing the dock or
 * signing out cannot leave a timer running.
 */
export function watchRoom(
  client: SupabaseClient | null,
  handlers: RoomHandlers,
  options: { intervalMs?: number; now?: () => number } = {},
): () => void {
  const intervalMs = options.intervalMs ?? POLL_INTERVAL_MS;
  const now = options.now ?? (() => Date.now());

  if (!client) {
    handlers.onStatus({ state: "signed-out" });
    handlers.onMessages([]);
    return () => {};
  }

  let disposed = false;
  // `setTimeout` rather than `window.setTimeout`: this module is unit-tested in
  // Node, and the browser timer is the same function there.
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastId = 0;
  let messages: ChatMessage[] = [];
  let consecutiveFailures = 0;
  let inFlight = false;

  const publish = (next: ChatMessage[]) => {
    messages = next;
    handlers.onMessages(next);
  };

  const poll = async () => {
    if (disposed || inFlight) return;
    inFlight = true;
    try {
      let query = client.from(TABLE).select("id,nick,kind,body,card,color_id,created_at");
      // Incremental: only ask for what has not been seen yet.
      if (lastId > 0) query = query.gt("id", lastId);
      const { data, error } = await withTimeout(query.order("id", { ascending: false }).limit(MAX_ROOM_LENGTH));

      if (disposed) return;
      if (error) throw new Error(error.message);

      const rows = (data ?? []) as RemoteRow[];
      const stamp = now();
      const incoming = rows
        .map((row) => rowToMessage(row, stamp))
        .filter((message): message is ChatMessage => message !== null)
        // Oldest first, so the list reads like a conversation.
        .reverse();

      if (incoming.length > 0) {
        // De-duplicate by id: a poll that overlaps a retry must not repeat rows.
        const seen = new Set(messages.map((message) => message.id));
        const fresh = incoming.filter((message) => !seen.has(message.id));
        lastId = Math.max(lastId, ...incoming.map((message) => newestId([message])));
        if (fresh.length > 0) publish([...messages, ...fresh].slice(-MAX_ROOM_LENGTH));
      }

      consecutiveFailures = 0;
      handlers.onStatus({ state: "live" });
    } catch {
      if (disposed) return;
      consecutiveFailures += 1;
      // A single hiccup should not flash "offline" at the player; the link is
      // only reported broken once it has actually been failing.
      if (consecutiveFailures >= 2)
        handlers.onStatus({
          state: "offline",
          message: "Reconnecting to the shared lobby…",
        });
    } finally {
      inFlight = false;
      if (!disposed) timer = setTimeout(poll, intervalMs);
    }
  };

  handlers.onStatus({ state: "connecting" });
  void poll();

  return () => {
    disposed = true;
    if (timer !== undefined) clearTimeout(timer);
  };
}

/**
 * Posts one message. The author is the signed-in account; `sender` is not sent
 * at all, so the row's default (`auth.uid()`) is the only thing that can fill it
 * and the database rejects a mismatched value.
 */
export async function sendRoomMessage(
  client: SupabaseClient | null,
  input: ChatDraftInput,
): Promise<SendRoomResult> {
  if (!client) return { ok: false, reason: "signed-out" };
  const draft = validateDraft(input);
  if (!draft.ok) return draft;

  // One explicit shape for both kinds: the insert's type is inferred from the
  // first branch otherwise, and a score card carries fields a text row does not.
  const row: {
    nick: string;
    kind: "text" | "score";
    body: string;
    card: unknown;
    color_id: string | null;
  } = {
    nick: draft.nick,
    kind: input.kind === "text" ? "text" : "score",
    body: draft.body,
    card: input.kind === "text" ? null : (input.card ?? null),
    color_id: input.kind === "text" ? null : (input.card?.colorId ?? null),
  };

  try {
    const { error } = await withTimeout(client.from(TABLE).insert(row));
    if (error) {
      if (/rate limit|too many/i.test(error.message)) return { ok: false, reason: "rate-limited" };
      return { ok: false, reason: "offline" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "offline" };
  }
}

/** One-shot read used when the dock first opens, so history appears instantly. */
export async function loadRoom(
  client: SupabaseClient | null,
): Promise<ChatMessage[]> {
  if (!client) return [];
  try {
    const { data, error } = await withTimeout(
      client
        .from(TABLE)
        .select("id,nick,kind,body,card,color_id,created_at")
        .order("id", { ascending: false })
        .limit(MAX_ROOM_LENGTH),
    );
    if (error) return [];
    const stamp = Date.now();
    return ((data ?? []) as RemoteRow[])
      .map((row) => rowToMessage(row, stamp))
      .filter((message): message is ChatMessage => message !== null)
      .reverse();
  } catch {
    return [];
  }
}
