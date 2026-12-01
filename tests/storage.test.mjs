import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundled = buildSync({
  entryPoints: ["src/game/storage.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
}).outputFiles[0].text;

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, "crypto", {
    value: webcrypto,
    configurable: true,
  });
}

const store = new Map();
globalThis.localStorage = {
  get length() {
    return store.size;
  },
  key(index) {
    return [...store.keys()][index] ?? null;
  },
  getItem(key) {
    return store.has(key) ? store.get(key) : null;
  },
  setItem(key, value) {
    store.set(String(key), String(value));
  },
  removeItem(key) {
    store.delete(String(key));
  },
};

const {
  DEFAULT_GAME_RULES: _ignored,
  cleanupLegacyRemoteData,
  newScoreEntry,
  normalizeScore,
  readPanelTab,
  readProgress,
  readScores,
  savePanelTab,
  saveProgress,
  readTheme,
  saveScores,
  saveTheme,
  selectLeaderboardRuns,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundled).toString("base64")}`
);

test("storage validates custom high-apple runs up to 10,000 apples and rejects forged scores", () => {
  store.clear();
  const marathonRules = {
    moneyEasy: 10,
    moneyMedium: 20,
    moneyHard: 30,
    goldenEvery: 5,
    goldenMultiplier: 3,
    growthPerApple: 0,
    startingLength: 7,
    maxLength: 7,
    minimumLength: 3,
  };
  const expectedScore = 1_200 * 30 + 240 * 30 * 2;
  const entry = newScoreEntry(expectedScore, "hard", 1_200, marathonRules);
  assert.ok(entry, "custom zero-growth marathon run over 600 apples must save");
  assert.equal(saveScores([entry]), true);
  assert.equal(readScores().length, 1);
  assert.equal(readScores()[0].apples, 1_200);

  // Forged score mismatch must be rejected
  assert.equal(
    normalizeScore({
      ...entry,
      score: expectedScore + 10,
    }),
    null,
  );
  // Apples beyond MAX_APPLES (10,000) must be rejected
  assert.equal(
    newScoreEntry(10_001 * 10, "easy", 10_001, {
      goldenEvery: 2,
      goldenMultiplier: 1,
      moneyEasy: 10,
    }),
    null,
  );
});

test("storage rejects oversized JSON, deduplicates IDs, caps at 20, and validates theme", () => {
  store.clear();
  store.set("bitarcade.snakebyte.v1.scores", "x".repeat(100_001));
  assert.deepEqual(readScores(), []);

  store.clear();
  const entries = [];
  for (let i = 1; i <= 25; i++) {
    const score = newScoreEntry(i * 10, "easy", i, {
      moneyEasy: 10,
      goldenEvery: 20,
      goldenMultiplier: 1,
    });
    assert.ok(score);
    entries.push(score);
  }
  // Duplicate first entry
  entries.push({ ...entries[0] });
  assert.equal(saveScores(entries), true);
  const loaded = readScores();
  assert.equal(loaded.length, 20);
  assert.equal(loaded[0].apples, 25);

  assert.equal(readTheme(), "dark");
  saveTheme("light");
  assert.equal(readTheme(), "light");
  store.set("bitarcade.snakebyte.v1.theme", '"neon-pink"');
  assert.equal(readTheme(), "dark");
});

test("cleanupLegacyRemoteData removes legacy keys while keeping v1 records", () => {
  store.clear();
  store.set("bitarcade.snakebyte.v1.mode", '"medium"');
  store.set("bitarcade.snakebyte.v1.liveEntries", "legacy");
  store.set("bitarcade.snakebyte.v1.liveProfile", "secret");
  store.set("bitarcade.snakebyte.v1.best", "999");
  cleanupLegacyRemoteData();
  assert.equal(store.get("bitarcade.snakebyte.v1.mode"), '"medium"');
  assert.equal(store.has("bitarcade.snakebyte.v1.liveEntries"), false);
  assert.equal(store.has("bitarcade.snakebyte.v1.liveProfile"), false);
  assert.equal(store.has("bitarcade.snakebyte.v1.best"), false);
});

test("selectLeaderboardRuns preserves top Classic personal bests alongside high-multiplier custom runs", () => {
  store.clear();
  const classicScores = [
    [1, 10],
    [2, 20],
    [3, 30],
    [4, 40],
    [5, 70],
    [6, 80],
  ];
  const classicRuns = classicScores
    .map(([apples, score]) => newScoreEntry(score, "easy", apples))
    .filter(Boolean);
  assert.equal(classicRuns.length, 6);
  const customRules = {
    moneyEasy: 100,
    moneyMedium: 200,
    moneyHard: 300,
    goldenEvery: 2,
    goldenMultiplier: 10,
  };
  const customRuns = Array.from({ length: 22 }, (_, i) => {
    const apples = i + 2;
    const golden = Math.floor(apples / 2);
    const regular = apples - golden;
    return newScoreEntry(
      300 * (regular + golden * 10),
      "hard",
      apples,
      customRules,
    );
  }).filter(Boolean);

  const selected = selectLeaderboardRuns([...classicRuns, ...customRuns]);
  assert.equal(selected.length, 20);
  const classicKept = selected.filter(
    (entry) => entry.rules?.moneyHard === 30 && entry.rules?.goldenEvery === 5,
  );
  assert.equal(
    classicKept.length,
    5,
    "5 Classic personal bests must remain on the board even when custom scores are higher",
  );
  assert.equal(classicKept[0].score, 80);
});

test("progress persists through storage and rejects forged shapes", () => {
  store.clear();
  const base = readProgress();
  assert.equal(base.xp, 0);
  assert.deepEqual(base.ownedSkins, ["lime"]);
  assert.equal(base.nightmareUnlocked, false);

  const next = {
    ...base,
    xp: 5200,
    coins: 320,
    ownedSkins: ["lime", "gold"],
    ownedBackgrounds: ["forest", "midnight"],
    equippedSkin: "gold",
    equippedBackground: "midnight",
    nightmareUnlocked: true,
    nightmareEnabled: true,
  };
  assert.equal(saveProgress(next), true);
  const loaded = readProgress();
  assert.equal(loaded.xp, 5200);
  assert.equal(loaded.coins, 320);
  assert.equal(loaded.equippedSkin, "gold");
  assert.equal(loaded.equippedBackground, "midnight");
  assert.equal(loaded.nightmareUnlocked, true);
  assert.ok(
    store.get("bitarcade.snakebyte.v1.progress").includes('"xp":5200'),
    "progress is stored under the versioned key",
  );

  // Corrupt payloads fall back to a fresh career rather than throwing.
  store.set("bitarcade.snakebyte.v1.progress", "{not JSON");
  assert.equal(readProgress().xp, 0);
  store.set(
    "bitarcade.snakebyte.v1.progress",
    JSON.stringify({ xp: -999, coins: "lots", equippedSkin: "hacker" }),
  );
  const forged = readProgress();
  assert.equal(forged.xp, 0);
  assert.equal(forged.coins, 0);
  assert.equal(forged.equippedSkin, "lime");
  store.delete("bitarcade.snakebyte.v1.progress");

  // A saved payload is re-normalized on the way back out.
  assert.equal(
    saveProgress({ ...next, coins: -5, equippedSkin: "nope" }),
    true,
  );
  assert.equal(readProgress().coins, 0);
  assert.equal(readProgress().equippedSkin, "lime");
});

test("the active menu tab persists and invalid tabs fall back to Levels", () => {
  store.clear();
  assert.equal(readPanelTab(), "levels");
  for (const tab of ["shop", "closet", "settings", "levels"]) {
    savePanelTab(tab);
    assert.equal(readPanelTab(), tab);
  }
  store.set("bitarcade.snakebyte.v1.panelTab", '"bogus"');
  assert.equal(readPanelTab(), "levels");
  store.set("bitarcade.snakebyte.v1.panelTab", "42");
  assert.equal(readPanelTab(), "levels");
  store.delete("bitarcade.snakebyte.v1.panelTab");
});
