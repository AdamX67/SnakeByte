/**
 * Admin identity and the shared rule set.
 *
 * The important property here is what this module **cannot** do. Admin status is
 * never decided in the browser: `isAdmin` asks the database, which answers from
 * `public.snakebyte_admins` through a security-definer function. Writing the
 * global rules goes through a row-level-security policy that also checks that
 * table. A player who edits saved state, patches the bundle, or calls the REST
 * API directly gets nothing — the write is filtered out by Postgres.
 *
 * What that means in practice:
 *
 * - The client-side checks below exist for **UI only**: hiding a panel from
 *   someone who is not an admin. They are not a security boundary and are not
 *   written as if they were.
 * - God mode is a single-player cheat. It cannot affect another player, because
 *   there is no shared game session to affect. It is local state, same as a
 *   player could set in devtools, so it is offered plainly rather than pretended
 *   to be privileged.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { normalizeGameRules, type GameRules } from "./rules";

/** Only these two accounts may administer the game. Seeded in the database. */
export const ADMIN_EMAILS = [
  "adamle11046@gmail.com",
  "ryan160125@gmail.com",
] as const;

const ADMIN_TABLE = "snakebyte_admins";
const RULES_TABLE = "snakebyte_global_rules";

export type AdminState =
  | { state: "unknown" }
  | { state: "admin"; via: "database" }
  | { state: "player" };

/**
 * Asks the database whether this session is an admin.
 *
 * The result is authoritative: it comes from a row the client cannot write. If
 * the request fails we return "player", failing closed rather than optimistically
 * showing a panel that would not work anyway.
 */
export async function loadAdminState(
  client: SupabaseClient | null,
): Promise<AdminState> {
  if (!client) return { state: "player" };
  try {
    // Enrolment is idempotent: the database inserts an admin row only for the
    // two owner addresses in `ADMIN_EMAILS`, and only for a confirmed account.
    // Anyone else gets `false` and no row. Calling it here means a brand-new
    // owner account becomes an admin on its first sign-in with no manual step.
    // A missing function (older deployment) is not a failure: the read below
    // still answers correctly for already-seeded admins.
    const claim = await client.rpc("snakebyte_claim_admin");
    if (!claim.error && claim.data === true) {
      return { state: "admin", via: "database" };
    }
    const { data, error } = await client
      .from(ADMIN_TABLE)
      .select("user_id")
      .limit(1);
    if (error) return { state: "player" };
    return data && data.length > 0
      ? { state: "admin", via: "database" }
      : { state: "player" };
  } catch {
    return { state: "player" };
  }
}

/** Reads the rules every signed-in player shares. */
export async function loadGlobalRules(
  client: SupabaseClient | null,
): Promise<GameRules | null> {
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(RULES_TABLE)
      .select("rules")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return null;
    // Re-validate like any other untrusted input: a hand-edited row cannot push
    // out-of-range speed or money values into the engine.
    return normalizeGameRules(data.rules);
  } catch {
    return null;
  }
}

/**
 * Writes the shared rules. Returns `ok: false` when the database refused, which
 * is the expected outcome for a non-admin — the panel is hidden from them, but
 * the refusal is what actually protects the game.
 */
export async function saveGlobalRules(
  client: SupabaseClient | null,
  rules: GameRules,
  lastChange: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!client) return { ok: false, error: "Not signed in." };
  try {
    const user = (await client.auth.getUser()).data.user;
    const payload = {
      id: 1,
      rules: normalizeGameRules(rules),
      // A short note describing what the admin changed, shown in chat.
      last_change: lastChange.slice(0, 120),
      updated_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
    };
    const { error, count } = await client
      .from(RULES_TABLE)
      .upsert(payload, { onConflict: "id", count: "exact" });
    if (error) return { ok: false, error: humanize(error.message) };
    // A refused policy affects zero rows. Treat that as a refusal, not success.
    if (count === 0) return { ok: false, error: "You are not an admin." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the server." };
  }
}

/**
 * Removes one message from the shared lobby. The database only permits this for
 * admins, so a player calling it directly is refused there.
 */
export async function deleteRoomMessage(
  client: SupabaseClient | null,
  messageId: string,
): Promise<boolean> {
  if (!client) return false;
  const numeric = /^remote-(\d+)$/.exec(messageId);
  if (!numeric) return false;
  try {
    const { error, count } = await client
      .from("snakebyte_messages")
      .delete({ count: "exact" })
      .eq("id", Number(numeric[1]));
    return !error && (count ?? 0) > 0;
  } catch {
    return false;
  }
}

function humanize(message: string): string {
  if (/row-level security|violates/i.test(message))
    return "You are not an admin.";
  if (/rate limit|too many/i.test(message)) return "Slow down a moment.";
  if (/failed to fetch|network/i.test(message))
    return "Could not reach the server.";
  return message;
}

/* --------------------------------------------------------------- god mode */

export type GodMode = {
  /** The snake never dies: collisions bounce instead of ending the run. */
  invincible: boolean;
  /** Every apple counts as golden. */
  golden: boolean;
};

export const DEFAULT_GOD_MODE: GodMode = { invincible: false, golden: false };

/**
 * The rules a god-mode run uses. Documented as a *local* cheat: every player can
 * already do this in devtools, so it is a convenience for the admin rather than
 * a privileged capability, and it never leaves this device.
 */
export function godModeRules(rules: GameRules, god: GodMode): GameRules {
  if (!god.invincible) return rules;
  return {
    ...rules,
    // An effectively immortal snake: a long grace window plus a wall cost that
    // cannot take the run below its minimum length.
    wallCost: 0,
    wallGraceMs: 60_000,
  };
}

/** A brief, self-describing label for the chat notice after a rule change. */
export function describeRuleChange(before: GameRules, after: GameRules): string {
  const changed: string[] = [];
  for (const key of Object.keys(after) as (keyof GameRules)[]) {
    if (before[key] !== after[key]) changed.push(key);
  }
  if (changed.length === 0) return "no rules changed";
  if (changed.length <= 3) return `changed ${changed.join(", ")}`;
  return `changed ${changed.length} rules`;
}
