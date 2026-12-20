import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundle = buildSync({
  entryPoints: ["src/game/progress.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const {
  ACHIEVEMENTS,
  AURAS,
  BACKGROUNDS,
  LEVEL_CAP,
  MAX_LEVEL,
  MAX_EQUIPPED_POWER_UPS,
  NIGHTMARE_UNLOCK_TAPS,
  SKINS,
  WORLD_TWO_LEVEL,
  applyLoadout,
  applyRun,
  defaultProgress,
  equipAura,
  equipBackground,
  equipSkin,
  levelState,
  levelUpBonus,
  normalizeAvatarDataUrl,
  normalizePlayerName,
  playerTitle,
  nightmareInterval,
  normalizeProgress,
  purchase,
  registerNightmareTap,
  resolveSkin,
  runCoins,
  runXp,
  setNightmareEnabled,
  settleAchievements,
  survivalCoins,
  togglePowerUp,
  xpForLevel,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

const baseRules = {
  startingLength: 7,
  minimumLength: 6,
  maxLength: 60,
  applesPerLength: 1,
  goldenEvery: 4,
  goldenMultiplier: 3,
  wallCost: 1,
  wallGraceMs: 1100,
  speedEasyMs: 148,
  speedMediumMs: 118,
  speedHardMs: 92,
  speedRampPercent: 4,
};

test("xp curves rise monotonically and cap at the level ceiling", () => {
  let previous = 0;
  for (let level = 1; level < 100; level++) {
    const need = xpForLevel(level);
    assert.ok(need > previous, `xpForLevel(${level}) should grow`);
    previous = need;
  }
  assert.equal(xpForLevel(1), 121);
  assert.equal(xpForLevel(MAX_LEVEL), Number.POSITIVE_INFINITY);
  assert.ok(xpForLevel(45) > xpForLevel(44));
  assert.equal(levelState(619_500).level, 1000);
  assert.equal(playerTitle(1000), "Snake God");
});

test("profile fields are bounded, cleaned, and keep avatars to safe data URLs", () => {
  assert.equal(normalizePlayerName("  Ada\n  Snake  "), "Ada Snake");
  assert.equal(normalizePlayerName("x".repeat(30)).length, 20);
  assert.equal(normalizeAvatarDataUrl("data:image/jpeg;base64,QUFB"), "data:image/jpeg;base64,QUFB");
  assert.equal(normalizeAvatarDataUrl("https://example.com/avatar.png"), "");
  assert.equal(normalizeAvatarDataUrl("data:image/svg+xml;base64,PHN2Zz4="), "");
  assert.equal(normalizeAvatarDataUrl(`data:image/png;base64,${"A".repeat(25_000)}`), "");
});

test("levelState folds XP into level, progress, and world, and gates World 2 at 100", () => {
  assert.deepEqual(
    { level: levelState(0).level, world: levelState(0).world, into: levelState(0).intoLevel },
    { level: 1, world: 1, into: 0 },
  );
  const firstNeed = xpForLevel(1);
  assert.equal(levelState(firstNeed).level, 2);
  assert.equal(levelState(firstNeed).intoLevel, 0);
  assert.equal(levelState(firstNeed - 1).level, 1);
  assert.ok(levelState(firstNeed / 2).progress > 0.4);

  // XP to exactly level 100 still counts as World 1.
  let xp = 0;
  for (let level = 1; level < 100; level++) xp += xpForLevel(level);
  const gate = levelState(xp);
  assert.equal(gate.level, 100);
  assert.equal(gate.world, 2);
  assert.equal(levelState(xp - 1).world, 1);
  assert.equal(WORLD_TWO_LEVEL, LEVEL_CAP);
  assert.equal(LEVEL_CAP, 100);
});

test("run rewards scale with apples, score, and difficulty", () => {
  assert.ok(runXp(120, 9, "hard") > runXp(120, 9, "easy"));
  assert.ok(runCoins(120, 9, "hard") >= runCoins(120, 9, "easy") * 2 - 1);
  assert.equal(runXp(0, 0, "easy"), 12);
  assert.equal(runCoins(0, 0, "easy"), 4);
  assert.ok(runXp(0, 300, "medium") > runXp(0, 30, "medium"));
});

test("applyRun banks xp and coins, tracks stats, and pays level bonuses", () => {
  const start = defaultProgress();
  const { next, reward } = applyRun(start, {
    score: 500,
    apples: 40,
    mode: "medium",
    goldenApples: 4,
    nightmare: true,
    won: false,
    rules: baseRules,
  });
  assert.ok(next.xp > 0);
  assert.ok(next.coins > 0);
  assert.equal(next.stats.runs, 1);
  assert.equal(next.stats.apples, 40);
  assert.equal(next.stats.bestScore, 500);
  assert.equal(next.stats.goldenApples, 4);
  assert.equal(next.stats.nightmareRuns, 1);
  assert.equal(next.stats.bestNightmareScore, 500);
  assert.equal(next.stats.wins, 0);
  assert.equal(reward.xp, runXp(500, 40, "medium"));
  assert.ok(reward.coins >= runCoins(500, 40, "medium"));

  // A huge single run crosses many levels and pays a bonus per level.
  const huge = applyRun(defaultProgress(), {
    score: 9000,
    apples: 900,
    mode: "hard",
    goldenApples: 90,
    nightmare: false,
    won: true,
    rules: baseRules,
  });
  assert.ok(huge.reward.levelAfter.level > 10);
  assert.equal(huge.reward.levelBonus, levelUpBonus(reward.levelBefore, huge.reward.levelAfter));
  assert.ok(huge.reward.levelBonus > 0);
  assert.equal(huge.next.stats.wins, 1);
  assert.equal(huge.next.stats.bestNightmareScore, 0);
});

test("purchase respects ownership and coin balance", () => {
  const rich = { ...defaultProgress(), coins: 5000 };
  assert.equal(purchase(rich, "skin", "nope").ok, false);
  assert.deepEqual(purchase(rich, "skin", "lime"), { ok: false, reason: "owned" });

  const bought = purchase(rich, "skin", "mint");
  assert.equal(bought.ok, true);
  assert.equal(bought.next.coins, 5000 - 120);
  assert.ok(bought.next.ownedSkins.includes("mint"));
  // Buying twice is rejected rather than double-charging.
  assert.deepEqual(purchase(bought.next, "skin", "mint"), {
    ok: false,
    reason: "owned",
  });

  const poor = { ...defaultProgress(), coins: 10 };
  assert.deepEqual(purchase(poor, "skin", "gold"), { ok: false, reason: "coins" });
  assert.deepEqual(purchase(poor, "background", "candy"), {
    ok: false,
    reason: "coins",
  });
  assert.deepEqual(purchase(poor, "powerUp", "goldenTouch"), {
    ok: false,
    reason: "coins",
  });
  // Starter items cost nothing but are already owned.
  assert.deepEqual(purchase(poor, "background", "forest"), {
    ok: false,
    reason: "owned",
  });
});

test("equip helpers only accept owned inventory", () => {
  const progress = defaultProgress();
  assert.equal(equipSkin(progress, "gold").equippedSkin, progress.equippedSkin);
  const owned = { ...progress, ownedSkins: [...progress.ownedSkins, "gold"] };
  assert.equal(equipSkin(owned, "gold").equippedSkin, "gold");

  assert.equal(
    equipBackground(progress, "candy").equippedBackground,
    "forest",
  );
  const bg = { ...progress, ownedBackgrounds: [...progress.ownedBackgrounds, "candy"] };
  assert.equal(equipBackground(bg, "candy").equippedBackground, "candy");
});

test("power-up slots cap at two and toggle cleanly", () => {
  const owned = {
    ...defaultProgress(),
    ownedPowerUps: ["extraGrace", "headStart", "goldenTouch"],
  };
  let state = togglePowerUp(owned, "extraGrace");
  state = togglePowerUp(state, "headStart");
  assert.deepEqual(state.equippedPowerUps, ["extraGrace", "headStart"]);
  state = togglePowerUp(state, "goldenTouch");
  assert.equal(state.equippedPowerUps.length, MAX_EQUIPPED_POWER_UPS);
  assert.ok(state.equippedPowerUps.includes("goldenTouch"));
  assert.equal(state.equippedPowerUps.includes("extraGrace"), false);
  state = togglePowerUp(state, "goldenTouch");
  assert.equal(state.equippedPowerUps.includes("goldenTouch"), false);

  const notOwned = defaultProgress();
  assert.deepEqual(togglePowerUp(notOwned, "extraGrace").equippedPowerUps, []);
});

test("applyLoadout only shifts grace, length, and golden cadence within bounds", () => {
  const boosted = applyLoadout(baseRules, ["extraGrace", "headStart", "goldenTouch"]);
  assert.equal(boosted.wallGraceMs, baseRules.wallGraceMs + 600);
  assert.equal(boosted.startingLength, baseRules.startingLength + 2);
  assert.equal(boosted.goldenEvery, baseRules.goldenEvery - 1);
  assert.equal(boosted.speedHardMs, baseRules.speedHardMs);
  assert.equal(boosted.wallCost, baseRules.wallCost);

  assert.deepEqual(applyLoadout({ ...baseRules, goldenEvery: 2 }, ["goldenTouch"]).goldenEvery, 2);
  assert.deepEqual(applyLoadout(baseRules, []), baseRules);
});

test("achievements unlock once, pay exactly once, and cover every id", () => {
  const idle = settleAchievements(defaultProgress());
  assert.deepEqual(idle.unlocked, []);
  assert.equal(idle.reward, 0);

  const eligible = {
    ...defaultProgress(),
    stats: {
      runs: 6,
      apples: 120,
      bestScore: 1500,
      goldenApples: 11,
      nightmareRuns: 1,
      bestNightmareScore: 600,
      wins: 1,
    },
  };
  const first = settleAchievements(eligible);
  const ids = first.unlocked.map((item) => item.id);
  for (const expected of [
    "firstBite",
    "appleTen",
    "appleHundred",
    "runFive",
    "scoreThousand",
    "goldenTen",
    "nightmareFirst",
    "nightmareAce",
    "victory",
  ])
    assert.ok(ids.includes(expected), `expected ${expected} to unlock`);
  assert.equal(first.next.coins, first.reward);
  assert.ok(first.reward > 0);

  // Re-settling the same state pays nothing.
  const again = settleAchievements(first.next);
  assert.deepEqual(again.unlocked, []);
  assert.equal(again.reward, 0);
  assert.equal(again.next.coins, first.next.coins);

  // Every id in the catalog is a unique, resolvable achievement.
  assert.equal(new Set(ACHIEVEMENTS.map((item) => item.id)).size, ACHIEVEMENTS.length);
});

test("normalizeProgress rejects junk, unknown ids, and duplicates", () => {
  const fallback = normalizeProgress(null);
  assert.deepEqual(fallback, defaultProgress());
  const malformed = normalizeProgress({
    xp: -50,
    coins: "lots",
    stats: { runs: 3.7, apples: -2, bestScore: 1e12 },
    ownedSkins: ["lime", "lime", "hacker", 7],
    ownedBackgrounds: ["forest", "bogus"],
    ownedPowerUps: ["extraGrace", "bogus"],
    equippedSkin: "hacker",
    equippedBackground: "bogus",
    equippedPowerUps: ["extraGrace", "extraGrace", "headStart", "goldenTouch"],
    nightmareUnlocked: "yes",
    nightmareEnabled: true,
  });
  assert.equal(malformed.xp, 0);
  assert.equal(malformed.coins, 0);
  assert.equal(malformed.stats.runs, 4);
  assert.equal(malformed.stats.apples, 0);
  assert.equal(malformed.stats.bestScore, 9_999_999);
  assert.ok(malformed.ownedSkins.includes("lime"));
  assert.equal(malformed.ownedSkins.includes("hacker"), false);
  assert.deepEqual(malformed.ownedBackgrounds, ["forest"]);
  assert.deepEqual(malformed.ownedPowerUps, ["extraGrace"]);
  assert.equal(malformed.equippedSkin, "lime");
  assert.equal(malformed.equippedBackground, "forest");
  // Only the genuinely owned perk survives the loadout reconciliation.
  assert.deepEqual(malformed.equippedPowerUps, ["extraGrace"]);
  assert.ok(malformed.equippedPowerUps.length <= MAX_EQUIPPED_POWER_UPS);
  assert.equal(malformed.nightmareUnlocked, false);
  assert.equal(malformed.nightmareEnabled, false);
});

test("normalizeProgress restores starter items and keeps valid equipment", () => {
  const restored = normalizeProgress({
    xp: 1000,
    coins: 250,
    ownedSkins: ["lime", "gold"],
    ownedBackgrounds: ["forest", "sunset"],
    ownedPowerUps: ["headStart"],
    equippedSkin: "gold",
    equippedBackground: "sunset",
    equippedPowerUps: ["headStart", "goldenTouch"],
    unlockedAchievements: ["firstBite", "firstBite", "ghost"],
    nightmareUnlocked: true,
    nightmareEnabled: true,
  });
  assert.equal(restored.equippedSkin, "gold");
  assert.equal(restored.equippedBackground, "sunset");
  // goldenTouch was never owned, so it is dropped from the loadout.
  assert.deepEqual(restored.equippedPowerUps, ["headStart"]);
  // Unknown achievement ids survive normalization (the catalog may grow), so
  // only the duplicate is collapsed.
  assert.deepEqual(restored.unlockedAchievements, ["firstBite", "ghost"]);
  assert.equal(restored.nightmareUnlocked, true);
  assert.equal(restored.nightmareEnabled, true);
  // Every background in the catalog is represented once.
  assert.equal(new Set(BACKGROUNDS.map((bg) => bg.id)).size, BACKGROUNDS.length);
});

test("the Nightmare secret needs five taps and stays off unless unlocked", () => {
  assert.equal(NIGHTMARE_UNLOCK_TAPS, 5);
  const progress = defaultProgress();
  for (const taps of [1, 2, 3, 4]) {
    const step = registerNightmareTap(progress, taps);
    assert.equal(step.progress.nightmareUnlocked, false);
    assert.equal(step.unlockedNow, false);
  }
  const unlocked = registerNightmareTap(progress, 5);
  assert.equal(unlocked.unlockedNow, true);
  assert.equal(unlocked.progress.nightmareUnlocked, true);
  assert.equal(unlocked.progress.nightmareEnabled, true);
  // Re-registering the same taps does not report a second unlock.
  assert.equal(registerNightmareTap(unlocked.progress, 5).unlockedNow, false);

  const locked = setNightmareEnabled(defaultProgress(), true);
  assert.equal(locked.nightmareEnabled, false);
  assert.equal(setNightmareEnabled(unlocked.progress, false).nightmareEnabled, false);
});

test("nightmare speeds the tick up without going below the floor", () => {
  assert.equal(nightmareInterval(148), 53);
  assert.equal(nightmareInterval(50), 22);
  assert.equal(nightmareInterval(10), 22);
});

test("auras are cosmetic: purchase, own, and equip without touching rules", () => {
  const rich = { ...defaultProgress(), coins: 1200 };
  assert.deepEqual(rich.ownedAuras, ["none"]);
  assert.equal(rich.equippedAura, "none");
  // "none" is free but already owned; every other aura costs real coins.
  assert.deepEqual(purchase(rich, "aura", "none"), { ok: false, reason: "owned" });
  assert.equal(purchase(rich, "aura", "nope").ok, false);

  const bought = purchase(rich, "aura", "aurora");
  assert.equal(bought.ok, true);
  assert.equal(bought.next.coins, 1200 - 240);
  assert.ok(bought.next.ownedAuras.includes("aurora"));
  assert.equal(bought.next.equippedAura, "none", "buying does not auto-equip");

  const poor = { ...defaultProgress(), coins: 100 };
  assert.deepEqual(purchase(poor, "aura", "void"), { ok: false, reason: "coins" });

  // Equipping requires ownership and is purely visual.
  const equipped = equipAura(bought.next, "aurora");
  assert.equal(equipped.equippedAura, "aurora");
  assert.deepEqual(
    applyLoadout(baseRules, equipped.equippedPowerUps),
    baseRules,
    "auras never change gameplay rules",
  );
  assert.equal(equipAura(rich, "void").equippedAura, "none");

  // Every aura has two glow colours and unique ids.
  assert.equal(new Set(AURAS.map((aura) => aura.id)).size, AURAS.length);
  for (const aura of AURAS) assert.equal(aura.colors.length, 2);
});

test("auras persist through normalization and unlock the glow achievement", () => {
  const cleaned = normalizeProgress({
    coins: 50,
    ownedAuras: ["none", "aurora", "aurora", "not-real", 7],
    equippedAura: "aurora",
  });
  assert.deepEqual(cleaned.ownedAuras, ["none", "aurora"]);
  assert.equal(cleaned.equippedAura, "aurora");

  // An aura that is not owned can never be equipped.
  const forged = normalizeProgress({ ownedAuras: ["none"], equippedAura: "void" });
  assert.equal(forged.equippedAura, "none");

  const glow = settleAchievements(
    normalizeProgress({ coins: 0, ownedAuras: ["none", "aurora", "ember"] }),
  );
  assert.ok(glow.unlocked.some((item) => item.id === "glowUp"));
});

test("survival pay grows with time on the clock and difficulty", () => {
  // 3 coins per 10 seconds, weighted by difficulty.
  assert.equal(survivalCoins(0, "easy"), 0);
  assert.equal(survivalCoins(9_999, "easy"), 0);
  assert.equal(survivalCoins(10_000, "easy"), 3);
  assert.equal(survivalCoins(60_000, "easy"), 18);
  assert.equal(survivalCoins(60_000, "medium"), 27);
  assert.equal(survivalCoins(60_000, "hard"), 36);
  // The cap stops an idle snake from farming the shop forever.
  assert.equal(survivalCoins(10 * 60_000, "hard"), survivalCoins(60 * 60_000, "hard"));
  assert.equal(survivalCoins(-5_000, "easy"), 0);
});

test("a run pays survival coins on top of its score and apple rewards", () => {
  const base = defaultProgress();
  const short = applyRun(base, {
    score: 100,
    apples: 5,
    mode: "easy",
    goldenApples: 0,
    nightmare: false,
    won: false,
    rules: baseRules,
    survivedMs: 0,
  });
  const long = applyRun(base, {
    score: 100,
    apples: 5,
    mode: "easy",
    goldenApples: 0,
    nightmare: false,
    won: false,
    rules: baseRules,
    survivedMs: 60_000,
  });
  assert.equal(short.reward.survival, 0);
  assert.equal(long.reward.survival, 18);
  assert.equal(long.reward.coins, short.reward.coins + 18);
  assert.equal(long.next.coins, short.next.coins + 18);

  // Lifetime survival counters feed the achievements.
  assert.equal(short.next.stats.survivedMs, 0);
  assert.equal(long.next.stats.survivedMs, 60_000);
  assert.equal(long.next.stats.bestSurvivalMs, 60_000);
  const secondLong = applyRun(long.next, {
    score: 0,
    apples: 0,
    mode: "easy",
    goldenApples: 0,
    nightmare: false,
    won: false,
    rules: baseRules,
    survivedMs: 30_000,
  });
  assert.equal(secondLong.next.stats.survivedMs, 90_000);
  assert.equal(secondLong.next.stats.bestSurvivalMs, 60_000);
});

test("survival achievements fire at one minute and ten minutes", () => {
  const minute = settleAchievements(
    normalizeProgress({ stats: { bestSurvivalMs: 60_000 } }),
  );
  assert.ok(minute.unlocked.some((item) => item.id === "survivor"));

  const tenMinutes = settleAchievements(
    normalizeProgress({ stats: { survivedMs: 600_000 } }),
  );
  assert.ok(tenMinutes.unlocked.some((item) => item.id === "endurance"));

  // Old saves without survival counters still load.
  const legacy = normalizeProgress({ stats: { runs: 3 } });
  assert.equal(legacy.stats.survivedMs, 0);
  assert.equal(legacy.stats.bestSurvivalMs, 0);
});

test("resolveSkin always returns a real skin", () => {
  assert.equal(resolveSkin("mint").id, "mint");
  assert.equal(resolveSkin("does-not-exist").id, SKINS[0].id);
  assert.equal(resolveSkin(undefined).starter, true);
});
