import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * Levels are the economy's paymaster, so the rules that decide payout and
 * unlock order are tested directly in Node. `challenges.ts` imports nothing
 * that touches a browser.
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

const C = await load(bundling("src/game/challenges.ts"));
const A = await load(bundling("src/game/accessories.ts"));
const P = await load(bundling("src/game/progress.ts"));
const L = await load(bundling("src/game/leaderboard.ts"));
const { netWorth } = await load(bundling("src/game/syncPayload.ts"));

test("the path is sequential and cannot be skipped", () => {
  assert.equal(C.unlockedLevelId([]), 1);
  assert.equal(C.unlockedLevelId([1]), 2);
  assert.equal(C.unlockedLevelId([1, 2, 3]), 4);
  // A gap must not open the level after it.
  assert.equal(C.unlockedLevelId([1, 3]), 2, "clearing 3 without 2 opens only 2");
  assert.equal(C.isLevelUnlocked(5, [1, 2, 3, 4]), true);
  assert.equal(C.isLevelUnlocked(6, [1, 2, 3, 4]), false);
});

test("a level pays once at full rate, then only the replay rate", () => {
  const level = C.levelChallenge(1);
  const first = P.applyLevelResult(P.defaultProgress(), level, true);
  assert.equal(first.outcome.firstClear, true);
  assert.equal(first.next.coins, level.coins);
  assert.deepEqual(first.next.clearedLevels, [1]);

  const again = P.applyLevelResult(first.next, level, true);
  assert.equal(again.outcome.firstClear, false);
  assert.equal(again.outcome.coins, level.replayCoins);
  assert.equal(
    again.next.coins,
    level.coins + level.replayCoins,
    "a replay pays less than a first clear",
  );
});

test("losing pays nothing and records nothing", () => {
  const level = C.levelChallenge(2);
  const result = P.applyLevelResult(P.defaultProgress(), level, false);
  assert.equal(result.outcome.coins, 0);
  assert.deepEqual(result.next.clearedLevels, []);
  assert.equal(result.next.coins, 0);
});

test("a cleared level is never duplicated, so payouts cannot be farmed", () => {
  const level = C.levelChallenge(3);
  let progress = P.defaultProgress();
  for (let i = 0; i < 5; i++) {
    progress = P.applyLevelResult(progress, level, true).next;
  }
  assert.deepEqual(progress.clearedLevels, [3]);
});

test("dying during an apple target is a loss even with the clock running", () => {
  const level = C.levelChallenge(1); // 5 apples in 45s
  const target = C.evaluateChallenge(
    level,
    { apples: 5, survivedMs: 1000, alive: false },
    1000,
  );
  assert.equal(target.won, false);
  // The meter still reflects the apples collected, so the loss reads clearly.
  assert.equal(target.fraction, 1);
});

test("survival is won only at the full duration and still alive", () => {
  const level = C.levelChallenge(2); // survive 25s
  const short = C.evaluateChallenge(
    level,
    { apples: 0, survivedMs: 24_000, alive: true },
    24_000,
  );
  assert.equal(short.won, false, "one second short is not a clear");
  const exact = C.evaluateChallenge(
    level,
    { apples: 0, survivedMs: 25_000, alive: true },
    25_000,
  );
  assert.equal(exact.won, true);
  const diedAt99 = C.evaluateChallenge(
    level,
    { apples: 0, survivedMs: 25_000, alive: false },
    25_000,
  );
  assert.equal(diedAt99.won, false, "dying on the buzzer is still a loss");
});

test("the clock clamps at zero rather than going negative", () => {
  const level = C.levelChallenge(1);
  const overrun = C.evaluateChallenge(
    level,
    { apples: 0, survivedMs: 0, alive: true },
    level.seconds * 1000 + 30_000,
  );
  assert.equal(overrun.secondsLeft, 0);
  assert.equal(C.clockExpired(level, level.seconds * 1000), true);
  assert.equal(C.clockExpired(level, level.seconds * 1000 - 1), false);
});

test("every level has a sane shape", () => {
  const ids = new Set();
  for (const level of C.LEVELS) {
    assert.ok(!ids.has(level.id), `duplicate id ${level.id}`);
    ids.add(level.id);
    assert.ok(level.target > 0, `level ${level.id} has no target`);
    assert.ok(level.seconds > 0, `level ${level.id} has no clock`);
    assert.ok(level.coins > level.replayCoins, `level ${level.id} replay must pay less`);
    assert.ok(level.replayCoins >= 0);
    if (level.kind === "survive") {
      // A survival objective must fit inside its own clock, or it is unwinnable.
      assert.ok(
        level.target <= level.seconds,
        `level ${level.id} survival target exceeds its clock`,
      );
    }
  }
  assert.equal(C.LEVELS.length, 30);
  // The path must be in order so unlock-by-index is sound.
  assert.deepEqual([...ids].sort((a, b) => a - b), C.LEVELS.map((l) => l.id));
});

test("the 10-million-level path is generated without storing millions of rows", () => {
  assert.equal(C.MAX_LEVEL_ID, 10_000_000);
  assert.equal(C.levelChallenge(0), null);
  assert.equal(C.levelChallenge(10_000_001), null);
  const firstGenerated = C.levelChallenge(31);
  const last = C.levelChallenge(10_000_000);
  assert.equal(firstGenerated.id, 31);
  assert.equal(last.id, 10_000_000);
  assert.ok(last.target > 0 && last.target <= 500);
  assert.ok(last.seconds > 0 && last.seconds <= 600);
  assert.ok(last.coins <= 100_000);
  assert.equal(C.levelChallenge(31).id, C.levelChallenge(31).id);
});

