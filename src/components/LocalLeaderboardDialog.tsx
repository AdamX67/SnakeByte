import { useState } from "react";
import { Icon } from "./Icon";
import type { Mode } from "../game/engine";
import { useI18n, type LanguageCode, type Translations } from "../game/i18n";
import { formatScore, type HighScore } from "../game/storage";
import { describeRuleChanges, isCustomRules } from "../game/rules";

type Filter = "all" | Mode;
type RuleFilter = "all" | "classic" | "custom";

function relativeDate(
  timestamp: number,
  language: LanguageCode,
  t: Translations,
) {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return t.leaderboard.justNow;
  if (seconds < 3600)
    return t.leaderboard.minutesAgo(Math.floor(seconds / 60));
  if (seconds < 86_400)
    return t.leaderboard.hoursAgo(Math.floor(seconds / 3600));
  if (seconds < 604_800)
    return t.leaderboard.daysAgo(Math.floor(seconds / 86_400));
  return new Date(timestamp).toLocaleDateString(language, {
    month: "short",
    day: "numeric",
  });
}

export function LocalLeaderboardDialog({
  scores,
  latestId,
  onClear,
}: {
  scores: HighScore[];
  latestId: string | null;
  onClear: () => void;
}) {
  const { language, t } = useI18n();
  const [filter, setFilter] = useState<Filter>("all");
  const [ruleFilter, setRuleFilter] = useState<RuleFilter>("all");
  const [confirming, setConfirming] = useState(false);

  const hasCustomRuns = scores.some((entry) => isCustomRules(entry.rules));
  const classicBest =
    scores.find((entry) => !isCustomRules(entry.rules))?.score ?? 0;

  const filtered = scores.filter((entry) => {
    if (filter !== "all" && entry.mode !== filter) return false;
    if (ruleFilter === "classic" && isCustomRules(entry.rules)) return false;
    if (ruleFilter === "custom" && !isCustomRules(entry.rules)) return false;
    return true;
  });

  const best = scores[0]?.score ?? 0;
  const modesPlayed = new Set(scores.map((entry) => entry.mode)).size;
  const filters: Array<{ value: Filter; label: string }> = [
    { value: "all", label: t.leaderboard.all },
    { value: "easy", label: t.modes.easy.label },
    { value: "medium", label: t.modes.medium.label },
    { value: "hard", label: t.modes.hard.label },
  ];
  const ruleFilters: Array<{ value: RuleFilter; label: string }> = [
    { value: "all", label: t.leaderboard.allRules },
    { value: "classic", label: t.leaderboard.classic },
    { value: "custom", label: t.leaderboard.custom },
  ];

  const activeRuleLabel =
    ruleFilter === "all"
      ? ""
      : ruleFilter === "classic"
        ? t.leaderboard.classic.toLowerCase()
        : t.leaderboard.custom.toLowerCase();
  const activeModeLabel =
    filter === "all" ? "" : t.modes[filter].label.toLowerCase();

  return (
    <div className="local-board-dialog" data-testid="local-leaderboard-dialog">
      <div className="board-dialog-title">
        <div>
          <h2 id="dialog-title">{t.leaderboard.title}</h2>
          <p>{t.leaderboard.subtitle}</p>
        </div>
        <span className="local-only-badge">
          <Icon name="disk" size={12} />
          {t.leaderboard.localBadge}
        </span>
      </div>

      <div className="board-summary" aria-label={t.leaderboard.summaryAria}>
        <div className="board-summary-stat">
          <span>{t.leaderboard.personalBest}</span>
          <strong>{formatScore(best)}</strong>
        </div>
        {hasCustomRuns && (
          <>
            <div className="board-summary-divider" />
            <div
              className="board-summary-stat"
              data-testid="board-classic-best"
            >
              <span>{t.leaderboard.classicBest}</span>
              <strong>{formatScore(classicBest)}</strong>
            </div>
          </>
        )}
        <div className="board-summary-divider" />
        <div className="board-summary-stat">
          <span>{t.leaderboard.savedRuns}</span>
          <strong>{String(scores.length).padStart(2, "0")}</strong>
        </div>
        <div className="board-summary-divider" />
        <div className="board-summary-stat">
          <span>{t.leaderboard.modesPlayed}</span>
          <strong>
            {modesPlayed}
            <small>/3</small>
          </strong>
        </div>
      </div>

      <div className="board-toolbar">
        <div className="board-filter-groups">
          <div
            className="board-filters"
            role="group"
            aria-label={t.leaderboard.filterDifficultyAria}
          >
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                className={filter === item.value ? "active" : ""}
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {hasCustomRuns && (
            <div
              className="board-filters board-rule-filters"
              role="group"
              aria-label={t.leaderboard.filterRuleSetAria}
              data-testid="board-rule-filters"
            >
              {ruleFilters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={ruleFilter === item.value ? "active" : ""}
                  aria-pressed={ruleFilter === item.value}
                  onClick={() => setRuleFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {scores.length > 0 && (
          <button
            type="button"
            className="board-clear"
            onClick={() => setConfirming(true)}
          >
            {t.leaderboard.clear}
          </button>
        )}
      </div>

      {confirming && (
        <div
          className="clear-confirm"
          role="alert"
          aria-label={t.leaderboard.confirmAria}
        >
          <p>{t.leaderboard.confirmPrompt(scores.length)}</p>
          <div>
            <button
              type="button"
              className="clear-confirm-yes"
              onClick={() => {
                onClear();
                setConfirming(false);
              }}
            >
              {t.leaderboard.confirmYes}
            </button>
            <button
              type="button"
              className="clear-confirm-no"
              onClick={() => setConfirming(false)}
            >
              {t.leaderboard.confirmNo}
            </button>
          </div>
        </div>
      )}

      <div className="board-table-wrap">
        <table className="board-table" aria-label={t.leaderboard.tableAria}>
          <caption className="sr-only">{t.leaderboard.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{t.leaderboard.colRank}</th>
              <th scope="col">{t.leaderboard.colMode}</th>
              <th scope="col">{t.leaderboard.colApples}</th>
              <th scope="col">{t.leaderboard.colWhen}</th>
              <th scope="col">{t.leaderboard.colScore}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry, index) => {
              const custom = isCustomRules(entry.rules);
              const ruleSummary = describeRuleChanges(entry.rules);
              return (
                <tr
                  key={entry.id}
                  className={
                    entry.id === latestId ? "board-latest-row" : undefined
                  }
                >
                  <td>
                    <span className={`board-rank board-rank-${index + 1}`}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </td>
                  <td>
                    <span className={`board-mode board-mode-${entry.mode}`}>
                      {t.modes[entry.mode].label}
                    </span>
                    {custom && (
                      <span
                        className="custom-rule-badge"
                        title={ruleSummary}
                        aria-label={`${t.side.customRulesPrefix}: ${ruleSummary}`}
                      >
                        {t.leaderboard.custom}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="board-apples">
                      <Icon name="apple" size={12} />
                      {entry.apples}
                    </span>
                  </td>
                  <td>
                    <time
                      className="board-when"
                      dateTime={new Date(entry.date).toISOString()}
                      title={new Date(entry.date).toLocaleString(language)}
                    >
                      {relativeDate(entry.date, language, t)}
                    </time>
                  </td>
                  <td className="board-score">{formatScore(entry.score)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filtered.length && (
          <div className="board-empty-state">
            <Icon name="trophy" size={24} />
            <strong>
              {scores.length
                ? t.leaderboard.emptyFiltered(activeRuleLabel, activeModeLabel)
                : t.leaderboard.emptyFirst}
            </strong>
            <span>
              {scores.length
                ? t.leaderboard.emptyFilteredHint
                : t.leaderboard.emptyFirstHint}
            </span>
          </div>
        )}
      </div>

      <p className="board-footnote">
        <Icon name="disk" size={12} />
        {t.leaderboard.footnote}
      </p>
    </div>
  );
}
