import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * Hunters and the Christmas board. The fairness rules are the ones worth
 * pinning: an enemy you cannot outrun, or one that spawns on your food, turns a
 * difficulty setting into a coin flip.
 */
const bundling = (entry) =>
  buildSync({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    define: { "import.meta.env.DEV": "false" },
  });

const load = (bundle) =>
  import(
    `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
  );

const E = await load(bundling("src/game/enemies.ts"));
const P = await load(bundling("src/game/progress.ts"));
const B = await load(bundling("src/game/backgrounds.ts"));

const tick = (mode) => {
  // The engine's own interval maths, mirrored here so the test does not need a
  // browser canvas to ask the only question that matters: is a hunter slower?
  const base = { easy: 148, medium: 106, hard: 76 }[mode];
  return base;
};

test("a hunter is always slower than the snake, in every mode", () => {
  for (const mode of ["easy", "medium", "hard"]) {
    const snake = tick(mode);
    const hunter = E.hunterInterval(snake);
    assert.ok(
      hunter > snake * 1.5,
      `${mode}: hunter ${hunter}ms must be well above the snake's ${snake}ms`,
    );
  }
});

test("a degenerate interval still yields a playable hunter tick", () => {
  assert.ok(E.hunterInterval(0) >= 140);
  assert.ok(E.hunterInterval(Number.NaN) >= 140);
});

test("only hard and nightmare have enemies", () => {
  assert.equal(E.enemiesEnabled("easy", false), false);
  assert.equal(E.enemiesEnabled("medium", false), false);
  assert.equal(E.enemiesEnabled("hard", false), true);
  assert.equal(E.enemiesEnabled("easy", true), true, "nightmare is a toggle");
  assert.equal(E.enemiesEnabled("medium", true), true);
});

test("every mode gives three lives", () => {
  for (const mode of ["easy", "medium", "hard"]) {
    assert.equal(E.startingLives(mode, false), 3, mode);
    assert.equal(E.startingLives(mode, true), 3, `${mode} nightmare`);
  }
  // Hearts everywhere, hunters still only where the difficulty has them.
  assert.equal(E.enemiesEnabled("easy", false), false);
  assert.equal(E.hunterCount("easy", false), 0);
});

test("nightmare is busier than hard", () => {
  assert.equal(E.hunterCount("hard", false), 1);
  assert.equal(E.hunterCount("easy", true), 2);
  assert.equal(E.hunterCount("medium", false), 0);
  assert.ok(E.hunterCount("easy", true) <= E.MAX_HUNTERS);
});

test("a hunter never spawns on the food or the snake's body", () => {
  const snake = [
    { x: 5, y: 5 },
    { x: 4, y: 5 },
    { x: 3, y: 5 },
  ];
  const food = { x: 9, y: 9 };
  for (let attempt = 0; attempt < 50; attempt++) {
    const hunter = E.spawnHunter(1, snake, food);
    assert.notDeepEqual({ x: hunter.x, y: hunter.y }, food);
    assert.equal(
      snake.some((part) => part.x === hunter.x && part.y === hunter.y),
      false,
    );
    assert.ok(hunter.x >= 0 && hunter.x < 30);
    assert.ok(hunter.y >= 0 && hunter.y < 18);
  }
});

test("a hunter spawns away from the head, not on top of it", () => {
  const snake = Array.from({ length: 6 }, (_, i) => ({ x: 12 - i, y: 9 }));
  const hunter = E.spawnHunter(1, snake, { x: 20, y: 3 });
  const distance = Math.hypot(hunter.x - 12, hunter.y - 9);
  assert.ok(distance > 8, `spawned ${distance} tiles away, too close`);
});

test("a hunter closes on the head and reports a hit only on contact", () => {
  const snake = [
    { x: 6, y: 5 },
    { x: 5, y: 5 },
    { x: 4, y: 5 },
  ];
  const food = { x: 20, y: 15 };
  let hunter = { id: 1, x: 9, y: 5, cooldown: 0 };
  let hit = false;
  for (let step = 0; step < 10 && !hit; step++) {
    const result = E.stepHunter(hunter, snake, food);
    hunter = result.hunter;
    hit = result.hit;
    // It must never stand on the food.
    assert.notDeepEqual({ x: hunter.x, y: hunter.y }, food);
  }
  assert.equal(hit, true, "the hunter should reach the head eventually");
});

test("a hunter will not walk through the snake's body or the walls", () => {
  // Boxed in by body segments on three sides and the wall on the fourth.
  const snake = [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 1, y: 2 },
    { x: 0, y: 1 },
  ];
  const hunter = { id: 1, x: 1, y: 0, cooldown: 0 };
  const result = E.stepHunter(hunter, snake, { x: 20, y: 15 });
  const occupied = new Set(snake.slice(1).map((p) => `${p.x},${p.y}`));
  assert.equal(occupied.has(`${result.hunter.x},${result.hunter.y}`), false);
  assert.ok(result.hunter.x >= 0 && result.hunter.x < 30);
  assert.ok(result.hunter.y >= 0 && result.hunter.y < 18);
});

test("a hunter refuses to step onto food, even when it is the shortest path", () => {
  // Food directly between the hunter and the head: the greedy choice would be
  // to walk onto it, so this is exactly the case the rule exists for.
  const snake = [
    { x: 1, y: 5 },
    { x: 0, y: 5 },
  ];
  const food = { x: 3, y: 5 };
  const hunter = { id: 1, x: 4, y: 5, cooldown: 0 };
  for (let step = 0; step < 12; step++) {
    const result = E.stepHunter(hunter, snake, food);
    assert.notDeepEqual(
      { x: result.hunter.x, y: result.hunter.y },
      food,
      "a hunter must never stand on the food",
    );
  }
});

