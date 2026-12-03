import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "./Icon";
import { getAccountClient } from "../game/account";
import {
  fetchLeaderboard,
  type LeaderboardEntry,
} from "../game/leaderboard";

/**
 * The shared board.
 *
 * It loads on open and can be refreshed by hand, but it does **not** poll: a
 * leaderboard changes when someone finishes a run, not while you watch it, and a
 * background request every few seconds would spend battery to redraw the same
 * list. The Refresh button is the honest version of the same feature.
 *
 * Signed-out visitors still see the board — reading is public — but are told
 * plainly that publishing needs an account, instead of being shown an empty
 * list that looks broken.
 */
export function LeaderboardPanel({
  canPublish,
  onOpenAccount,
  refreshKey,
  t,
}: {
  canPublish: boolean;
  onOpenAccount: () => void;
  /** Bumped by the app after a run so an open board picks up the new score. */
  refreshKey: number;
  t: {
    title: string;
    subtitle: string;
    loading: string;
    empty: string;
    error: string;
    retry: string;
    refresh: string;
    signInToPublish: string;
    signInCta: string;
    you: string;
    rankHeader: string;
    playerHeader: string;
    scoreHeader: string;
    levelsHeader: string;
    scoreCell: (score: number) => string;
    levelCell: (level: number) => string;
    clearedCell: (cleared: number) => string;
  };
}) {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const ticket = ++requestRef.current;
    setBusy(true);
    setError(null);
    const sb = await getAccountClient();
    if (!sb) {
      if (ticket === requestRef.current) {
        setError(t.error);
        setBusy(false);
      }
      return;
    }
    const result = await fetchLeaderboard(sb);
    if (ticket !== requestRef.current) return;
    if (result.ok) {
      setEntries(result.entries);
      setError(null);
    } else {
      setError(t.error);
    }
    setBusy(false);
  }, [t.error]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <section className="leaderboard" data-testid="leaderboard">
      <header className="leaderboard-head">
        <div>
          <h2>{t.title}</h2>
          <p>{t.subtitle}</p>
        </div>
        <button
          type="button"
          className="leaderboard-refresh"
          data-testid="leaderboard-refresh"
          onClick={() => void load()}
          disabled={busy}
        >
          <Icon name="restart" size={12} />
          {busy ? t.loading : t.refresh}
        </button>
      </header>

      {error && (
        <p className="leaderboard-error" role="status" data-testid="leaderboard-error">
          {error}{" "}
          <button type="button" className="link-button" onClick={() => void load()}>
            {t.retry}
          </button>
        </p>
      )}

      {!error && entries === null && (
        <p className="leaderboard-loading" data-testid="leaderboard-loading">
          {t.loading}
        </p>
      )}

      {!error && entries !== null && entries.length === 0 && (
        <p className="leaderboard-empty" data-testid="leaderboard-empty">
          {t.empty}
        </p>
      )}

      {entries !== null && entries.length > 0 && (
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th scope="col">{t.rankHeader}</th>
              <th scope="col">{t.playerHeader}</th>
              <th scope="col">{t.scoreHeader}</th>
              <th scope="col">{t.levelsHeader}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, index) => (
              <tr
                key={entry.userId}
                className={entry.isSelf ? "self" : ""}
                data-testid="leaderboard-row"
                data-self={entry.isSelf ? "true" : "false"}
              >
                <td className="leaderboard-rank">
                  {index < 3 ? (
                    <span className={`rank-medal rank-${index + 1}`}>
                      {index + 1}
                    </span>
                  ) : (
                    index + 1
                  )}
                </td>
                <td className="leaderboard-name">
                  {entry.name}
                  {entry.isSelf && <span className="leaderboard-you">{t.you}</span>}
                </td>
                <td className="leaderboard-score" title={t.scoreCell(entry.bestScore)}>
                  {t.scoreCell(entry.bestScore)}
                </td>
                <td className="leaderboard-levels" title={t.clearedCell(entry.levelsCleared)}>
                  {t.levelCell(entry.bestLevel)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!canPublish && (
        <p className="leaderboard-signin" data-testid="leaderboard-signin">
          {t.signInToPublish}{" "}
          <button type="button" className="link-button" onClick={onOpenAccount}>
            {t.signInCta}
          </button>
        </p>
      )}
    </section>
  );
}
