import { useEffect, useState } from "react";

import { Icon } from "./Icon";
import {
  DEFAULT_GOD_MODE,
  type GodMode,
} from "../game/admin";
import { RULE_LIMITS, type GameRules } from "../game/rules";

/**
 * The admin panel.
 *
 * It is shown only when the database says this account is an admin, but nothing
 * here relies on that for safety: every write it performs is re-checked by
 * Postgres. If a non-admin forced this component to render, they could look at
 * it and achieve nothing.
 */
export function AdminPanel({
  rules,
  god,
  onRules,
  onGod,
  onClose,
  busy,
  message,
}: {
  rules: GameRules;
  god: GodMode;
  onRules: (next: GameRules) => void;
  onGod: (next: GodMode) => void;
  onClose: () => void;
  busy: boolean;
  message: string | null;
}) {
  const [draft, setDraft] = useState<GameRules>(rules);

  // The shared rules arrive from the server after the first render. Adopt them
  // unless an edit is in flight, so the panel never shows stale values.
  useEffect(() => {
    if (!busy) setDraft(rules);
  }, [rules, busy]);

  const setField = (key: keyof GameRules, raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const limit = RULE_LIMITS[key];
    const clamped = Math.max(limit.min, Math.min(limit.max, Math.round(value)));
    setDraft((current) => ({ ...current, [key]: clamped }));
  };

  return (
    <section
      className="admin-panel"
      aria-label="Admin panel"
      data-testid="admin-panel"
    >
      <header className="admin-head">
        <Icon name="lock" size={14} />
        <h2>Admin</h2>
        <button
          type="button"
          className="chat-link"
          data-testid="admin-close"
          onClick={onClose}
        >
          Close
        </button>
      </header>

      <p className="admin-note">
        You are an admin because your account is listed in the database. Any other
        player attempting these changes is refused by the server.
      </p>

      {/* ------------------------------------------------------------ god mode */}
      <div className="admin-group">
        <h3>God mode</h3>
        <p className="admin-help">
          Applies to your own runs only. This is a single-player cheat — there is
          no shared session, so it cannot touch anyone else.
        </p>
        <div className="admin-toggles">
          <button
            type="button"
            className="settings-toggle"
            aria-pressed={god.invincible}
            data-testid="admin-god-invincible"
            onClick={() =>
              onGod({ ...DEFAULT_GOD_MODE, ...god, invincible: !god.invincible })
            }
          >
            <Icon name="heart" size={12} />
            {god.invincible ? "Invincible: on" : "Invincible: off"}
          </button>
          <button
            type="button"
            className="settings-toggle"
            aria-pressed={god.golden}
            data-testid="admin-god-golden"
            onClick={() => onGod({ ...god, golden: !god.golden })}
          >
            <Icon name="apple" size={12} />
            {god.golden ? "All apples golden" : "All apples golden: off"}
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------- global rules */}
      <div className="admin-group">
        <h3>Rules for everyone</h3>
        <p className="admin-help">
          Saved to the server and read by every signed-in player. Speed lives here
          only — it is no longer offered in the public rules editor.
        </p>

        <div className="admin-fields">
          {(
            [
              ["speedEasyMs", "Easy speed (ms/tile)"],
              ["speedMediumMs", "Medium speed"],
              ["speedHardMs", "Hard speed"],
              ["speedRampPercent", "Speed ramp %"],
              ["moneyEasy", "Easy payout"],
              ["moneyMedium", "Medium payout"],
              ["moneyHard", "Hard payout"],
              ["goldenEvery", "Golden every N"],
              ["goldenMultiplier", "Golden bonus ×"],
              ["startingLength", "Starting length"],
              ["maxLength", "Maximum length"],
              ["minimumLength", "Minimum length"],
              ["growthPerApple", "Growth per apple"],
              ["wallCost", "Wall cost"],
              ["wallGraceMs", "Collision grace (ms)"],
            ] as [keyof GameRules, string][]
          ).map(([key, label]) => (
            <label className="admin-field" key={key}>
              <span>{label}</span>
              <input
                type="number"
                inputMode="numeric"
                value={draft[key]}
                min={RULE_LIMITS[key].min}
                max={RULE_LIMITS[key].max}
                step={RULE_LIMITS[key].step}
                disabled={busy}
                data-testid={`admin-field-${key}`}
                onChange={(event) => setField(key, event.target.value)}
              />
            </label>
          ))}
        </div>

        <div className="admin-actions">
          <button
            type="button"
            className="settings-toggle account-submit"
            data-testid="admin-save-rules"
            disabled={busy}
            onClick={() => onRules(draft)}
          >
            {busy ? "Saving…" : "Save rules for everyone"}
          </button>
          <button
            type="button"
            className="settings-toggle"
            data-testid="admin-reset-rules"
            disabled={busy}
            onClick={() => {
              // Reset to the shipped defaults, then let the admin save it.
              setDraft((current) => ({
                ...current,
                speedEasyMs: 148,
                speedMediumMs: 106,
                speedHardMs: 76,
                speedRampPercent: 4,
              }));
            }}
          >
            Reset speed to defaults
          </button>
        </div>

        {message && (
          <p className="account-message" role="status" data-testid="admin-message">
            {message}
          </p>
        )}
      </div>

      <div className="admin-group">
        <h3>Moderation</h3>
        <p className="admin-help">
          In the World chat, each message shows a delete control for admins. The
          server allows this only for accounts on the admin list.
        </p>
      </div>
    </section>
  );
}
