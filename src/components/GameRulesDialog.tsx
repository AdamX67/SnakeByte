import { useState } from "react";
import { useI18n } from "../game/i18n";
import {
  DEFAULT_GAME_RULES,
  formatRuleValue,
  normalizeGameRules,
  RULE_LIMITS,
  RULES_PRESETS,
  rulesSignature,
  type GameRules,
} from "../game/rules";

/**
 * Groups shown to ordinary players. Speed is intentionally absent: it is only
 * editable in the admin panel. The speed fields still exist on `GameRules` and
 * in the engine, so saved rule sets keep working — they just cannot be changed
 * from here.
 */
type RuleGroupId = "money" | "length" | "grace";

const GROUP_KEYS: readonly {
  id: RuleGroupId;
  fields: readonly (keyof GameRules)[];
}[] = [
  {
    id: "money",
    fields: [
      "moneyEasy",
      "moneyMedium",
      "moneyHard",
      "goldenEvery",
      "goldenMultiplier",
    ],
  },
  {
    id: "length",
    fields: [
      "startingLength",
      "maxLength",
      "minimumLength",
      "growthPerApple",
    ],
  },
  {
    id: "grace",
    fields: ["wallCost", "wallGraceMs"],
  },
];

export function canAutoCommit(
  key: keyof GameRules,
  parsed: number,
  current: GameRules,
): boolean {
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) return false;
  const limits = RULE_LIMITS[key];
  if (parsed < limits.min || parsed > limits.max) return false;
  if (key === "startingLength") {
    return parsed > current.minimumLength && parsed <= current.maxLength;
  }
  if (key === "minimumLength") {
    return parsed < current.startingLength;
  }
  if (key === "maxLength") {
    return parsed >= current.startingLength;
  }
  return true;
}

export function GameRulesDialog({
  rules,
  onChange,
  onPreset,
  onClose,
}: {
  rules: GameRules;
  onChange: (key: keyof GameRules, value: number) => void;
  onPreset: (rules: GameRules) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [drafts, setDrafts] = useState<
    Partial<Record<keyof GameRules, string>>
  >({});
  const signature = rulesSignature(rules);
  const activePreset = RULES_PRESETS.find(
    (preset) => rulesSignature(preset.rules) === signature,
  );
  const presetLabel = activePreset
    ? t.rulesDialog.presets[activePreset.id]
    : t.rulesDialog.customLabel;

  function clearDraft(key: keyof GameRules) {
    setDrafts((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function commitField(key: keyof GameRules) {
    const raw = drafts[key];
    if (raw === undefined) return;
    const trimmed = raw.trim();
    if (trimmed !== "") {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) onChange(key, parsed);
    }
    clearDraft(key);
  }

  function handleDone() {
    const pendingEntries = Object.entries(drafts) as Array<
      [keyof GameRules, string | undefined]
    >;
    if (pendingEntries.length > 0) {
      const merged: Record<string, number> = { ...rules };
      let changed = false;
      for (const [key, raw] of pendingEntries) {
        if (raw === undefined) continue;
        const trimmed = raw.trim();
        if (trimmed === "") continue;
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed) && parsed !== rules[key]) {
          merged[key] = parsed;
          changed = true;
        }
      }
      setDrafts({});
      if (changed) onPreset(normalizeGameRules(merged));
    }
    onClose();
  }

  return (
    <div className="rules-dialog-body" data-testid="rules-dialog">
      <div className="rules-topline">
        <div>
          <h2 id="dialog-title">{t.rulesDialog.title}</h2>
          <p>{t.rulesDialog.subtitle}</p>
        </div>
        <span
          className={`rules-active-label ${activePreset ? "preset-active" : "custom-active"}`}
          data-testid="rules-active-label"
        >
          {presetLabel}
        </span>
      </div>

      <div
        className="rules-presets"
        role="group"
        aria-label={t.rulesDialog.presetsAria}
      >
        {RULES_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`preset-button ${activePreset?.id === preset.id ? "active" : ""}`}
            aria-pressed={activePreset?.id === preset.id}
            data-testid={`rules-preset-${preset.id}`}
            onClick={() => {
              setDrafts({});
              onPreset(normalizeGameRules(preset.rules));
            }}
          >
            {t.rulesDialog.presets[preset.id]}
          </button>
        ))}
      </div>

      {GROUP_KEYS.map((group) => (
        <section
          className="rules-section"
          key={group.id}
          aria-labelledby={`rules-${group.id}-title`}
          data-testid={`rules-group-${group.id}`}
        >
          <h3 id={`rules-${group.id}-title`}>{t.rulesDialog.groups[group.id]}</h3>
          <div className="rules-grid">
            {group.fields.map((fieldKey) => {
              const copy = t.rulesDialog.fields[fieldKey];
              const limits = RULE_LIMITS[fieldKey];
              const value = rules[fieldKey];
              const displayedNumber = drafts[fieldKey] ?? String(value);
              const id = `rule-${fieldKey}`;
              return (
                <div className="rule-row" key={fieldKey}>
                  <div className="rule-heading">
                    <label htmlFor={id}>{copy.label}</label>
                    <output
                      htmlFor={id}
                      data-testid={`rules-${fieldKey}-value`}
                    >
                      {formatRuleValue(fieldKey, value)}
                    </output>
                  </div>
                  <div className="rule-controls">
                    <input
                      id={id}
                      className="rule-slider"
                      type="range"
                      min={limits.min}
                      max={limits.max}
                      step={limits.step}
                      value={value}
                      aria-label={copy.label}
                      title={copy.hint}
                      data-testid={`rules-${fieldKey}`}
                      onChange={(event) => {
                        clearDraft(fieldKey);
                        onChange(fieldKey, Number(event.currentTarget.value));
                      }}
                    />
                    <input
                      className="rule-number"
                      type="number"
                      min={limits.min}
                      max={limits.max}
                      step={limits.step}
                      value={displayedNumber}
                      aria-label={t.rulesDialog.exactAria(copy.label)}
                      title={t.rulesDialog.exactTitle(copy.label)}
                      data-testid={`rules-${fieldKey}-number`}
                      onChange={(event) => {
                        const raw = event.currentTarget.value;
                        setDrafts((prev) => ({ ...prev, [fieldKey]: raw }));
                        const trimmed = raw.trim();
                        if (trimmed === "") return;
                        const next = Number(trimmed);
                        if (canAutoCommit(fieldKey, next, rules)) {
                          onChange(fieldKey, next);
                        }
                      }}
                      onBlur={() => commitField(fieldKey)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          commitField(fieldKey);
                        }
                      }}
                    />
                  </div>
                  <p className="rule-hint">{copy.hint}</p>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <p className="rules-note">{t.rulesDialog.note}</p>

      <div className="rules-actions">
        <button
          type="button"
          className="rules-reset"
          data-testid="rules-reset"
          onClick={() => {
            setDrafts({});
            onPreset(DEFAULT_GAME_RULES);
          }}
        >
          {t.rulesDialog.resetClassic}
        </button>
        <button
          type="button"
          className="arcade-button rules-done"
          data-testid="rules-done"
          onClick={handleDone}
        >
          {t.rulesDialog.done}
        </button>
      </div>
    </div>
  );
}
