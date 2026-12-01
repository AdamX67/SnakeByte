import assert from "node:assert/strict";
import { mkdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { buildSync } from "esbuild";

const cacheDir = join(process.cwd(), "node_modules", ".cache");
mkdirSync(cacheDir, { recursive: true });
const bundlePath = join(
  cacheDir,
  `snakebyte-i18n-test-${process.pid}-${Date.now()}.mjs`,
);

buildSync({
  entryPoints: ["src/game/i18n.ts"],
  bundle: true,
  outfile: bundlePath,
  format: "esm",
  platform: "node",
  external: ["react"],
});

let i18n;
try {
  i18n = await import(pathToFileURL(bundlePath).href);
} finally {
  try {
    unlinkSync(bundlePath);
  } catch {
    /* ignore cleanup errors */
  }
}

const {
  DEFAULT_LANGUAGE,
  LANGUAGE_CODES,
  LANGUAGES,
  TRANSLATIONS,
  normalizeLanguage,
} = i18n;

test("all 8 supported languages have complete, non-empty translations and localized mode soundtracks", () => {
  assert.equal(DEFAULT_LANGUAGE, "en");
  assert.equal(LANGUAGE_CODES.length, 8);
  assert.equal(LANGUAGES.length, 8);

  const sampleRules = {
    moneyEasy: 10,
    moneyMedium: 20,
    moneyHard: 30,
    goldenEvery: 5,
    goldenMultiplier: 3,
    speedEasyMs: 148,
    speedMediumMs: 106,
    speedHardMs: 76,
    speedRampPercent: 5,
    startingLength: 7,
    maxLength: 540,
    minimumLength: 3,
    growthPerApple: 1,
    wallCost: 1,
    wallGraceMs: 1100,
  };

  for (const code of LANGUAGE_CODES) {
    const copy = TRANSLATIONS[code];
    assert.ok(copy, `missing translation catalog for ${code}`);
    assert.ok(copy.start.startGame.length > 0);
    assert.ok(copy.howToPlay.length > 0);
    assert.ok(copy.modes.easy.label.length > 0);
    assert.ok(copy.modes.medium.label.length > 0);
    assert.ok(copy.modes.hard.label.length > 0);

    // Every mode must have a distinct localized soundtrack name
    const tracks = new Set([
      copy.modes.easy.track,
      copy.modes.medium.track,
      copy.modes.hard.track,
    ]);
    assert.equal(tracks.size, 3, `duplicate track titles in ${code}`);

    // Dynamic formatters must return non-empty strings
    assert.ok(copy.end.applesCount(1).length > 0);
    assert.ok(copy.end.applesCount(5).length > 0);
    assert.ok(copy.side.savedRunsCaption(3).length > 0);
    assert.ok(copy.dialogs.helpIntro(7, 1, 3).length > 0);
    assert.ok(copy.side.guideSummary(10, sampleRules, "1.10").length > 0);
    assert.ok(copy.leaderboard.minutesAgo(4).length > 0);

    // Round-7 menu chrome: four tabs plus the whole level/shop/closet/settings
    // copy set must exist and be non-empty in every locale.
    for (const tab of ["levels", "shop", "closet", "settings"]) {
      assert.ok(copy.menu.tabs[tab].length > 0, `missing ${tab} tab in ${code}`);
    }
    assert.ok(copy.menu.levelLabel(7).includes("7"));
    assert.ok(copy.menu.worldLabel(2).includes("2"));
    assert.ok(copy.menu.xpLabel(10, 20).includes("20"));
    assert.ok(copy.menu.coinsLabel(99).includes("99"));
    assert.ok(copy.menu.nextUnlock(100).includes("100"));
    assert.ok(copy.menu.levelBadge(14).includes("14"));
    assert.ok(copy.menu.buyAria("Mint", 120).includes("120"));
    assert.ok(copy.menu.purchased("Mint").includes("Mint"));
    assert.ok(copy.menu.equipAria("Mint").includes("Mint"));
    assert.ok(copy.menu.powerUpSlots(1, 2).includes("2"));
    assert.ok(copy.menu.achievementsProgress(3, 14).includes("14"));
    assert.ok(copy.menu.achievementUnlocked("First Bite").includes("First Bite"));
    assert.ok(copy.menu.achievementReward(40).includes("40"));
    assert.ok(copy.menu.nextLevel(250).includes("250"));
    assert.ok(copy.menu.coinEarn(12, 30).includes("30"));
    assert.ok(copy.menu.levelUp(9).includes("9"));
    assert.ok(copy.menu.buildStampAria.length > 0);
    assert.ok(copy.menu.buildStampTitle.length > 0);
    assert.ok(copy.menu.nightmareHint.length > 0);

    // Every achievement, skin style, and level milestone has copy.
    assert.equal(
      Object.keys(copy.menu.achievementNames).length,
      Object.keys(copy.menu.achievementNotes).length,
      `achievement copy mismatch in ${code}`,
    );
    assert.ok(Object.keys(copy.menu.achievementNames).length >= 14);
    for (const name of Object.values(copy.menu.achievementNames))
      assert.ok(name.length > 0);
    for (const style of ["cute", "pixel", "royal", "shadow"])
      assert.ok(copy.menu.skinNotes[style].length > 0);
    for (const skin of [
      "lime",
      "mint",
      "cyan",
      "violet",
      "magenta",
      "coral",
      "gold",
      "midnight",
    ])
      assert.ok(copy.menu.skinNames[skin].length > 0);
    assert.ok(Object.keys(copy.menu.levelNames).length >= 8);
    // Aura shop/closet copy.
    assert.ok(copy.menu.shopAuras.length > 0);
    assert.ok(copy.menu.closetAuraLegend.length > 0);
    for (const key of ["auraNone", "auraAurora", "auraEmber", "auraDream", "auraVoid"])
      assert.ok(copy.menu[key].length > 0, `missing ${key} in ${code}`);
    assert.ok(copy.menu.lockedAura.length > 0);
    assert.ok(copy.chat.sharedNotice.length > 0);
  }
});

test("normalizeLanguage resolves exact codes, regional variants, and falls back to English", () => {
  assert.equal(normalizeLanguage("en"), "en");
  assert.equal(normalizeLanguage("zh-TW"), "zh-TW");
  assert.equal(normalizeLanguage("zh-Hant"), "zh-TW");
  assert.equal(normalizeLanguage("zh-CN"), "zh-TW");
  assert.equal(normalizeLanguage("ja-JP"), "ja");
  assert.equal(normalizeLanguage("ko-KR"), "ko");
  assert.equal(normalizeLanguage("es-MX"), "es");
  assert.equal(normalizeLanguage("fr-CA"), "fr");
  assert.equal(normalizeLanguage("de-AT"), "de");
  assert.equal(normalizeLanguage("pt-BR"), "pt");
  assert.equal(normalizeLanguage("unknown"), "en");
  assert.equal(normalizeLanguage(null), "en");
  assert.equal(normalizeLanguage(42), "en");
});
