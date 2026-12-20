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
  makeSnakePalette,
  normalizeSnakeColor,
  tintedParticleColor,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

test("only colors from the standard named palette are accepted", () => {
  assert.equal(normalizeSnakeColor("#B7EB66"), "#b7eb66");
  assert.equal(normalizeSnakeColor(" #FFBDAD "), "#ffbdad");
  assert.equal(normalizeSnakeColor("#123456"), null);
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
  assert.equal(SNAKE_COLOR_PRESETS.length, 12);
  assert.equal(new Set(SNAKE_COLOR_PRESETS.map((preset) => preset.hex)).size, 12);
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
  assert.equal(makeSnakePalette("#000000").head, DEFAULT_SNAKE_COLOR);
  assert.equal(makeSnakePalette("#141820").head, DEFAULT_SNAKE_COLOR);
});

test("green engine particles follow the selected palette", () => {
  const palette = makeSnakePalette(DEFAULT_SNAKE_COLOR);
  assert.equal(tintedParticleColor("#bcf771", palette), palette.highlight);
  assert.equal(tintedParticleColor("#c4fa74", palette), palette.highlight);
  assert.equal(tintedParticleColor("#e7efce", palette), palette.headHighlight);
  assert.equal(tintedParticleColor("#7dad46", palette), palette.shadow);
  assert.equal(tintedParticleColor("#ff7867", palette), "#ff7867");
});

test("palette stays flat pixel art with no neon glow colors", () => {
  const expectedKeys = [
    "base",
    "head",
    "bodyA",
    "bodyB",
    "highlight",
    "headHighlight",
    "shadow",
    "edge",
    "outline",
    "connector",
    "speckle",
    "nostril",
    "floatText",
  ];
  for (const preset of SNAKE_COLOR_PRESETS) {
    const palette = makeSnakePalette(preset.hex);
    assert.deepEqual(Object.keys(palette).sort(), [...expectedKeys].sort());
    for (const value of Object.values(palette)) {
      assert.match(value, /^#[0-9a-f]{6}$/);
    }
  }
});

