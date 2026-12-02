import { useState } from "react";

import { Icon } from "./Icon";

export type AccountStatus = "signed-out" | "signing-in" | "syncing" | "synced" | "error";

type AccountPanelProps = {
  /** Signed-in email, or null for a guest. */
  email: string | null;
  status: AccountStatus;
  message: string | null;
  onSignIn: (email: string, password: string) => void;
  onSignOut: () => void;
};

/**
 * Sign-in for cross-device saves. Kept deliberately small: one email field, one
 * password field, and a single button that both signs in and creates the account,
 * because a first-time player cannot tell those two actions apart and should not
 * have to.
 */
export function AccountPanel({
  email,
  status,
  message,
  onSignIn,
  onSignOut,
}: AccountPanelProps) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [reveal, setReveal] = useState(false);
  const busy = status === "signing-in" || status === "syncing";

  if (email) {
    return (
      <section className="settings-section account-section" aria-label="Account">
        <div className="section-heading">
          <Icon name="user" size={16} />
          <h2>Account</h2>
        </div>
        <div className="account-card" data-testid="account-card">
          <div className="account-identity">
            <span className="account-email" title={email}>
              {email}
            </span>
            <SyncBadge status={status} />
          </div>
          {message && (
            <p className="account-message" role="status">
              {message}
            </p>
          )}
          <div className="account-actions">
            <button
              type="button"
              className="settings-toggle"
              data-testid="account-sign-out"
              onClick={onSignOut}
              disabled={busy}
            >
              Sign out
            </button>
          </div>
          <p className="account-note">
            Progress syncs to every device you sign in on. This device keeps its
            own save and still works offline.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="settings-section account-section" aria-label="Account">
      <div className="section-heading">
        <Icon name="user" size={16} />
        <h2>Account</h2>
      </div>
      <form
        className="account-card"
        data-testid="account-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          onSignIn(form.email, form.password);
          setForm((current) => ({ ...current, password: "" }));
        }}
      >
        <div className="account-field">
          <label htmlFor="account-email">Email</label>
          <input
            id="account-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={form.email}
            disabled={busy}
            onChange={(event) =>
              setForm((current) => ({ ...current, email: event.target.value }))
            }
          />
        </div>
        <div className="account-field">
          <label htmlFor="account-password">Password</label>
          <div className="account-password">
            <input
              id="account-password"
              name="password"
              type={reveal ? "text" : "password"}
              autoComplete="current-password"
              placeholder="At least 6 characters"
              value={form.password}
              disabled={busy}
              onChange={(event) =>
                setForm((current) => ({ ...current, password: event.target.value }))
              }
            />
            <button
              type="button"
              className="account-reveal"
              aria-label={reveal ? "Hide password" : "Show password"}
              aria-pressed={reveal}
              onClick={() => setReveal((value) => !value)}
            >
              <Icon name={reveal ? "eyeOff" : "eye"} size={14} />
            </button>
          </div>
        </div>
        <div className="account-actions">
          <button
            type="submit"
            className="settings-toggle account-submit"
            data-testid="account-submit"
            disabled={busy}
          >
            {status === "signing-in" ? "Signing in…" : "Sign in / create account"}
          </button>
        </div>
        {message && (
          <p className="account-message" role="status">
            {message}
          </p>
        )}
        <p className="account-note">
          Optional. Play offline without an account — progress stays on this
          device and nothing is uploaded.
        </p>
      </form>
    </section>
  );
}

function SyncBadge({ status }: { status: AccountStatus }) {
  const label =
    status === "synced"
      ? "Synced"
      : status === "syncing"
        ? "Syncing…"
        : status === "error"
          ? "Sync stopped"
          : status === "signing-in"
            ? "Signing in…"
            : "Not synced";
  return (
    <span className={`account-badge status-${status}`} data-testid="account-status">
      <span className="account-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
