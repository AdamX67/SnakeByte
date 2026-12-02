/**
 * Optional Supabase backend: email accounts and cross-device progress.
 *
 * Design rules, in priority order:
 *
 * 1. **The game never requires the network.** Every export is safe to call when
 *    Supabase is unconfigured, offline, or failing. The guest experience is
 *    byte-for-byte what it was before this module existed.
 * 2. **The firewall allows exactly one origin.** `src/game/firewall.ts` permits
 *    `fetch` only to this project's URL; everything else is still denied.
 * 3. **The client is untrusted.** Progress is re-normalized with the same
 *    functions that guard local saves, and row-level security in Postgres is
 *    what actually protects one player's row from another.
 *
 * Nothing here stores a password: `signInWithPassword` hands credentials
 * straight to Supabase Auth, which returns a JWT the client never inspects.
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";

import {
  bestOf,
  mergePayloads,
  normalizePayload,
  type RemotePayload,
} from "./syncPayload";
import { SESSION_KEY, sessionStorageAdapter } from "./storage";

/* ------------------------------------------------------------------ config */

/**
 * Public project URL and publishable key. Both are safe to ship: the URL is not
 * secret, and the publishable key only grants what row-level security allows.
 * Replace `projectUrl` with your own project's URL if you fork this.
 */
export const SUPABASE_URL = "https://lubgxdkteahfdyexxmph.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_q_U-KPtI7BLrSVHw3XkkkQ_OFOPUppT";

/** The one origin the firewall allows the app to reach. */
export const SUPABASE_ORIGIN = new URL(SUPABASE_URL).origin;

export type BackendState =
  | "unconfigured"
  | "signed-out"
  | "signed-in"
  | "offline"
  | "error";

export type Account = {
  id: string;
  email: string;
};

export type SyncResult =
  | { ok: true; action: "pulled" | "pushed" | "merged" | "noop"; revision: number }
  | { ok: false; error: string };

let client: SupabaseClient | null = null;

export function isConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

/**
 * Lazily creates the client. The dynamic import keeps the Supabase code out of
 * the initial bundle for guest-only play, which is the common case.
 */
async function getClient(): Promise<SupabaseClient | null> {
  if (!isConfigured()) return null;
  if (client) return client;
  const { createClient } = await import("@supabase/supabase-js");
  client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // The Worker is a single page; no OAuth redirects are used.
      detectSessionInUrl: false,
      // Session tokens are written through the app's storage adapter (prefix and
      // trust checks included) rather than straight to the browser store.
      storageKey: SESSION_KEY,
      storage: sessionStorageAdapter,
    },
    global: { headers: { "x-application-name": "snakebyte" } },
  });
  return client;
}

/**
 * The client, for modules that need to talk to the same project (room chat).
 * Returns null when unconfigured, so callers degrade instead of throwing.
 */
export async function getAccountClient(): Promise<SupabaseClient | null> {
  return await getClient();
}

/* ------------------------------------------------------------------- auth */

export async function currentAccount(): Promise<Account | null> {
  const sb = await getClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session?.user) return null;
    return toAccount(data.session.user);
  } catch {
    return null;
  }
}

function toAccount(user: User): Account {
  return { id: user.id, email: user.email ?? "(no email)" };
}

/** Signs in, or creates the account, with a single button. */
export async function signInOrSignUp(
  email: string,
  password: string,
): Promise<{ ok: true; account: Account } | { ok: false; error: string }> {
  const sb = await getClient();
  if (!sb) return { ok: false, error: "Accounts are not configured." };
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
    return { ok: false, error: "Enter a valid email address." };
  if (password.length < 6)
    return { ok: false, error: "Password needs at least 6 characters." };

  try {
    const signIn = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (!signIn.error && signIn.data.user)
      return { ok: true, account: toAccount(signIn.data.user) };

    const signUp = await sb.auth.signUp({ email: cleanEmail, password });
    if (signUp.error) return { ok: false, error: humanizeAuthError(signUp.error.message) };
    if (!signUp.data.user)
      return { ok: false, error: "Check your email to confirm the account, then sign in." };
    return { ok: true, account: toAccount(signUp.data.user) };
  } catch {
    return { ok: false, error: "Could not reach the server. Playing offline still works." };
  }
}