/* -------------------------------------------------------- christmas board */

test("the Christmas board exists, is free, and is a real theme", () => {
  const board = P.BACKGROUNDS.find((bg) => bg.id === "christmas");
  assert.ok(board, "christmas board is in the catalog");
  assert.equal(board.price, 0, "seasonal boards are not sold");
  assert.equal(board.seasonal, true);
  assert.deepEqual([...board.months], [11], "December only");
  const theme = B.backgroundTheme("christmas");
  assert.equal(theme.id, "christmas");
  assert.equal(theme.snow, true, "the board has snow");
  // It must be visually distinct from forest rather than a retint.
  const forest = B.backgroundTheme("forest");
  assert.notEqual(theme.base, forest.base);
  assert.notEqual(theme.frame, forest.frame);
});

test("seasonal boards appear only in their month", () => {
  const christmas = P.BACKGROUNDS.find((bg) => bg.id === "christmas");
  for (let month = 0; month < 12; month++) {
    assert.equal(
      P.backgroundAvailable(christmas, month),
      month === 11,
      `month ${month}`,
    );
  }
  // Ordinary boards are always available.
  const forest = P.BACKGROUNDS.find((bg) => bg.id === "forest");
  assert.equal(P.backgroundAvailable(forest, 3), true);
});

test("December grants the board, and ownership is kept afterwards", () => {
  const start = P.defaultProgress();
  const december = P.grantSeasonalBackgrounds(start, 11);
  assert.ok(december.ownedBackgrounds.includes("christmas"));

  // The grant is idempotent: loading twice must not duplicate the entry.
  const again = P.grantSeasonalBackgrounds(december, 11);
  assert.equal(again, december, "no change means no new object");

  // Out of season nothing is taken away, and nothing new is handed out.
  const january = P.grantSeasonalBackgrounds(P.defaultProgress(), 0);
  assert.equal(january.ownedBackgrounds.includes("christmas"), false);
  const kept = P.grantSeasonalBackgrounds(december, 6);
  assert.ok(kept.ownedBackgrounds.includes("christmas"));
});

test("normalising a save never invents seasonal inventory", () => {
  // The validator describes what it was given; the grant is a separate step.
  const normalized = P.normalizeProgress({
    ownedBackgrounds: ["forest"],
    equippedBackground: "forest",
  });
  assert.deepEqual(normalized.ownedBackgrounds, ["forest"]);
});

const Engine = (await load(bundling("src/game/engine.ts"))).SnakeEngine;

/** Drives the snake straight into a wall with no grace, so every step collides. */
const bump = (engine, keepGrace = false, length = 3) => {
  if (!keepGrace) engine.graceMs = 0;
  engine.snake = Array.from({ length }, (_, i) => ({ x: i, y: 5 }));
  engine.previous = engine.snake.map((p) => ({ ...p }));
  engine.queue = [];
  engine.direction = "left";
  engine.step();
};

test("three wall hits end the run in every mode", () => {
  for (const mode of ["easy", "medium", "hard"]) {
    const engine = new Engine(mode);
    engine.setEnemies({ lives: E.startingLives(mode, false), hunters: 0 });
    engine.start(mode);

    bump(engine);
    assert.equal(engine.snapshot().lives, 2, `${mode}: first hit`);
    assert.equal(engine.phase, "playing");
    bump(engine);
    assert.equal(engine.snapshot().lives, 1, `${mode}: second hit`);
    assert.equal(engine.phase, "playing");
    bump(engine);
    assert.equal(engine.snapshot().lives, 0, `${mode}: third hit`);
    assert.equal(engine.phase, "over", `${mode}: third hit ends the run`);
    assert.equal(engine.snapshot().outOfLives, true);
  }
});

test("a bump during grace does not also cost a heart", () => {
  // Otherwise one mistake would cost two lives: the hit and the escape.
  const engine = new Engine("easy");
  engine.setEnemies({ lives: 3, hunters: 0 });
  engine.start("easy");
  bump(engine);
  assert.equal(engine.snapshot().lives, 2);
  assert.ok(engine.graceMs > 0, "the hit grants grace");
  bump(engine, true); // inside the grace window the hit just granted
  assert.equal(engine.snapshot().lives, 2, "grace absorbs the second bump");
  assert.equal(engine.phase, "playing");
});

test("with no life system the old fragment rule still applies", () => {
  // `lives: 0` means "no hearts", not "dead on arrival". Hits then cut the tail
  // instead, and the run ends when there is not enough snake left to cut.
  const engine = new Engine("easy");
  engine.setEnemies({ lives: 0, hunters: 0 });
  engine.start("easy");
  // Long enough that the fragment cost leaves the minimum length intact.
  bump(engine, false, 12);
  assert.equal(engine.snapshot().lives, 0, "no hearts to spend");
  assert.equal(engine.phase, "playing");
  assert.ok(engine.snake.length < 12, "the hit costs fragments instead");
});

test("a restart restores all three hearts", () => {
  const engine = new Engine("easy");
  engine.setEnemies({ lives: 3, hunters: 0 });
  engine.start("easy");
  bump(engine);
  bump(engine);
  assert.equal(engine.snapshot().lives, 1);
  engine.start("easy");
  assert.equal(engine.snapshot().lives, 3);
});
