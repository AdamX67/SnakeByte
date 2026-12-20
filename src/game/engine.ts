import {
  appleScore,
  DEFAULT_GAME_RULES,
  isGoldenApple,
  modeSpeed,
  normalizeGameRules,
  type GameRules,
} from "./rules";
import {
  hunterInterval,
  spawnHunter,
  stepHunter,
  type Hunter,
} from "./enemies";

export const COLS = 30;
export const ROWS = 18;
/** A longer, more readable snake from the first frame. */
export const START_LENGTH = DEFAULT_GAME_RULES.startingLength;
export const START_HEAD = 9;
/** Visual fruit size in grid cells; the hitbox remains the center cell. */
export const FRUIT_SCALE = 1.65;
/** Below this length, a wall hit ends the run instead of costing a fragment. */
export const MIN_LENGTH = DEFAULT_GAME_RULES.minimumLength;
/** Temporary protection after a wall or body collision; extra bumps are free. */
export const GRACE_MS = DEFAULT_GAME_RULES.wallGraceMs;
const START_Y = 9;

export const MODES = {
  easy: {
    label: "Easy",
    description: "Steady and forgiving",
    interval: DEFAULT_GAME_RULES.speedEasyMs,
    points: DEFAULT_GAME_RULES.moneyEasy,
  },
  medium: {
    label: "Medium",
    description: "Quick, lively corners",
    interval: DEFAULT_GAME_RULES.speedMediumMs,
    points: DEFAULT_GAME_RULES.moneyMedium,
  },
  hard: {
    label: "Hard",
    description: "Blistering pace",
    interval: DEFAULT_GAME_RULES.speedHardMs,
    points: DEFAULT_GAME_RULES.moneyHard,
  },
} as const;

export type Mode = keyof typeof MODES;
export type Phase = "ready" | "playing" | "paused" | "over" | "won";
export type Direction = "up" | "down" | "left" | "right";
export type Point = { x: number; y: number };
export type GameEvent =
  | "start"
  | "eat"
  | "gold"
  | "over"
  | "won"
  | "wall"
  | "graceEnd"
  | "pause"
  | "resume"
  | "ready"
  | "mode";
export type GameView = {
  phase: Phase;
  mode: Mode;
  score: number;
  apples: number;
  length: number;
  pace: number;
  grace: number;
  wallHits: number;
  /** Milliseconds this run has stayed alive (paused time excluded). */
  survivedMs: number;
  /** Clock left on a level challenge, or 0 for free play. */
  clockLeftMs: number;
  /** Apples counted toward the objective, after any charm bonus. */
  challengeApples: number;
  /** Revives the equipped charm has left for this run. */
  revives: number;
  /** Lives left when the mode has hunters; 0 when it does not. */
  lives: number;
  /** Hunters on the board, for drawing. */
  hunters: readonly Hunter[];
  /** True when the run ended because the lives ran out. */
  outOfLives: boolean;
};
export type Particle = Point & {
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  size: number;
  color: string;
};
export type Floater = Point & { text: string; life: number; golden: boolean };