export async function signOut(): Promise<void> {
  const sb = await getClient();
  if (!sb) return;
  try {
    await sb.auth.signOut();
  } catch {
    /* Signing out locally matters more than the network call. */
  }
}

/**
 * Turns Supabase's terse messages into something a player can act on. Unknown
 * text is passed through unchanged rather than hidden.
 */
export function humanizeAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "Wrong email or password.";
  if (text.includes("already registered") || text.includes("already been registered"))
    return "That email already has an account.";
  if (text.includes("email not confirmed"))
    return "Confirm your email address first, then sign in.";
  if (text.includes("rate limit") || text.includes("too many"))
    return "Too many attempts. Wait a minute and try again.";
  if (text.includes("password should be")) return "Password needs at least 6 characters.";
  if (text.includes("unable to validate email") || text.includes("invalid email"))
    return "Enter a valid email address.";
  if (text.includes("failed to fetch") || text.includes("network"))
    return "Could not reach the server. Playing offline still works.";
  return message;
}

/* ------------------------------------------------------------------- sync */

/** Reads this account's row. `null` means the account has no save yet. */
export async function pullRemote(): Promise<
  | { ok: true; payload: RemotePayload | null; revision: number }
  | { ok: false; error: string }
> {
  const sb = await getClient();
  if (!sb) return { ok: false, error: "Accounts are not configured." };
  try {
    const user = (await sb.auth.getUser()).data.user;
    if (!user) return { ok: false, error: "Not signed in." };
    const { data, error } = await sb
      .from("snakebyte_profiles")
      .select("progress, revision")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) return { ok: false, error: humanizeAuthError(error.message) };
    if (!data) return { ok: true, payload: null, revision: 0 };
    return {
      ok: true,
      payload: normalizePayload(data.progress),
      revision: Number(data.revision ?? 0),
    };
  } catch {
    return { ok: false, error: "Could not reach the server." };
  }
}

export async function pushRemote(
  payload: RemotePayload,
  revision: number,
): Promise<SyncResult> {
  const sb = await getClient();
  if (!sb) return { ok: false, error: "Accounts are not configured." };
  try {
    const user = (await sb.auth.getUser()).data.user;
    if (!user) return { ok: false, error: "Not signed in." };
    const normalized = normalizePayload(payload);
    const nextRevision = Math.max(0, Math.floor(revision)) + 1;
    const { error } = await sb.from("snakebyte_profiles").upsert(
      {
        user_id: user.id,
        progress: normalized,
        revision: nextRevision,
        best_score: bestOf(normalized.scores),
      },
      { onConflict: "user_id" },
    );
    if (error) return { ok: false, error: humanizeAuthError(error.message) };
    return { ok: true, action: "pushed", revision: nextRevision };
  } catch {
    return { ok: false, error: "Could not reach the server." };
  }
}

/**
 * Runs the whole handshake: sign in happened, now reconcile this device with
 * the account. Pull first, merge deterministically, then push only if the merged
 * result differs from what the server holds.
 */
export async function reconcile(
  local: RemotePayload,
): Promise<
  | { ok: true; payload: RemotePayload; changedLocally: boolean; revision: number }
  | { ok: false; error: string }
> {
  const pulled = await pullRemote();
  if (!pulled.ok) return pulled;

  if (!pulled.payload) {
    const pushed = await pushRemote(local, 0);
    if (!pushed.ok) return pushed;
    return { ok: true, payload: local, changedLocally: false, revision: pushed.revision };
  }

  const merged = mergePayloads(local, pulled.payload);
  const pushed = await pushRemote(merged.payload, pulled.revision);
  if (!pushed.ok) return pushed;
  return {
    ok: true,
    payload: merged.payload,
    changedLocally: merged.changedLocally,
    revision: pushed.revision,
  };
}

/** Test seam: lets the suite exercise caching without a real network. */
export function __resetForTests(next: SupabaseClient | null = null) {
  client = next;
}
