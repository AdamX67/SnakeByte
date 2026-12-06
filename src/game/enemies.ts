/**
 * Hunters: the enemies that only appear in the harder modes.
 *
 * A hunter is a small roaming creature that shares the board with the snake and
 * costs a life on contact. Three rules keep it fair rather than merely hostile:
 *
 * 1. **It is slower than you.** Hunters step on their own tick, always longer
 *    than the snake's, so a player can always outrun one. An enemy you cannot
 *    outrun is not a challenge, it is a coin flip.
 * 2. **It never occupies food.** A hunter standing on an apple would make the
 *    objective impossible, so the spawn picker and the mover both avoid the food
 *    tile.
 * 3. **It cannot enter the snake's head tile through a wrap or a corner.** The
 *    collision test is the tile the hunter moves *onto*, checked after any
 *    bounce, so there is never a hit the player could not have seen coming.
 *
 * The intelligence is deliberately shallow: a hunter walks toward the head when
 * it can see it in a straight line, and otherwise wanders. A perfect pursuer
 * would be unbeatable at speed; a pure random walker would be scenery.
 */
import { COLS, ROWS, type Point } from "./engine";

export type Hunter = {
  id: number;
  x: number;
  y: number;
  /** Remaining ticks before the next step. */
  cooldown: number;
};

/** Modes that spawn hunters. Nightmare is a separate toggle, handled by the app. */
export const ENEMY_MODES = ["hard"] as const;

/** One hunter on hard, two on nightmare — the app decides, this is the ceiling. */
export const MAX_HUNTERS = 2;

/**
 * Ticks between hunter steps, as a multiple of the snake's own tick.
 *
 * 2.2 means a hunter moves at under half the snake's speed at every difficulty.
 * The snake also accelerates as it eats, so the gap widens as a run goes on,
 * which is the right direction: the board gets busier but never outpaces you.
 */
export const HUNTER_TICK_FACTOR = 2.2;

export function hunterInterval(snakeIntervalMs: number): number {
  const safe = Number.isFinite(snakeIntervalMs) ? snakeIntervalMs : 100;
  return Math.max(140, Math.round(Math.max(24, safe) * HUNTER_TICK_FACTOR));
}

/** Pick a spawn tile away from the head, the food, and the snake's body. */
export function spawnHunter(
  id: number,
  snake: readonly Point[],
  food: Point,
  random: () => number = Math.random,
): Hunter {
  const blocked = new Set<number>();
  for (const part of snake) blocked.add(part.y * COLS + part.x);
  blocked.add(food.y * COLS + food.x);
  const head = snake[0] ?? { x: 0, y: 0 };
  // Corners first: a hunter that appears in your path is cheap; one that
  // appears far away gives you time to notice it.
  const corners: Point[] = [
    { x: 1, y: 1 },
    { x: COLS - 2, y: 1 },
    { x: 1, y: ROWS - 2 },
    { x: COLS - 2, y: ROWS - 2 },
  ];
  const candidates = corners
    .filter((point) => !blocked.has(point.y * COLS + point.x))
    .sort(
      (a, b) =>
        Math.hypot(b.x - head.x, b.y - head.y) -
        Math.hypot(a.x - head.x, a.y - head.y),
    );
  const start =
    candidates.length > 0
      ? candidates[0]
      : freeTile(blocked, random) ?? { x: COLS - 2, y: ROWS - 2 };
  return { id, x: start.x, y: start.y, cooldown: 0 };
}

function freeTile(
  blocked: Set<number>,
  random: () => number,
): Point | null {
  const free: Point[] = [];
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (!blocked.has(y * COLS + x)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(random() * free.length) % free.length];
}

export type HunterStep = {
  hunter: Hunter;
  /** True when the new tile is the snake's head, which is a life lost. */
  hit: boolean;
};

/**
 * Advances one hunter by one step.
 *
 * The chase is a greedy choice between the two axes toward the head, with the
 * other axis tried first when the direct one is blocked. Walls, the snake's body
 * and the food all count as blocked, so a hunter pressed into a corner simply
 * stops for a tick rather than walking through anything.
 */
export function stepHunter(
  hunter: Hunter,
  snake: readonly Point[],
  food: Point,
  random: () => number = Math.random,
): HunterStep {
  const head = snake[0] ?? { x: 0, y: 0 };
  const body = new Set(snake.slice(1).map((part) => part.y * COLS + part.x));
  const blocked = (x: number, y: number) =>
    x < 0 ||
    y < 0 ||
    x >= COLS ||
    y >= ROWS ||
    body.has(y * COLS + x) ||
    (x === food.x && y === food.y);

  const dx = Math.sign(head.x - hunter.x);
  const dy = Math.sign(head.y - hunter.y);
  // Prefer the larger gap first, so the hunter closes distance evenly.
  const preferX = Math.abs(head.x - hunter.x) >= Math.abs(head.y - hunter.y);
  const options: Point[] = preferX
    ? [
        { x: hunter.x + dx, y: hunter.y },
        { x: hunter.x, y: hunter.y + dy },
      ]
    : [
        { x: hunter.x, y: hunter.y + dy },
        { x: hunter.x + dx, y: hunter.y },
      ];

  const chosen = options.find(
    (point) => (point.x !== hunter.x || point.y !== hunter.y) && !blocked(point.x, point.y),
  );

  if (!chosen) {
    // Boxed in. Wander to any free neighbour so it does not freeze permanently.
    const neighbours: Point[] = [
      { x: hunter.x + 1, y: hunter.y },
      { x: hunter.x - 1, y: hunter.y },
      { x: hunter.x, y: hunter.y + 1 },
      { x: hunter.x, y: hunter.y - 1 },
    ].filter((point) => !blocked(point.x, point.y));
    if (!neighbours.length) {
      return { hunter, hit: false };
    }
    const wander = neighbours[Math.floor(random() * neighbours.length) % neighbours.length];
    return {
      hunter: { ...hunter, x: wander.x, y: wander.y },
      hit: wander.x === head.x && wander.y === head.y,
    };
  }

  return {
    hunter: { ...hunter, x: chosen.x, y: chosen.y },
    hit: chosen.x === head.x && chosen.y === head.y,
  };
}

/**
 * How many lives a run starts with.
 *
 * **Every mode has three now.** The heart counter used to exist only where
 * hunters did, which meant easy and medium had no failure state at all: you
 * could hit a wall forever and only lose fragments. Three hearts everywhere is
 * one rule to learn, and it is the rule the HUD is already showing.
 */
export const LIVES_PER_RUN = 3;

/** Whether this mode spawns hunters. Separate from whether it has lives. */
export function enemiesEnabled(mode: string, nightmare: boolean): boolean {
  return nightmare || mode === "hard";
}

export function startingLives(mode: string, nightmare: boolean): number {
  void mode;
  void nightmare;
  return LIVES_PER_RUN;
}

export function hunterCount(mode: string, nightmare: boolean): number {
  if (nightmare) return 2;
  return mode === "hard" ? 1 : 0;
}

export function sameTile(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}
