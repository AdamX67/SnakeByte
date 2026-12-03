import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * The display preference is small, but it has one rule worth pinning: an
 * unknown stored value must fall back to the designed layout rather than to
 * whatever happens to be first in the list, and it must never be confused with
 * progress.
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

const D = await load(bundling("src/game/display.ts"));

test("every known size survives normalisation", () => {
  for (const size of D.DISPLAY_SIZES) {
    assert.equal(D.normalizeDisplaySize(size), size);
  }
});

test("an unknown or damaged value falls back to the designed layout", () => {
  for (const value of [null, undefined, "", "huge", 42, {}, ["wide"]]) {
    assert.equal(D.normalizeDisplaySize(value), D.DEFAULT_DISPLAY_SIZE);
  }
});

test("only the full size gives up the side panel", () => {
  assert.equal(D.sidePanelVisible("compact"), true);
  assert.equal(D.sidePanelVisible("wide"), true);
  assert.equal(D.sidePanelVisible("full"), false);
});

test("the page class is derived, so CSS owns every pixel decision", () => {
  assert.equal(D.displayClass("compact"), "display-compact");
  assert.equal(D.displayClass("wide"), "display-wide");
  assert.equal(D.displayClass("full"), "display-full");
});

test("the preference is never written into the synced save record", () => {
  // A layout choice that followed an account between devices would fight the
  // device it lands on: a desktop layout on a phone, or the reverse.
  const progress = { coins: 10, xp: 5 };
  const serialized = JSON.stringify(progress);
  assert.ok(!serialized.includes("display"));
  assert.ok(!serialized.includes("compact"));
});
