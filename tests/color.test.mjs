import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundle = buildSync({
  entryPoints: ["src/game/snakeColor.ts"],
  bundle: true,
  write: false,
  format: "esm",
});
const {
  DEFAULT_SNAKE_COLOR,
  SNAKE_COLOR_PRESETS,
  colorPresetName,
  hexWithAlpha,
  makeSnakePalette,
  normalizeSnakeColor,
  tintedParticleColor,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

test("only safe hex colors are accepted", () => {
  assert.equal(normalizeSnakeColor("#B7EB66"), "#b7eb66");
  assert.equal(normalizeSnakeColor(" #abc "), "#aabbcc");
  assert.equal(normalizeSnakeColor("#123456"), "#123456");
  for (const unsafe of [
    "red",
    "rgb(1,2,3)",
    "javascript:alert(1)",
    "#12345",
    "#1234567",
    "#ggg",
    null,
    42,
    { hex: "#ffffff" },
  ])
    assert.equal(normalizeSnakeColor(unsafe), null);
});

test("palettes are complete, named, and distinct", () => {
  assert.equal(DEFAULT_SNAKE_COLOR, "#b7eb66");
  assert.equal(SNAKE_COLOR_PRESETS.length, 8);
  assert.equal(new Set(SNAKE_COLOR_PRESETS.map((preset) => preset.hex)).size, 8);
  assert.equal(colorPresetName(DEFAULT_SNAKE_COLOR), "Lime");
  assert.equal(colorPresetName("#123456"), "Custom");
});

test("the chosen base color stays exact and all derived shades are hex", () => {
  for (const preset of SNAKE_COLOR_PRESETS) {
    const palette = makeSnakePalette(preset.hex);
    assert.equal(palette.head, preset.hex);
    assert.equal(palette.base, preset.hex);
    for (const value of Object.values(palette))
      assert.match(value, /^#[0-9a-f]{6}$/);
    assert.notEqual(palette.outline, palette.highlight);
  }
  const dark = makeSnakePalette("#000000");
  assert.equal(dark.head, "#000000");
  assert.match(dark.highlight, /^#[0-9a-f]{6}$/);
  assert.notEqual(dark.highlight, dark.head);

  // Dark custom colors near the #171b26 playfield get a lighter outer rim so
  // they remain clearly readable against dark grid tiles.
  const luminance = (hex) => {
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  const boardLuminance = luminance("#171b26");
  for (const nearBoard of ["#000000", "#141820", "#191e29"]) {
    const p = makeSnakePalette(nearBoard);
    assert.equal(p.head, nearBoard);
    assert.ok(
      luminance(p.edge) > boardLuminance + 0.2,
      `edge of ${nearBoard} (${p.edge}) should contrast against #171b26`,
    );
    assert.ok(
      luminance(p.outline) > boardLuminance + 0.1,
      `outline of ${nearBoard} (${p.outline}) should contrast against #171b26`,
    );
  }
});

test("green engine particles follow the selected palette", () => {
  const palette = makeSnakePalette("#ff0000");
  assert.equal(tintedParticleColor("#bcf771", palette), palette.highlight);
  assert.equal(tintedParticleColor("#c4fa74", palette), palette.highlight);
  assert.equal(tintedParticleColor("#e7efce", palette), palette.headHighlight);
  assert.equal(tintedParticleColor("#7dad46", palette), palette.shadow);
  assert.equal(tintedParticleColor("#ff7867", palette), "#ff7867");
});

test("palette generates vivid neon emission colors and clamped rgba alpha strings", () => {
  for (const preset of SNAKE_COLOR_PRESETS) {
    const palette = makeSnakePalette(preset.hex);
    assert.match(palette.neon, /^#[0-9a-f]{6}$/);
    assert.match(palette.neonCore, /^#[0-9a-f]{6}$/);
    assert.notEqual(palette.neon, palette.base);
  }
  const midnight = makeSnakePalette("#000000");
  assert.notEqual(midnight.neon, "#000000");
  assert.notEqual(midnight.neonCore, "#000000");
  assert.equal(hexWithAlpha("#3366ff", 0.25), "rgba(51, 102, 255, 0.25)");
  assert.equal(hexWithAlpha("#3366ff", 5), "rgba(51, 102, 255, 1)");
  assert.equal(hexWithAlpha("#3366ff", -2), "rgba(51, 102, 255, 0)");
});

