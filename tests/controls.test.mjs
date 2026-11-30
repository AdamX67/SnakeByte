import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundle = buildSync({
  entryPoints: ["src/game/controls.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { isArrowDirectionEvent, resolveDirectionKey, resolveHotkey } =
  await import(
    `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
  );

test("WASD resolves across lowercase, CapsLock/Shift uppercase, and Arrow keys", () => {
  assert.equal(resolveDirectionKey({ key: "w", code: "KeyW" }), "up");
  assert.equal(resolveDirectionKey({ key: "a", code: "KeyA" }), "left");
  assert.equal(resolveDirectionKey({ key: "s", code: "KeyS" }), "down");
  assert.equal(resolveDirectionKey({ key: "d", code: "KeyD" }), "right");
  assert.equal(resolveDirectionKey({ key: "W", code: "KeyW" }), "up");
  assert.equal(resolveDirectionKey({ key: "A", code: "KeyA" }), "left");
  assert.equal(resolveDirectionKey({ key: "S", code: "KeyS" }), "down");
  assert.equal(resolveDirectionKey({ key: "D", code: "KeyD" }), "right");
  assert.equal(resolveDirectionKey({ key: "ArrowUp", code: "ArrowUp" }), "up");
  assert.equal(
    resolveDirectionKey({ key: "ArrowLeft", code: "ArrowLeft" }),
    "left",
  );
  // Synthetic keyboard events with `key` only (e.g. Playwright press("w"))
  assert.equal(resolveDirectionKey({ key: "w" }), "up");
  assert.equal(resolveDirectionKey({ key: "a" }), "left");
  assert.equal(resolveDirectionKey({ key: "s" }), "down");
  assert.equal(resolveDirectionKey({ key: "d" }), "right");
});

test("WASD works under Zhuyin, Cangjie, Pinyin/Japanese/Korean IME Process events, Hangul, Cyrillic, and AZERTY", () => {
  // Active CJK IME where browser emits key="Process" (keyCode 229) + physical code
  assert.equal(
    resolveDirectionKey({ key: "Process", code: "KeyW", keyCode: 229 }),
    "up",
  );
  assert.equal(
    resolveDirectionKey({ key: "Process", code: "KeyA", keyCode: 229 }),
    "left",
  );
  assert.equal(
    resolveDirectionKey({ key: "Process", code: "KeyS", keyCode: 229 }),
    "down",
  );
  assert.equal(
    resolveDirectionKey({ key: "Process", code: "KeyD", keyCode: 229 }),
    "right",
  );

  // Taiwanese Zhuyin (注音) direct phonetic output on WASD keys
  assert.equal(resolveDirectionKey({ key: "ㄊ", code: "KeyW" }), "up");
  assert.equal(resolveDirectionKey({ key: "ㄇ", code: "KeyA" }), "left");
  assert.equal(resolveDirectionKey({ key: "ㄋ", code: "KeyS" }), "down");
  assert.equal(resolveDirectionKey({ key: "ㄎ", code: "KeyD" }), "right");
  // Even without event.code
  assert.equal(resolveDirectionKey({ key: "ㄊ" }), "up");
  assert.equal(resolveDirectionKey({ key: "ㄇ" }), "left");
  assert.equal(resolveDirectionKey({ key: "ㄋ" }), "down");
  assert.equal(resolveDirectionKey({ key: "ㄎ" }), "right");

  // Cangjie (倉頡) direct output on WASD keys
  assert.equal(resolveDirectionKey({ key: "田" }), "up");
  assert.equal(resolveDirectionKey({ key: "日" }), "left");
  assert.equal(resolveDirectionKey({ key: "尸" }), "down");
  assert.equal(resolveDirectionKey({ key: "木" }), "right");

  // Korean 2-Set Hangul on WASD keys
  assert.equal(resolveDirectionKey({ key: "ㅈ" }), "up");
  assert.equal(resolveDirectionKey({ key: "ㅁ" }), "left");
  assert.equal(resolveDirectionKey({ key: "ㄴ" }), "down");
  assert.equal(resolveDirectionKey({ key: "ㅇ" }), "right");

  // French AZERTY physical ZQSD cluster (code KeyW/KeyA/KeyS/KeyD)
  assert.equal(resolveDirectionKey({ key: "z", code: "KeyW" }), "up");
  assert.equal(resolveDirectionKey({ key: "q", code: "KeyA" }), "left");
  assert.equal(resolveDirectionKey({ key: "s", code: "KeyS" }), "down");
  assert.equal(resolveDirectionKey({ key: "d", code: "KeyD" }), "right");

  // Legacy keyCode fallback when both key="Process" and code=""
  assert.equal(resolveDirectionKey({ key: "Process", code: "", keyCode: 87 }), "up");
  assert.equal(resolveDirectionKey({ key: "Process", code: "", keyCode: 65 }), "left");
  assert.equal(resolveDirectionKey({ key: "Process", code: "", keyCode: 83 }), "down");
  assert.equal(resolveDirectionKey({ key: "Process", code: "", keyCode: 68 }), "right");
});

test("resolveHotkey and isArrowDirectionEvent handle IME and non-Latin layouts cleanly", () => {
  assert.equal(resolveHotkey({ key: "Process", code: "KeyP" }), "p");
  assert.equal(resolveHotkey({ key: "Process", code: "KeyR" }), "r");
  assert.equal(resolveHotkey({ key: "Process", code: "KeyC" }), "c");
  assert.equal(resolveHotkey({ key: "Process", code: "Space" }), " ");
  assert.equal(resolveHotkey({ key: "ㄆ", code: "KeyP" }), "p");
  assert.equal(resolveHotkey({ key: "?" }), "?");
  assert.equal(isArrowDirectionEvent({ key: "ArrowUp", code: "ArrowUp" }), true);
  assert.equal(isArrowDirectionEvent({ key: "w", code: "KeyW" }), false);
});
