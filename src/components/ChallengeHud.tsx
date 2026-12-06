import { Icon } from "./Icon";
import type { LevelChallenge } from "../game/challenges";

/**
 * The level banner above the board.
 *
 * Three things a player must be able to read at a glance mid-run: what the
 * objective is, how far along they are, and how long is left. Everything else
 * (level number, reward, charm in play) is quieter, because it does not change
 * a decision.
 *
 * The clock turns amber under ten seconds and red under five — a colour cue
 * rather than a sound, so it works with the audio muted.
 */
export function ChallengeHud({
  level,
  apples,
  survivedMs,
  clockLeftMs,
  revives,
  charmName,
  finished = false,
  onQuit,
  t,
}: {
  level: LevelChallenge;
  apples: number;
  survivedMs: number;
  clockLeftMs: number;
  revives: number;
  charmName: string | null;
  /** True once the run is over, which is the only time the clock is shown. */
  finished?: boolean;
  onQuit: () => void;
  t: {
    applesObjective: (target: number) => string;
    surviveObjective: (target: number) => string;
    challengeApples: (have: number, need: number) => string;
    challengeSurvive: (have: number, need: number) => string;
    clockLabel: (seconds: number) => string;
    levelReward: (coins: number) => string;
    quitLevel: string;
  };
}) {
  const secondsLeft = Math.ceil(clockLeftMs / 1000);
  const surviveSeconds = Math.floor(survivedMs / 1000);
  const isApples = level.kind === "apples";
  const done = isApples ? apples : surviveSeconds;
  const need = level.target;
  const fraction = Math.min(1, need ? done / need : 0);
  const urgency =
    secondsLeft <= 5 ? "critical" : secondsLeft <= 10 ? "low" : "normal";
  const objective = isApples
    ? t.applesObjective(need)
    : t.surviveObjective(need);

  return (
    <div
      className={`challenge-hud urgency-${urgency}`}
      data-testid="challenge-hud"
      data-kind={level.kind}
      data-urgency={urgency}
    >
      <div className="challenge-objective">
        <span className="challenge-level-no">L{level.id}</span>
        <div>
          <strong>{objective}</strong>
          <span className="challenge-progress-text" data-testid="challenge-progress">
            {isApples
              ? t.challengeApples(done, need)
              : t.challengeSurvive(surviveSeconds, need)}
          </span>
        </div>
      </div>

      <div
        className="challenge-meter"
        role="progressbar"
        aria-label={objective}
        aria-valuemin={0}
        aria-valuemax={need}
        aria-valuenow={Math.min(need, done)}
        data-testid="challenge-meter"
      >
        <i style={{ width: `${Math.round(fraction * 100)}%` }} />
      </div>

      <div className="challenge-side">
        {/*
          The clock is hidden until the run ends. A visible countdown turns a
          level into a stopwatch: players watch the number instead of the board,
          and the last ten seconds become a panic rather than a decision. It is
          shown only once the result is decided, when knowing the time is
          information about how it went rather than pressure to hurry.
        */}
        {finished && (
          <span
            className="challenge-clock"
            data-testid="challenge-clock"
            data-finished="true"
          >
            <Icon name="timer" size={13} />
            {t.clockLabel(secondsLeft)}
          </span>
        )}
        <span className="challenge-reward" aria-hidden="true">
          <Icon name="coin" size={10} />
          {t.levelReward(level.coins)}
        </span>
        {revives > 0 && (
          <span className="challenge-revive" data-testid="challenge-revive">
            <Icon name="heart" size={12} />×{revives}
          </span>
        )}
        {charmName && (
          <span className="challenge-charm" title={charmName}>
            {charmName}
          </span>
        )}
        <button
          type="button"
          className="challenge-quit"
          data-testid="challenge-quit"
          onClick={onQuit}
        >
          {t.quitLevel}
        </button>
      </div>
    </div>
  );
}

/** The win/lose panel shown over the board once a level ends. */
export function ChallengeResultCard({
  won,
  coins,
  level,
  nextLevel,
  onRetry,
  onNext,
  onBack,
  t,
}: {
  won: boolean;
  coins: number;
  level: LevelChallenge;
  nextLevel: LevelChallenge | null;
  onRetry: () => void;
  onNext: () => void;
  onBack: () => void;
  t: {
    challengeWon: string;
    challengeLost: string;
    challengeRetry: string;
    challengeNext: string;
    mapTitle: string;
    levelReward: (coins: number) => string;
    replayReward: (coins: number) => string;
  };
}) {
  return (
    <div
      className={`challenge-result ${won ? "won" : "lost"}`}
      data-testid="challenge-result"
      data-won={won ? "true" : "false"}
    >
      <div className="challenge-result-text">
        <strong>{won ? t.challengeWon : t.challengeLost}</strong>
        <span>
          {won
            ? level.coins === coins
              ? t.levelReward(coins)
              : t.replayReward(coins)
            : t.challengeRetry}
        </span>
      </div>
      <div className="challenge-result-actions">
        <button type="button" className="arcade-button" data-testid="challenge-retry" onClick={onRetry}>
          {t.challengeRetry}
        </button>
        {won && nextLevel && (
          <button
            type="button"
            className="arcade-button primary"
            data-testid="challenge-next-level"
            onClick={onNext}
          >
            {t.challengeNext}
          </button>
        )}
        <button type="button" className="arcade-button ghost" data-testid="challenge-back" onClick={onBack}>
          {t.mapTitle}
        </button>
      </div>
    </div>
  );
}