const vector: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const opposite: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export class SnakeEngine {
  phase: Phase = "ready";
  mode: Mode;
  score = 0;
  apples = 0;
  snake: Point[] = [];
  previous: Point[] = [];
  direction: Direction = "right";
  food: Point = { x: 11, y: 9 };
  queue: Direction[] = [];
  elapsed = 0;
  clock = 0;
  foodAge = 1;
  shake = 0;
  flash = 0;
  graceMs = 0;
  wallHits = 0;
  pendingGrowth = 0;
  rules: GameRules = normalizeGameRules(DEFAULT_GAME_RULES);
  particles: Particle[] = [];
  floaters: Floater[] = [];
  onEvent: (event: GameEvent) => void = () => {};

  constructor(mode: Mode = "easy", rules: GameRules = DEFAULT_GAME_RULES) {
    this.mode = mode;
    this.rules = normalizeGameRules(rules);
    this.speedRampPercent = this.rules.speedRampPercent;
    this.resetBoard();
  }

  /** Multiplier applied on top of the rule-set speed. */
  speedScale = 1;

  /** The active speed ramp; a charm may halve it. */
  speedRampPercent: number;

  /*
   * ------------------------------------------------ challenge (level) layer
   *
   * A level adds a clock and a target on top of an ordinary run. It is kept as
   * plain optional fields rather than a second engine so free play and levels
   * share one code path; when `challenge` is null every branch below is a no-op
   * and the cabinet behaves exactly as before.
   */

  /** Milliseconds allowed, or 0 for no clock. */
  challengeClockMs = 0;
  /** Milliseconds of the clock already used. */
  challengeUsedMs = 0;
  /** Apple count that completes an apple-target level; 0 for survival/free play. */
  challengeAppleTarget = 0;
  /** Extra apples credited per pickup (the `applesCount` charm). */
  appleCredits = 1;
  /** Extra tiles of reach around the food (the `widerApples` charm). */
  appleRadius = 0;
  /** Fatal collisions still forgiven this run (the `oneRevive` charm). */
  revivesLeft = 0;

  /*
   * Hunters and lives. Both are off unless `setEnemies` is called, so easy and
   * medium keep the original recovery rules where a run never ends in a death.
   */
  hunters: Hunter[] = [];
  livesLeft = 0;
  outOfLives = false;
  /** Milliseconds accumulated toward the hunters' next step. */
  private hunterClock = 0;
  /** Extra lives granted by a charm, tracked so a reset restores the full count. */
  private baseLives = 0;
  /** How many hunters this run was configured with, so resets keep the count. */
  private hunterTarget = 0;

  /**
   * Turns the hunter layer on for a mode that has enemies.
   *
   * `lives` of 0 disables it entirely rather than granting zero lives, because
   * "no life system" and "no lives left" must not look the same to the caller.
   */
  setEnemies(config: { lives: number; hunters: number }) {
    this.baseLives = Math.max(0, Math.round(config.lives));
    this.livesLeft = this.baseLives;
    this.outOfLives = false;
    this.hunterClock = 0;
    this.hunters = [];
    const count = Math.max(0, Math.min(2, Math.round(config.hunters)));
    this.hunterTarget = count;
    for (let i = 0; i < count; i++) {
      this.hunters.push(
        spawnHunter(i + 1, this.snake, this.food),
      );
    }
  }

  clearEnemies() {
    this.baseLives = 0;
    this.livesLeft = 0;
    this.outOfLives = false;
    this.hunters = [];
    this.hunterClock = 0;
  }

  /** Restores the run's lives without touching the charm-granted revives. */
  private resetHunters() {
    const count = this.hunters.length || this.hunterTarget;
    this.livesLeft = this.baseLives;
    this.outOfLives = false;
    this.hunterClock = 0;
    this.hunters = [];
    for (let i = 0; i < count; i++) {
      this.hunters.push(spawnHunter(i + 1, this.snake, this.food));
    }
  }

  /** Fills the challenge fields and restarts the board. */
  setChallenge(config: {
    clockMs: number;
    appleTarget?: number;
    appleCredits?: number;
    appleRadius?: number;
    revives?: number;
  }) {
    this.challengeClockMs = Math.max(0, Math.round(config.clockMs));
    this.challengeUsedMs = 0;
    this.challengeAppleTarget = Math.max(0, Math.round(config.appleTarget ?? 0));
    this.appleCredits = Math.max(1, Math.round(config.appleCredits ?? 1));
    this.appleRadius = Math.max(0, Math.round(config.appleRadius ?? 0));
    this.revivesLeft = Math.max(0, Math.round(config.revives ?? 0));
    this.ready();
  }

  /** Clears the challenge layer, returning the engine to free play. */
  clearChallenge() {
    this.challengeClockMs = 0;
    this.challengeUsedMs = 0;
    this.challengeAppleTarget = 0;
    this.appleCredits = 1;
    this.appleRadius = 0;
    this.revivesLeft = 0;
  }

  /** Clock remaining, in milliseconds. Zero when there is no challenge clock. */
  get challengeRemainingMs() {
    if (!this.challengeClockMs) return 0;
    return Math.max(0, this.challengeClockMs - this.challengeUsedMs);
  }

  /** Apples counted for an objective, after the charm multiplier. */
  get challengeApples() {
    return this.apples * this.appleCredits;
  }

  get interval() {
    // Speed and its ramp are entirely controlled by the active rule set.
    const base = modeSpeed(this.rules, this.mode);
    const ramp =
      Math.floor(this.apples / 4) *
      (this.speedRampPercent / 100);
    const scaled = (base * Math.max(0.35, 1 - ramp)) / this.speedScale;
    return Math.max(24, scaled);
  }

  /** Nightmare Mode halves the tick; normal play passes 1. */
  setSpeedScale(scale: number) {
    const next = Number.isFinite(scale) ? Math.min(4, Math.max(1, scale)) : 1;
    if (next === this.speedScale) return;
    this.speedScale = next;
    this.elapsed = Math.min(this.elapsed, this.interval);
  }

  get pace() {
    return Math.round(1000 / this.interval);
  }

  get golden() {
    return this.forceGolden || isGoldenApple(this.rules, this.apples);
  }

  setRules(rules: GameRules) {
    this.rules = normalizeGameRules(rules);
    this.graceMs = 0;
    this.pendingGrowth = 0;
    if (this.phase === "ready") {
      this.resetBoard();
    }
  }

  private resetBoard() {
    const length = this.rules.startingLength;
    // Keep the entire opening snake inside the board, even at length 30.
    const headX = Math.max(START_HEAD, length - 1);
    this.snake = Array.from({ length }, (_, i) => ({
      x: headX - i,
      y: START_Y,
    }));
    this.previous = this.snake.map((p) => ({ ...p }));
    this.pendingGrowth = 0;
    if (headX + 2 < COLS) {
      this.direction = "right";
      this.food = { x: headX + 2, y: START_Y };
    } else {
      this.direction = "up";
      this.food = { x: headX, y: START_Y - 2 };
    }
    // Every fresh board restores the full life count and puts the hunters back
    // in the corners, so a restart is never a half-reset.
    if (this.baseLives > 0) this.resetHunters();
  }

  snapshot(): GameView {
    return {
      phase: this.phase,
      mode: this.mode,
      score: this.score,
      apples: this.apples,
      length: this.snake.length || this.rules.startingLength,
      pace: this.pace,
      grace: this.graceMs,
      wallHits: this.wallHits,
      survivedMs: Math.round(this.clock * 1000),
      clockLeftMs: this.challengeRemainingMs,
      challengeApples: this.challengeApples,
      revives: this.revivesLeft,
      lives: this.livesLeft,
      hunters: this.hunters,
      outOfLives: this.outOfLives,
    };
  }

  start(mode: Mode = this.mode) {
    this.mode = mode;
    this.phase = "playing";
    this.resetBoard();
    this.queue = [];
    this.score = 0;
    this.apples = 0;
    this.elapsed = 0;
    this.clock = 0;
    this.shake = 0;
    this.flash = 0;
    this.graceMs = 0;
    this.wallHits = 0;
    this.foodAge = 0;
    this.particles = [];
    this.floaters = [];
    this.onEvent("start");
  }

  ready() {
    this.phase = "ready";
    this.resetBoard();
    this.queue = [];
    this.score = 0;
    this.apples = 0;
    this.elapsed = 0;
    this.clock = 0;
    this.foodAge = 1;
    this.shake = 0;
    this.flash = 0;
    this.graceMs = 0;
    this.wallHits = 0;
    this.particles = [];
    this.floaters = [];
    this.onEvent("ready");
  }

  setMode(mode: Mode) {
    this.mode = mode;
    this.onEvent("mode");
  }

  turn(direction: Direction) {
    if (this.phase !== "playing" || this.queue.length >= 2) return;
    const last = this.queue[this.queue.length - 1] ?? this.direction;
    if (direction !== last && direction !== opposite[last])
      this.queue.push(direction);
  }

  pause() {
    if (this.phase !== "playing") return;
    this.phase = "paused";
    this.queue = [];
    this.onEvent("pause");
  }

  resume() {
    if (this.phase !== "paused") return;
    this.phase = "playing";
    this.onEvent("resume");
  }

  burst(point: Point, colors: string[], count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const speed = (0.3 + Math.random() * 0.7) * power;
      const ttl = 0.25 + Math.random() * 0.42;
      this.particles.push({
        x: point.x + 0.5,
        y: point.y + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life: ttl,
        ttl,
        size: 0.11 + Math.random() * 0.15,
        color: colors[i % colors.length],
      });
    }
    if (this.particles.length > 96)
      this.particles.splice(0, this.particles.length - 96);
  }

  /**
   * God mode: a local, single-player convenience. When set, a collision bounces
   * the snake instead of ending the run. It is deliberately a plain public field
   * rather than a secret — every player already has devtools, and this affects
   * only their own run.
   */
  invincible = false;

  /** God mode: every apple counts as golden. Local, like `invincible`. */
  forceGolden = false;

  /**
   * Takes one heart, and ends the run when none are left.
   *
   * Shared by hunters and by wall/self collisions so both cost the same thing —
   * a player should not have to learn two different failure rules for the same
   * three hearts.
   */
  private spendLife(head: Point) {
    this.livesLeft = Math.max(0, this.livesLeft - 1);
    if (this.livesLeft <= 0) {
      this.outOfLives = true;
      this.endRun(head);
      return false;
    }
    return true;
  }

  /**
   * Moves every hunter once and resolves contact.
   *
   * A hit costs a life and re-spawns the hunters, which gives the player a clear
   * beat to recover instead of being hit again on the next tick. The last life
   * ends the run through the ordinary `endRun` path, so scores, records and the
   * end screen need no special case.
   */
  private stepHunters() {
    if (!this.hunters.length) return;
    let hit = false;
    const moved: Hunter[] = [];
    for (const hunter of this.hunters) {
      const result = stepHunter(hunter, this.snake, this.food);
      if (result.hit) hit = true;
      moved.push(result.hunter);
    }
    this.hunters = moved;

    if (!hit) return;
    this.shake = Math.min(12, this.shake + 7);
    this.flash = Math.max(this.flash, 0.24);
    const head = this.snake[0];
    if (head) this.burst(head, ["#ff7867", "#ffd36b", "#ff4d4d"], 28, 7);
    if (!this.spendLife(head ?? { x: 0, y: 0 })) return;
    // Send the hunters back to the corners so the next few seconds are calm.
    this.hunterClock = 0;
    const count = this.hunterTarget;
    this.hunters = [];
    for (let i = 0; i < count; i++) {
      this.hunters.push(spawnHunter(i + 1, this.snake, this.food));
    }
    this.onEvent("wall");
  }

  private endRun(head: Point, cause: "collision" | "clock" = "collision") {
    /*
     * The revive charm spends itself instead of ending the run: the snake is
     * bounced to safety and keeps its length, so the player sees the same
     * escape a forgiven wall bump gives. Only collisions can be revived — you
     * cannot revive out of the clock running out, because the clock is the
     * level's own objective and would otherwise be meaningless.
     */
    if (cause === "collision" && this.revivesLeft > 0) {
      this.revivesLeft -= 1;
      this.pendingGrowth = 0;
      if (this.bounceFromCollision()) {
        this.previous = this.snake.map((p) => ({ ...p }));
        this.shake = Math.max(this.shake, 5);
        this.flash = Math.max(this.flash, 0.18);
        this.onEvent("graceEnd");
        return;
      }
    }
    this.phase = "over";
    this.graceMs = 0;
    this.queue = [];
    this.pendingGrowth = 0;
    this.shake = 7;
    this.flash = 0.24;
    this.burst(head, ["#c4fa74", "#e7efce", "#7dad46", "#ff977b"], 36, 8);
    this.onEvent("over");
  }

  /**
   * Choose a safe recovery direction after a wall or body collision.
   * ignoreTailFragments previews the board after fragment loss, so a freshly
   * freed tail cell can be used for the escape.
   */
  private bounceFromCollision(ignoreTailFragments = 0): boolean {
    const head = this.snake[0];
    if (!head) return false;
    const effectiveLength = Math.max(
      this.rules.minimumLength,
      this.snake.length - ignoreTailFragments,
    );
    const occupied = new Set(
      this.snake
        .slice(0, Math.max(0, effectiveLength - 1))
        .map((p) => p.y * COLS + p.x),
    );
    const order: Direction[] =
      this.direction === "left" || this.direction === "right"
        ? ["up", "down", "left", "right"]
        : ["left", "right", "up", "down"];
    for (const candidate of order) {
      if (candidate === opposite[this.direction]) continue;
      const move = vector[candidate];
      const x = head.x + move.x;
      const y = head.y + move.y;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (occupied.has(y * COLS + x)) continue;
      this.direction = candidate;
      this.queue = [];
      return true;
    }
    return false;
  }

  /**
   * Wall and self collisions share one recovery rule.
   *
   * When the run has lives, a hit **costs a heart**, not just fragments: three
   * bumps of any kind and the run is over. That is the whole point of the heart
   * counter, and it means a player can no longer shrug off a wall the way the
   * fragment-recovery rule allowed.
   *
   * Without a life system (easy and medium) the older behaviour is kept exactly:
   * lose fragments, bounce to safety, brief protection.
   */
  private recoverFromCollision(head: Point) {
    this.pendingGrowth = 0;

    if (this.baseLives > 0) {
      /*
       * A bump during grace still redirects without charging a heart: the grace
       * window exists so the escape itself does not cost a second life, and
       * charging for it would turn one mistake into two.
       */
      if (this.graceMs > 0 && this.bounceFromCollision()) {
        this.previous = this.snake.map((p) => ({ ...p }));
        this.shake = Math.max(this.shake, 2.4);
        this.flash = Math.max(this.flash, 0.09);
        this.onEvent("wall");
        return;
      }
      this.bounceFromCollision();
      this.previous = this.snake.map((p) => ({ ...p }));
      this.wallHits += 1;
      this.graceMs = this.rules.wallGraceMs;
      this.shake = Math.min(12, 7);
      this.flash = 0.22;
      this.burst(head, ["#ff7867", "#ffd36b", "#ff4d4d"], 26, 6.2);
      this.spendLife(head);
      return;
    }

    if (this.graceMs > 0) {
      if (!this.bounceFromCollision()) {
        this.endRun(head);
        return;
      }
      this.previous = this.snake.map((p) => ({ ...p }));
      // A graced bump still rattles the cabinet, just more gently.
      this.shake = Math.max(this.shake, 2.4);
      this.flash = Math.max(this.flash, 0.09);
      this.onEvent("wall");
      return;
    }
    const remaining = this.snake.length - this.rules.wallCost;
    if (
      remaining < this.rules.minimumLength ||
      !this.bounceFromCollision(this.rules.wallCost)
    ) {
      this.endRun(head);
      return;
    }
    this.snake = this.snake.slice(
      0,
      Math.max(this.rules.minimumLength, remaining),
    );
    this.previous = this.snake.map((p) => ({ ...p }));
    this.wallHits += 1;
    this.graceMs = this.rules.wallGraceMs;
    // Harder hit = harder shake, scaled by the fragments actually lost.
    this.shake = Math.min(12, 5 + this.rules.wallCost * 0.8);
    this.flash = 0.22;
    this.burst(head, ["#f5d36b", "#ff9a41", "#b6ee77", "#ff7867"], 26, 5.8);
    this.onEvent("wall");
  }

  private placeFood(): boolean {
    const occupied = new Set(this.snake.map((p) => p.y * COLS + p.x));
    const head = this.snake[0];
    const nearby: Point[] = [];
    const free: Point[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (occupied.has(y * COLS + x)) continue;
        const p = { x, y };
        free.push(p);
        const distance = Math.abs(x - head.x) + Math.abs(y - head.y);
        if (
          distance >= 4 &&
          distance <= 9 &&
          x > 1 &&
          x < COLS - 2 &&
          y > 1 &&
          y < ROWS - 2
        )
          nearby.push(p);
      }
    }
    if (!free.length) {
      this.phase = "won";
      this.onEvent("won");
      return false;
    }
    const options = nearby.length && !this.golden ? nearby : free;
    this.food = options[Math.floor(Math.random() * options.length)];
    this.foodAge = 0;
    return true;
  }

  step() {
    if (this.phase !== "playing") return;
    this.direction = this.queue.shift() ?? this.direction;
    const head = this.snake[0];
    const move = vector[this.direction];
    const next = { x: head.x + move.x, y: head.y + move.y };
    const reach = this.appleRadius;
    const eating =
      Math.abs(next.x - this.food.x) <= reach &&
      Math.abs(next.y - this.food.y) <= reach;
    const wallHit =
      next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS;
    if (this.snake.length >= this.rules.maxLength) this.pendingGrowth = 0;
    // The tail stays when eating, or while queued growth is being applied.
    const willGrow = eating
      ? this.snake.length < this.rules.maxLength
      : this.pendingGrowth > 0;
    const bodyLength = this.snake.length - (willGrow ? 0 : 1);
    const bodyHit = this.snake.some(
      (p, i) => i < bodyLength && p.x === next.x && p.y === next.y,
    );

    if (wallHit || bodyHit) {
      if (this.invincible) {
        // Bounce out of the collision without losing length or the run.
        this.pendingGrowth = 0;
        this.bounceFromCollision();
        this.previous = this.snake.map((p) => ({ ...p }));
        this.shake = Math.max(this.shake, 1.6);
        this.flash = Math.max(this.flash, 0.06);
        this.onEvent("wall");
        return;
      }
      this.recoverFromCollision(head);
      return;
    }
    this.previous = this.snake;
    this.snake = [next, ...this.snake];
    if (eating && !willGrow) this.snake.pop();
    if (!eating) {
      if (willGrow) this.pendingGrowth -= 1;
      else this.snake.pop();
      return;
    }
    if (willGrow && this.rules.growthPerApple > 1)
      this.pendingGrowth += this.rules.growthPerApple - 1;

    const gold = this.golden;
    const points = appleScore(this.rules, this.mode, this.apples + 1);
    this.score += points;
    this.apples++;
    this.shake = gold ? 3.5 : 1.7;
    this.burst(
      next,
      gold
        ? ["#ffcf59", "#fff0ac", "#ff9a41"]
        : ["#ff7867", "#ffe1b0", "#bcf771", "#e94e4d"],
      gold ? 30 : 18,
      gold ? 6.5 : 4.8,
    );
    this.floaters.push({
      x: next.x + 0.5,
      y: next.y - 0.1,
      text: `+${points}`,
      life: 0.9,
      golden: gold,
    });
    this.onEvent(gold ? "gold" : "eat");
    this.placeFood();
    if (
      this.phase === "playing" &&
      this.challengeAppleTarget > 0 &&
      this.challengeApples >= this.challengeAppleTarget
    ) {
      this.phase = "won";
      this.onEvent("won");
    }
  }

  update(ms: number) {
    if (this.phase === "paused" || this.phase === "ready") return;
    const dt = Math.max(0, Math.min(ms, 85)) / 1000;
    this.clock += dt;
    this.foodAge += dt;
    this.shake = Math.max(0, this.shake - dt * 18);
    this.flash = Math.max(0, this.flash - dt);
    if (this.phase === "playing") {
      if (this.challengeClockMs > 0) {
        this.challengeUsedMs += dt * 1000;
        if (this.challengeUsedMs >= this.challengeClockMs) {
          // Time is up. The run ends here rather than on a collision, so a
          // harness can tell "ran out of clock" from "crashed".
          this.challengeUsedMs = this.challengeClockMs;
          this.endRun(this.snake[0], "clock");
          return;
        }
      }
      if (this.graceMs > 0) {
        this.graceMs = Math.max(0, this.graceMs - dt * 1000);
        if (this.graceMs === 0) this.onEvent("graceEnd");
      }
      this.elapsed += dt * 1000;
      while (this.elapsed >= this.interval && this.phase === "playing") {
        this.elapsed -= this.interval;
        this.step();
      }
      /*
       * Hunters move on their own, slower tick. Running them inside the snake's
       * step loop would make their speed rise with the snake's, which is the one
       * thing the fairness rule forbids.
       */
      if (this.hunters.length && this.phase === "playing") {
        this.hunterClock += dt * 1000;
        const interval = hunterInterval(this.interval);
        while (this.hunterClock >= interval && this.phase === "playing") {
          this.hunterClock -= interval;
          this.stepHunters();
        }
      }
    }
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += dt * 7;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.y -= dt * 1.8;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }
}
