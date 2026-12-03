import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * Uploaded pictures cross a trust boundary twice: once from a file the player
 * picked, and once back out of storage, where anything could have edited it.
 * Both directions are pure enough to test in Node.
 *
 * The module imports no DOM at load time — `document` is only touched inside
 * `prepareCustomBackground`, which these tests never call — so bundling it here
 * also proves the validation rules are not entangled with the encoder.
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

const bg = await load(bundling("src/game/customBackground.ts"));
const { MAX_STORED_CHARS } = await load(bundling("src/game/storage.ts"));
const progressModule = await load(bundling("src/game/progress.ts"));

/** A data URL shaped exactly like the encoder's output. */
const jpegUrl = (bytes = 64) =>
  `data:image/jpeg;base64,${Buffer.alloc(bytes, 7).toString("base64")}`;

const picture = (over = {}) => ({
  dataUrl: jpegUrl(),
  fit: "cover",
  width: 1280,
  height: 720,
  ...over,
});

test("an encoder-shaped picture is accepted and survives normalisation", () => {
  const value = bg.normalizeCustomBackground(picture());
  assert.ok(value);
  assert.equal(value.fit, "cover");
  assert.equal(value.width, 1280);
});

test("a remote URL cannot be smuggled in as a picture", () => {
  // The canvas would happily fetch this; `img-src` allows `data:` only, but the
  // value must be rejected before it ever reaches the DOM.
  for (const dataUrl of [
    "https://evil.example/track.png",
    "//evil.example/x.png",
    "javascript:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
    "data:text/html;base64,PHNjcmlwdD4=",
  ]) {
    assert.equal(
      bg.normalizeCustomBackground(picture({ dataUrl })),
      null,
      `rejected: ${dataUrl.slice(0, 32)}`,
    );
  }
});

test("an oversized picture is refused rather than silently truncated", () => {
  const huge = picture({ dataUrl: jpegUrl(bg.CUSTOM_BACKGROUND_MAX_CHARS) });
  assert.equal(bg.isValidCustomBackground(huge), false);
  assert.equal(bg.normalizeCustomBackground(huge), null);
});

test("an unknown fit mode falls back to nothing, not to a default", () => {
  assert.equal(bg.normalizeCustomBackground(picture({ fit: "stretch" })), null);
  assert.equal(bg.normalizeCustomBackground(picture({ fit: undefined })), null);
});

test("non-image files are rejected before any decoding happens", () => {
  assert.equal(bg.isAcceptedImageType("image/png"), true);
  assert.equal(bg.isAcceptedImageType("IMAGE/JPEG"), true);
  assert.equal(bg.isAcceptedImageType("image/svg+xml"), false);
  assert.equal(bg.isAcceptedImageType("text/html"), false);
  assert.equal(bg.isAcceptedImageType("application/pdf"), false);
});

test("downscaling preserves aspect ratio and never upscales", () => {
  assert.deepEqual(bg.fitDimensions(2560, 1440), { width: 1280, height: 720 });
  assert.deepEqual(bg.fitDimensions(1440, 2560), { width: 720, height: 1280 });
  // Smaller than the cap: untouched, because upscaling only blurs.
  assert.deepEqual(bg.fitDimensions(300, 200), { width: 300, height: 200 });
  // Degenerate input must not produce a zero-sized canvas.
  assert.deepEqual(bg.fitDimensions(0, 0), { width: 1, height: 1 });
});

test("cover crops the overflow and centres it", () => {
  // A wide picture on a square board: full height, overshoot on both sides.
  const box = bg.coverRect(400, 400, 1600, 800);
  assert.equal(box.height, 400);
  assert.equal(box.width, 800);
  assert.equal(box.x, -200);
  assert.equal(box.y, 0);

  // A tall picture on a square board: the mirror image.
  const tall = bg.coverRect(400, 400, 800, 1600);
  assert.equal(tall.width, 400);
  assert.equal(tall.height, 800);
  assert.equal(tall.y, -200);
});

/**
 * The bug this guards against: a picture big enough to fit its own budget but
 * not to fit beside a full save record. `saveProgress` would then refuse the
 * write, and the player would lose inventory on the next reload with no error
 * that mentioned pictures at all.
 */
test("a picture can never push a save past the storage ceiling", () => {
  const full = {
    ...progressModule.defaultProgress(),
    coins: 999_999,
    xp: 9_999_999,
    ownedSkins: progressModule.SKINS.map((skin) => skin.id),
    ownedBackgrounds: progressModule.BACKGROUNDS.map((item) => item.id),
    ownedAuras: progressModule.AURAS.map((item) => item.id),
    ownedPowerUps: progressModule.POWER_UPS.map((item) => item.id),
    unlockedAchievements: Array.from({ length: 60 }, (_, i) => `achievement-${i}`),
    claimedRewards: Array.from({ length: 40 }, (_, i) => `reward-${i}`),
  };
  const saveChars = JSON.stringify(full).length;
  assert.ok(
    saveChars + bg.CUSTOM_BACKGROUND_MAX_CHARS < MAX_STORED_CHARS,
    `full save ${saveChars} + picture budget ${bg.CUSTOM_BACKGROUND_MAX_CHARS} must stay under ${MAX_STORED_CHARS}`,
  );
});