test("the compact frontier unlocks 10 million levels with no per-level save list", () => {
  const open = C.unlockedLevelId([], 9_999_999);
  assert.equal(open, 10_000_000);
  assert.equal(C.isLevelUnlocked(10_000_000, [], 9_999_999), true);
  assert.equal(C.isLevelUnlocked(10_000_001, [], 9_999_999), false);
  assert.equal(C.pathProgress([], 10_000_000), 10_000_000);
});

/* -------------------------------------------------------------- accessories */

test("charms change exactly one thing each", () => {
  assert.equal(A.graceMsFor(800, "longerGrace"), 2400);
  assert.equal(A.graceMsFor(800, "none"), 800);
  assert.equal(A.speedRampFor(20, "slowerRamp"), 10);
  assert.equal(A.speedRampFor(20, "none"), 20);
  assert.equal(A.appleRadiusFor("widerApples"), 1);
  assert.equal(A.appleRadiusFor("none"), 0);
  assert.equal(A.appleCreditsFor(7, "applesCount"), 14);
  assert.equal(A.appleCreditsFor(7, "none"), 7);
  assert.equal(A.revivesFor("oneRevive"), 1);
  assert.equal(A.revivesFor("none"), 0);
  // The clock bonus is capped so a short level cannot become an endurance test.
  assert.equal(A.extraClockMs(60_000, "extraClock"), 12_000);
  assert.equal(A.extraClockMs(600_000, "extraClock"), A.LONG_FUSE_CAP_MS);
  assert.equal(A.extraClockMs(60_000, "none"), 0);
});

test("one charm slot: equipping a second replaces the first", () => {
  const owned = { ...P.defaultProgress(), coins: 5000 };
  const bought = P.purchase(owned, "charm", "steadyHand");
  assert.equal(bought.ok, true);
  const worn = P.equipCharm(bought.next, "steadyHand");
  assert.equal(worn.equippedCharm, "steadyHand");
  // `none` is always owned, so clearing the slot works.
  assert.equal(P.equipCharm(worn, "none").equippedCharm, "none");
});

test("an unowned charm or accessory cannot be equipped", () => {
  const progress = P.defaultProgress();
  assert.equal(P.equipCharm(progress, "extraLife").equippedCharm, "none");
  assert.equal(P.equipAccessory(progress, "crown").equippedAccessory, "none");
});

test("accessories cannot be worn for free", () => {
  const progress = { ...P.defaultProgress(), coins: 0 };
  const attempt = P.purchase(progress, "accessory", "crown");
  assert.equal(attempt.ok, false);
  assert.equal(attempt.reason, "coins");
});

test("buying an accessory is value-neutral, so a sync cannot undo it", () => {
  const rich = { ...P.defaultProgress(), coins: 5000 };
  const bought = P.purchase(rich, "accessory", "crown");
  assert.equal(bought.ok, true);
  assert.equal(bought.next.coins, 5000 - 620);
  // The same rule the PR #25 fix established: a purchase converts coins into
  // inventory at list price, so net worth is unchanged and the merge does not
  // prefer the stale cloud save.
  assert.equal(netWorth(bought.next), netWorth(rich));
});

test("a hand-edited save cannot grant unknown level ids", () => {
  const normalized = P.normalizeProgress({
    ...P.defaultProgress(),
    clearedLevels: [1, 999, -4, "2", 2.5, 3],
  });
  assert.deepEqual(normalized.clearedLevels, [1, 3]);
});

/* -------------------------------------------------------------- leaderboard */

test("display names are cleaned and bounded", () => {
  assert.equal(L.normalizeBoardName("  Adam  "), "Adam");
  assert.equal(L.normalizeBoardName("a\u0000b\nc"), "abc");
  assert.equal(L.normalizeBoardName("x".repeat(40)).length, 16);
  assert.equal(L.normalizeBoardName(""), "player");
  assert.equal(L.normalizeBoardName(null), "player");
});

test("a player with no nickname still gets a stable board name", () => {
  const userId = "c74f3d09-dc9b-412b-b893-24fbe420e111";
  assert.equal(L.fallbackBoardName(userId), L.fallbackBoardName(userId));
  assert.match(L.fallbackBoardName(userId), /^player-[a-z0-9]{4}$/);
});

test("a published entry takes the best of local and recorded scores", () => {
  const progress = {
    ...P.defaultProgress(),
    xp: 5000,
    clearedLevels: [1, 2, 3],
    stats: { ...P.defaultProgress().stats, bestScore: 120 },
  };
  const payload = {
    progress,
    scores: [{ id: "a", score: 900, apples: 40, mode: "easy", at: 1 }],
    v: 1,
  };
  const entry = L.buildEntry(progress, payload, "  Adam ");
  assert.equal(entry.bestScore, 900, "the higher of the two wins");
  assert.equal(entry.levelsCleared, 3);
  assert.equal(entry.name, "Adam");
  assert.equal(entry.bestLevel, P.levelState(5000).level);
});
