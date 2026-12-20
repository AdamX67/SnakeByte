/**
 * The shared leaderboard.
 *
 * Design notes, mirroring the room chat's because the same constraints apply:
 *
 * - **No external software.** The board is a Postgres table read through the
 *   same `fetch`-based client the accounts already use. There is no extra
 *   service, no WebSocket, no build step and no socket to keep open — the same
 *   reason the lobby polls instead of subscribing.
 * - **Readable while signed out.** A signed-out visitor still sees the board.
 *   Publishing requires a session, because an anonymous score has no author to
 *   attribute and no row to rate-limit.
 * - **One row per player.** The primary key is the user id, so "publishing"
 *   is an upsert and a player cannot flood the board with repeated entries.
 * - **The server decides who you are.** `user_id` comes from `auth.uid()` in the
 *   RLS policy, not from the payload, so a client cannot publish as someone else.
 * - **A score only goes up.** `publishEntry` sends `Math.max(local, remote)` for
 *   the score fields, so a stale device cannot overwrite a better run with a
 *   worse one.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Progress } from "./progress";
import { levelState } from "./progress";
import { pathProgress } from "./challenges";
import { bestOf, type RemotePayload } from "./syncPayload";

export type LeaderboardEntry = {
  userId: string;
  name: string;
  bestScore: number;
  bestLevel: number;
  levelsCleared: number;
  /** True for the signed-in player's own row, so the UI can highlight it. */
  isSelf?: boolean;
};

export const MAX_LEADERBOARD_NAME = 16;
export const LEADERBOARD_LIMIT = 25;

/**
 * Display names are re-validated on the way in *and* out: the column has a
 * length constraint, but a row could still contain control characters or
 * leading whitespace from an older client.
 */
export function normalizeBoardName(value: unknown): string {
  const raw = typeof value === "string" ? value : "";
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LEADERBOARD_NAME);
  return cleaned || "player";
}

/** A stable, non-identifying fallback when a player has not chosen a nickname. */
export function fallbackBoardName(userId: string): string {
  const tail = userId.replace(/[^a-z0-9]/gi, "").slice(-4).toLowerCase();
  return normalizeBoardName(`player-${tail || "0000"}`);
}

/** What a device wants to publish. */
export function buildEntry(
  progress: Progress,
  payload: RemotePayload,
  name: string,
): Omit<LeaderboardEntry, "userId" | "isSelf"> {
  return {
    name: normalizeBoardName(name),
    bestScore: Math.max(
      Math.round(progress.stats.bestScore),
      Math.round(bestOf(payload.scores)),
    ),
    bestLevel: levelState(progress.xp).level,
    levelsCleared: pathProgress(progress.clearedLevels ?? [], progress.highestLevelCleared ?? 0),
  };
}

type Row = {
  user_id: string;
  display_name: string;
  best_score: number;
  best_level: number;
  levels_cleared: number;
};

function toEntry(row: Row, selfId: string | null): LeaderboardEntry {
  return {
    userId: row.user_id,
    name: normalizeBoardName(row.display_name),
    bestScore: Number.isFinite(row.best_score) ? Math.max(0, row.best_score) : 0,
    bestLevel: Number.isFinite(row.best_level) ? Math.max(0, row.best_level) : 0,
    levelsCleared:
      Number.isFinite(row.levels_cleared) ? Math.max(0, row.levels_cleared) : 0,
    isSelf: selfId !== null && row.user_id === selfId,
  };
}

/**
 * Reads the top players. Works signed out: the select policy is public, so this
 * is the same code path for everyone and the UI never has to special-case
 * "you must sign in to see the board".
 */
export async function fetchLeaderboard(
  sb: SupabaseClient,
): Promise<{ ok: true; entries: LeaderboardEntry[] } | { ok: false; error: string }> {
  try {
    const { data: session } = await sb.auth.getUser();
    const selfId = session.user?.id ?? null;
    const { data, error } = await sb
      .from("snakebyte_leaderboard")
      .select("user_id, display_name, best_score, best_level, levels_cleared")
      .order("best_score", { ascending: false })
      .limit(LEADERBOARD_LIMIT);
    if (error) return { ok: false, error: error.message };
    const rows = Array.isArray(data) ? (data as Row[]) : [];
    return { ok: true, entries: rows.map((row) => toEntry(row, selfId)) };
  } catch {
    return { ok: false, error: "Could not reach the leaderboard." };
  }
}

/**
 * Publishes this device's best. Never lowers an existing row: the values sent
 * are the maximum of what is here and what the server already holds, so a
 * reinstall or a second device cannot wipe a better result.
 */
export async function publishEntry(
  sb: SupabaseClient,
  entry: Omit<LeaderboardEntry, "userId" | "isSelf">,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { data: session } = await sb.auth.getUser();
    const user = session.user;
    if (!user) return { ok: false, error: "Not signed in." };

    const { data: existing } = await sb
      .from("snakebyte_leaderboard")
      .select("best_score, best_level, levels_cleared")
      .eq("user_id", user.id)
      .maybeSingle();

    const previous = (existing ?? {}) as Partial<Row>;
    const merged = {
      user_id: user.id,
      display_name: normalizeBoardName(entry.name),
      best_score: Math.max(entry.bestScore, Number(previous.best_score ?? 0)),
      best_level: Math.max(entry.bestLevel, Number(previous.best_level ?? 0)),
      levels_cleared: Math.max(
        entry.levelsCleared,
        Number(previous.levels_cleared ?? 0),
      ),
      updated_at: new Date().toISOString(),
    };

    const { error } = await sb
      .from("snakebyte_leaderboard")
      .upsert(merged, { onConflict: "user_id" });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the leaderboard." };
  }
}
