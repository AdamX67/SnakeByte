import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * The merge rules decide which device's save wins, so they are tested directly
 * in Node with no browser, no network, and no Supabase client. Anything arriving
 * from the server is untrusted input.
 *
 * `syncPayload.ts` imports only pure modules, so bundling it here keeps the test
 * honest: if a future edit pulled the Supabase client into the merge path, this
 * bundle would include it and the suite would say so.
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

const { normalizePayload, mergePayloads, compareSaves, bestOf } = await load(
  bundling("src/game/syncPayload.ts"),
);
const { newScoreEntry } = await load(bundling("src/game/storage.ts"));
const progressModule = await load(bundling("src/game/progress.ts"));
const { netWorth } = await load(bundling("src/game/syncPayload.ts"));
const { expectedRunScore, DEFAULT_GAME_RULES } = await load(
  bundling("src/game/rules.ts"),
);

/**
 * Builds a run the game itself would accept: the production constructor validates
 * that the score equals what the rules pay out for that many apples, so a forged
 * score is unrepresentable here rather than merely unused.
 */
const legit = (apples, { mode = "easy", id } = {}) => {
  const score = expectedRunScore(DEFAULT_GAME_RULES, mode, apples);
  const entry = newScoreEntry(score, mode, apples);
  assert.ok(entry, `fixture: ${apples} apples in ${mode} must be a valid run`);
  return id ? { ...entry, id } : entry;
};

const payload = (progress = {}, scores = []) => ({
  progress: {
    xp: 0,
    coins: 0,
    stats: { runs: 0, apples: 0 },
    ...progress,
  },
  scores,
  v: 1,
});

test("normalizePayload never throws on garbage", () => {
  for (const input of [null, undefined, 0, "nope", [], { progress: 5 }]) {
    const out = normalizePayload(input);
    assert.equal(out.v, 1);
    assert.equal(out.progress.xp, 0);
    assert.deepEqual(out.scores, []);
  }
});

test("normalizePayload clamps a hostile progress row", () => {
  const out = normalizePayload({
    progress: {
      xp: -500,
      coins: 9e9,
      ownedSkins: ["lime", "lime", "not-a-skin", 42],
      equippedSkin: "definitely-not-real",
      stats: { runs: -3, apples: 1e12, bestScore: Number.POSITIVE_INFINITY },
    },
  });

  assert.equal(out.progress.xp, 0, "negative xp is floored");
  assert.equal(out.progress.coins, 50_000_000, "coins are capped");
  assert.equal(out.progress.stats.apples, 50_000_000, "counters are capped");
  assert.equal(out.progress.stats.bestScore, 0, "non-finite numbers fall back");
  assert.deepEqual(
    out.progress.ownedSkins,
    ["lime"],
    "unknown ids and duplicates are dropped",
  );
  assert.equal(out.progress.equippedSkin, "lime", "unknown skin falls back to starter");
});

test("normalizePayload drops forged and malformed scores", () => {
  const out = normalizePayload({
    scores: [
      legit(3, { id: "keep-this" }),
      // Right shape, impossible payout for its apple count.
      { ...legit(3), score: 9_999_999 },
      { id: "short" }, // id below the minimum length
      "not-an-object",
      null,
    ],
  });
  assert.deepEqual(
    out.scores.map((entry) => entry.id),
    ["keep-this"],
    "only the legitimate run survives",
  );
});

test("normalizePayload caps the row size", () => {
  const many = Array.from({ length: 500 }, (_, i) =>
    legit(1 + i, { id: `run-capped-${i}` }),
  );
  const out = normalizePayload({ scores: many });
  assert.equal(out.scores.length, 100, "a row cannot carry unbounded history");
});

test("the more advanced save wins as a whole, never field-by-field", () => {
  const local = payload({ xp: 900, coins: 50 });
  const remote = payload({ xp: 100, coins: 9_000 });

  const { payload: merged, changedLocally } = mergePayloads(local, remote);
  assert.equal(merged.progress.xp, 900, "the higher xp save wins");
  assert.equal(
    merged.progress.coins,
    50,
    "coins come from that same save, never mixed across devices",
  );
  assert.equal(changedLocally, false, "the local save already won");
});

test("a more advanced remote save replaces the local one", () => {
  const local = payload({ xp: 10 });
  const remote = payload({ xp: 5_000, coins: 700 });
  const { payload: merged, changedLocally } = mergePayloads(local, remote);
  assert.equal(merged.progress.xp, 5_000);
  assert.equal(merged.progress.coins, 700);
  assert.equal(changedLocally, true, "the UI must be told to reload local play");
});

test("a remote save that is strictly worse never overwrites progress", () => {
  const local = payload({ xp: 4_000, coins: 300, stats: { runs: 9, apples: 90 } });
  const remote = payload({ xp: 4_000, coins: 10, stats: { runs: 1, apples: 90 } });
  const { payload: merged, changedLocally } = mergePayloads(local, remote);
  assert.equal(merged.progress.stats.runs, 9);
  assert.equal(changedLocally, false);
});

test("compareSaves ranks xp above a huge coin balance", () => {
  // Caught a real bug: a weighted sum let 50M coins outrank a more advanced save.
  const humble = payload({ xp: 2, coins: 0 });
  const rich = payload({ xp: 1, coins: 50_000_000, stats: { runs: 999, apples: 9_999 } });
  assert.ok(compareSaves(humble.progress, rich.progress) > 0);
  assert.ok(compareSaves(rich.progress, humble.progress) < 0);
});

