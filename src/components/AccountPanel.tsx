import { useEffect, useState } from "react";

import { encodeAvatar } from "../game/avatar";
import { PROFILE_NAME_MAX } from "../game/progress";
import { Icon } from "./Icon";

export type AccountStatus = "signed-out" | "signing-in" | "syncing" | "synced" | "error";

type AccountPanelProps = {
  /** Signed-in email, or null for a guest. */
  email: string | null;
  status: AccountStatus;
  message: string | null;
  onSignIn: (email: string, password: string) => void;
  onSignOut: () => void;
  profileName: string;
  avatarDataUrl: string;
  level: number;
  title: string;
  onProfileName: (name: string) => void;
  onAvatar: (dataUrl: string) => void;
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
  profileName = "",
  avatarDataUrl = "",
  level = 1,
  title = "Hatchling",
  onProfileName = () => {},
  onAvatar = () => {},
}: AccountPanelProps) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [reveal, setReveal] = useState(false);
  const busy = status === "signing-in" || status === "syncing";
  const profileProps = {
    profileName,
    avatarDataUrl,
    level,
    title,
    onProfileName,
    onAvatar,
  };

  if (email) {
    return (
      <section className="settings-section account-section" aria-label="Account">
        <div className="section-heading">
          <Icon name="user" size={16} />
          <h2>Account</h2>
        </div>
        <PlayerProfile {...profileProps} />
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
      <PlayerProfile {...profileProps} />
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

function PlayerProfile({
  profileName,
  avatarDataUrl,
  level,
  title,
  onProfileName,
  onAvatar,
}: Pick<AccountPanelProps, "profileName" | "avatarDataUrl" | "level" | "title" | "onProfileName" | "onAvatar">) {
  const [name, setName] = useState(profileName);
  const [notice, setNotice] = useState("");
  useEffect(() => setName(profileName), [profileName]);

  return (
    <section className="player-profile-card" aria-label="Player profile" data-testid="player-profile">
      <div className="player-avatar">
        {avatarDataUrl ? (
          <img src={avatarDataUrl} alt="Player avatar" />
        ) : (
          <Icon name="user" size={26} />
        )}
      </div>
      <div className="player-profile-fields">
        <label htmlFor="profile-display-name">Display name</label>
        <input
          id="profile-display-name"
          data-testid="profile-display-name"
          value={name}
          maxLength={PROFILE_NAME_MAX}
          autoComplete="nickname"
          placeholder="Choose a player name"
          onChange={(event) => setName(event.target.value)}
          onBlur={() => onProfileName(name)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onProfileName(name);
              event.currentTarget.blur();
            }
          }}
        />
        <strong className="player-rank" data-testid="player-rank">
          Lv. {level.toLocaleString()} · {title}
        </strong>
      </div>
      <label className="avatar-upload-button">
        <Icon name="image" size={13} />
        <span>Avatar</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Upload player avatar"
          data-testid="avatar-upload"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!file) return;
            void encodeAvatar(file).then((dataUrl) => {
              onAvatar(dataUrl);
              setNotice("Avatar saved to this profile.");
            }).catch((error: unknown) => {
              setNotice(error instanceof Error ? error.message : "Avatar upload failed.");
            });
          }}
        />
      </label>
      {notice && <span className="avatar-notice" role="status">{notice}</span>}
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
