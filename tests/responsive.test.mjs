import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

/**
 * Layout invariants that do not need a browser.
 *
 * The Playwright suite proves the result on real viewports; these tests protect
 * the two mistakes that produced the original bug, both of which are visible in
 * the stylesheet alone:
 *
 * 1. a `aspect-ratio` larger than the field's 30:18, which stretches the grid;
 * 2. a full-bleed `.game-screen` that ignores how much height is left over, so
 *    short viewports push the cabinet past the fold.
 */
const css = readFileSync("src/styles/cabinet.css", "utf8");
const engine = readFileSync("src/game/engine.ts", "utf8");

const COLS = Number(/COLS = (\d+)/.exec(engine)[1]);
const ROWS = Number(/ROWS = (\d+)/.exec(engine)[1]);
const FIELD_RATIO = COLS / ROWS;

/** Every `aspect-ratio: <n>` that applies to the game screen. */
function screenRatios() {
  const out = [];
  const re = /\.game-screen\s*(?:,\s*\.[^{]*)?\{([^}]*)\}/g;
  let match;
  while ((match = re.exec(css))) {
    for (const [, value] of match[1].matchAll(/aspect-ratio:\s*([^;]+);/g)) {
      out.push(value.trim());
    }
  }
  return out;
}

test("no breakpoint stretches the field past its 30:18 ratio", () => {
  const ratios = screenRatios().filter((value) => value !== "auto");
  assert.ok(ratios.length >= 3, "expected several breakpoint ratios");

  for (const value of ratios) {
    const ratio = Number(value);
    assert.ok(Number.isFinite(ratio), `unparseable aspect-ratio: ${value}`);
    // A larger ratio means a taller box than the grid needs, which stretches
    // every tile. Equal is fine; smaller letterboxes the field.
    assert.ok(
      ratio <= FIELD_RATIO + 0.001,
      `aspect-ratio ${ratio} exceeds the field's ${FIELD_RATIO.toFixed(4)}`,
    );
  }
});

test("short viewports bound the screen by available height, not just width", () => {
  // Each fit rule must express width in terms of viewport height and the
  // per-layout chrome budget, so a short window yields a smaller field.
  const fits = [...css.matchAll(/width:\s*min\(100%,\s*\(100vh - var\(--screen-chrome\)\)\s*\*\s*([\d.]+)\)/g)];
  assert.ok(fits.length >= 2, "expected height-aware fit rules");

  for (const [, ratio] of fits)
    assert.equal(Number(ratio), Number(FIELD_RATIO.toFixed(4)),
      "the fit rule must use the field's own ratio");
});

test("every fit rule has a chrome budget to subtract", () => {
  // A fit rule that references --screen-chrome in a context where the variable
  // is never set would compute an invalid value and be ignored.
  const setCount = [...css.matchAll(/--screen-chrome:\s*(\d+)px/g)];
  const useCount = [...css.matchAll(/var\(--screen-chrome\)/g)];
  assert.ok(setCount.length >= 3, "each breakpoint sets its own budget");
  assert.ok(useCount.length >= setCount.length,
    "no fit rule uses an unset budget");

  for (const [, value] of setCount) {
    const px = Number(value);
    // The real chrome ranges from 188px to 333px; a wild value means a typo.
    assert.ok(px >= 150 && px <= 400, `implausible chrome budget: ${px}px`);
  }
});

test("landscape phones collapse to one column", () => {
  // Two columns cannot fit a sideways phone without shrinking the field to a
  // sliver, so the rule exists and is scoped to landscape.
  const rule = /@media \(max-height: 560px\) and \(orientation: landscape\)\s*\{([\s\S]*?)\n\}/.exec(css);
  assert.ok(rule, "landscape fit rule is present");
  assert.match(rule[1], /\.arcade-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("the admin panel cannot push Settings off-screen", () => {
  // The panel lists every rule field, so it is much taller than the account
  // block it sits above. It must scroll inside its own box rather than grow the
  // sidebar into the viewport edge on a short window.
  const menu = readFileSync("src/styles/menu.css", "utf8");
  const panel = /\.admin-panel\s*\{([^}]*)\}/.exec(menu);
  assert.ok(panel, ".admin-panel rule is present");
  const body = panel[1];
  assert.match(body, /max-height:\s*min\([^)]*vh[^)]*\)/,
    "panel height is capped in viewport units");
  assert.match(body, /overflow-y:\s*auto/, "panel scrolls its own content");
  assert.match(body, /overscroll-behavior:\s*contain/,
    "scrolling the panel does not scroll the page behind it");
});