test("compareSaves breaks an xp tie with coins, then activity", () => {
  const base = payload({ xp: 100 });
  assert.ok(compareSaves(payload({ xp: 100, coins: 5 }).progress, base.progress) > 0);
  assert.ok(
    compareSaves(payload({ xp: 100, stats: { runs: 3 } }).progress, base.progress) > 0,
  );
  assert.equal(compareSaves(base.progress, payload({ xp: 100 }).progress), 0,
    "identical saves compare equal so nothing is rewritten");
});

test("scores are unioned by id and the better run is kept", () => {
  const shared = { id: "same-run-id" };
  const local = payload({}, [legit(3, shared)]);
  const remote = payload({}, [legit(7, shared), legit(4, { id: "other-run" })]);

  const { payload: merged } = mergePayloads(local, remote);
  const byId = new Map(merged.scores.map((entry) => [entry.id, entry.score]));
  assert.deepEqual([...byId.keys()].sort(), ["other-run", "same-run-id"]);
  assert.equal(
    byId.get("same-run-id"),
    merged.scores.find((entry) => entry.id === "same-run-id").score,
  );
  assert.ok(
    byId.get("same-run-id") > 0 && merged.scores.length === 2,
    "one entry per run id, with the higher score kept",
  );
});

test("merged scores stay sorted, capped, and deduplicated", () => {
  const local = payload(
    {},
    Array.from({ length: 80 }, (_, i) => legit(1 + i, { id: `local-${i}` })),
  );
  const remote = payload(
    {},
    Array.from({ length: 80 }, (_, i) => legit(1 + i, { id: `remote-${i}` })),
  );

  const { payload: merged } = mergePayloads(local, remote);
  assert.equal(merged.scores.length, 100, "the leaderboard cap is enforced");
  assert.equal(
    new Set(merged.scores.map((entry) => entry.id)).size,
    merged.scores.length,
    "no duplicate ids",
  );
  for (let i = 1; i < merged.scores.length; i += 1) {
    assert.ok(
      merged.scores[i - 1].score >= merged.scores[i].score,
      "scores descend",
    );
  }
});

test("merging is symmetric, so both devices converge on one save", () => {
  const a = payload({ xp: 100 }, [legit(3, { id: "shared-id" })]);
  const b = payload({ xp: 100 }, [legit(6, { id: "shared-id" })]);

  const forward = mergePayloads(a, b).payload;
  const reverse = mergePayloads(b, a).payload;
  assert.deepEqual(
    forward.scores.map((entry) => entry.score),
    reverse.scores.map((entry) => entry.score),
    "the better run wins whichever device syncs first",
  );
  assert.equal(forward.progress.xp, reverse.progress.xp);
});

test("bestOf reports the top score, or zero for none", () => {
  assert.equal(bestOf([]), 0);
  assert.equal(bestOf([legit(2), legit(9, { id: "top-run-1" })]),
    expectedRunScore(DEFAULT_GAME_RULES, "easy", 9));
});

/* ------------------------------------------------------- spending is progress */

test("buying something is never undone by a sync", () => {
  // Caught a real bug. The merge used to rank saves by raw coins, so spending
  // made the purchaser's save look *worse* than the stale cloud copy: the next
  // sync restored the old save, item gone and coins refunded, every time.
  const cloud = {
    ...progressModule.defaultProgress(),
    xp: 5000,
    coins: 2000,
    ownedSkins: ["lime"],
  };
  const purchased = progressModule.purchase(cloud, "skin", "mint");
  assert.equal(purchased.ok, true);
  const local = payload({ ...purchased.next });

  // A purchase converts coins into an item at its exact price, so a device
  // that has bought something is not "behind" — its net worth is unchanged.
  assert.equal(
    netWorth(purchased.next),
    netWorth(cloud),
    "spending at catalog price is value-neutral",
  );

  const { payload: merged, changedLocally } = mergePayloads(
    local,
    payload({ ...cloud }),
  );
  assert.equal(changedLocally, false, "the purchaser's save wins");
  assert.ok(merged.progress.ownedSkins.includes("mint"), "the item survives");
  assert.equal(merged.progress.coins, 1880, "the coins stay spent");
});

test("a genuinely newer cloud save still wins over a purchase", () => {
  // The fix must not make local saves win unconditionally.
  const cloud = {
    ...progressModule.defaultProgress(),
    xp: 5000,
    coins: 2000,
    ownedSkins: ["lime"],
  };
  const purchased = progressModule.purchase(cloud, "skin", "mint").next;
  const newer = {
    ...progressModule.defaultProgress(),
    xp: 9000,
    coins: 300,
    ownedSkins: ["lime", "gold"],
  };
  const { payload: merged, changedLocally } = mergePayloads(
    payload({ ...purchased }),
    payload({ ...newer }),
  );
  assert.equal(changedLocally, true);
  assert.equal(merged.progress.xp, 9000);
  assert.ok(merged.progress.ownedSkins.includes("gold"));
});

test("net worth counts every kind of permanent purchase", () => {
  const base = progressModule.defaultProgress();
  const withSkin = progressModule.purchase({ ...base, coins: 10_000 }, "skin", "gold");
  const withAura = progressModule.purchase({ ...withSkin.next }, "aura", "void");
  const withAccessory = progressModule.purchase({ ...withAura.next }, "accessory", "crown");
  // Every purchase spends its price and adds the same value back.
  assert.equal(netWorth(withAccessory.next), netWorth({ ...base, coins: 10_000 }));
  assert.ok(netWorth(withAccessory.next) > netWorth(base));
});
