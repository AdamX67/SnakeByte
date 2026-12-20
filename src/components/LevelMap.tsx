import { useEffect, useMemo, useState } from "react";

import { Icon } from "./Icon";
import {
  LEVELS_PER_PAGE,
  MAX_LEVEL_ID,
  levelChallenge,
  levelWorld,
  pathProgress,
  unlockedLevelId,
  type LevelChallenge,
} from "../game/challenges";

/**
 * The level map: a winding path of nodes rather than a list.
 *
 * The path is drawn as one SVG polyline whose points are computed from a
 * serpentine wave, so the trail reads as a snake-swallow route without needing
 * hand-placed coordinates for thirty nodes. Each node is a real `<button>`
 * positioned over the path, which keeps keyboard and screen-reader behaviour
 * ordinary — the drawing is decoration, the buttons are the interface.
 *
 * Cleared levels get a tick, the next level pulses, and everything beyond it is
 * locked. Nothing here decides *what* a level is; `challenges.ts` owns that, and
 * this component only renders it.
 */

const COLUMNS = 6;
/** Vertical spacing between path nodes, in px. */
const STEP_Y = 108;
/** Horizontal span of one row of the serpentine. */
const SPAN_X = 250;
const PAD_X = 34;
const PAD_Y = 46;

function nodePosition(index: number): { x: number; y: number } {
  const row = Math.floor(index / COLUMNS);
  const column = index % COLUMNS;
  // Every other row runs right-to-left, so the path snakes instead of zigzagging.
  const offset = row % 2 === 0 ? column : COLUMNS - 1 - column;
  const x = PAD_X + (offset / (COLUMNS - 1)) * SPAN_X;
  const y = PAD_Y + row * STEP_Y;
  return { x, y };
}

export function LevelMap({
  cleared,
  highestCleared = 0,
  onPlay,
  t,
}: {
  cleared: readonly number[];
  highestCleared?: number;
  onPlay: (level: LevelChallenge) => void;
  t: {
    mapTitle: string;
    mapAria: string;
    mapCleared: (done: number, total: number) => string;
    levelNode: (id: number, objective: string) => string;
    levelLocked: (id: number) => string;
    playLevel: string;
    replayLevel: string;
    applesObjective: (target: number) => string;
    surviveObjective: (target: number) => string;
    secondsLabel: (seconds: number) => string;
  };
}) {
  const open = unlockedLevelId(cleared, highestCleared);
  const done = pathProgress(cleared, highestCleared);
  const [pageStart, setPageStart] = useState(1);
  const currentPageStart = Math.floor((open - 1) / LEVELS_PER_PAGE) * LEVELS_PER_PAGE + 1;

  useEffect(() => {
    setPageStart(currentPageStart);
  }, [currentPageStart]);

  const visibleLevels = useMemo(
    () =>
      Array.from({ length: Math.min(LEVELS_PER_PAGE, MAX_LEVEL_ID - pageStart + 1) }, (_, index) =>
        levelChallenge(pageStart + index),
      ).filter((level): level is LevelChallenge => level !== null),
    [pageStart],
  );
  const points = useMemo(
    () => visibleLevels.map((_, index) => nodePosition(index)),
    [visibleLevels],
  );
  const rows = Math.ceil(visibleLevels.length / COLUMNS);
  const height = PAD_Y + (rows - 1) * STEP_Y + PAD_Y;

  const path = points.map((point, index) =>
    index === 0 ? `M${point.x},${point.y}` : `L${point.x},${point.y}`,
  ).join(" ");

  return (
    <section className="level-map" aria-labelledby="level-map-title">
      <div className="section-heading">
        <Icon name="flag" size={17} />
        <h2 id="level-map-title">{t.mapTitle}</h2>
        <span className="level-chip" data-testid="map-progress">
          {t.mapCleared(done, MAX_LEVEL_ID)}
        </span>
      </div>

      <nav className="level-map-navigation" aria-label="Level path pages">
        <button
          type="button"
          aria-label="Previous level section"
          data-testid="level-map-previous"
          disabled={pageStart <= 1}
          onClick={() => setPageStart((start) => Math.max(1, start - LEVELS_PER_PAGE))}
        >
          ‹
        </button>
        <span data-testid="level-map-range">
          Levels {pageStart.toLocaleString()}–{Math.min(MAX_LEVEL_ID, pageStart + LEVELS_PER_PAGE - 1).toLocaleString()} / {MAX_LEVEL_ID.toLocaleString()}
        </span>
        <button
          type="button"
          aria-label="Next level section"
          data-testid="level-map-next"
          disabled={pageStart + LEVELS_PER_PAGE > MAX_LEVEL_ID}
          onClick={() => setPageStart((start) => Math.min(MAX_LEVEL_ID, start + LEVELS_PER_PAGE))}
        >
          ›
        </button>
      </nav>

      <div
        className="level-map-board"
        data-testid="level-map"
        role="group"
        aria-label={t.mapAria}
        style={{ height }}
      >
        <svg
          className="level-map-path"
          viewBox={`0 0 ${PAD_X * 2 + SPAN_X} ${height}`}
          aria-hidden="true"
          focusable="false"
          preserveAspectRatio="none"
        >
          <path d={path} className="level-map-trail" />
          {/* The walked part is drawn again over the full trail. */}
          <path
            d={path}
            className="level-map-trail-walked"
            style={{
              strokeDasharray: 1,
              strokeDashoffset: 0,
            }}
          />
        </svg>

        <ol className="level-map-nodes">
          {visibleLevels.map((level, index) => {
            const { x, y } = points[index];
            const isCleared = level.id <= highestCleared || cleared.includes(level.id);
            const isOpen = level.id <= open;
            const isNext = level.id === open;
            const objective =
              level.kind === "apples"
                ? t.applesObjective(level.target)
                : t.surviveObjective(level.target);
            return (
              <li
                key={level.id}
                className="level-node-item"
                style={{ left: x, top: y }}
              >
                <button
                  type="button"
                  className={[
                    "level-node",
                    `world-${levelWorld(level.id)}`,
                    isCleared ? "cleared" : "",
                    isNext ? "next" : "",
                    isOpen ? "" : "locked",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  disabled={!isOpen}
                  aria-label={
                    isOpen
                      ? t.levelNode(level.id, objective)
                      : t.levelLocked(level.id)
                  }
                  data-testid={`level-node-${level.id}`}
                  data-cleared={isCleared ? "true" : "false"}
                  data-open={isOpen ? "true" : "false"}
                  onClick={() => onPlay(level)}
                >
                  <span className="level-node-number">
                    {isOpen ? level.id : <Icon name="lock" size={11} />}
                  </span>
                  {isCleared && (
                    <span className="level-node-tick" aria-hidden="true">
                      <Icon name="check" size={9} />
                    </span>
                  )}
                </button>
                <span className="level-node-caption" aria-hidden="true">
                  {isCleared
                    ? t.secondsLabel(level.seconds)
                    : isOpen
                      ? (isNext ? t.playLevel : t.replayLevel)
                      : ""}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
