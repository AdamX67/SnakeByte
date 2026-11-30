import type { Direction } from "./engine";

export type KeyLikeEvent = {
  key?: string;
  code?: string;
  keyCode?: number;
};

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  // QWERTY WASD
  w: "up",
  s: "down",
  a: "left",
  d: "right",
  // Traditional Chinese Zhuyin (Bopomofo) on physical WASD
  "\u310a": "up", // ㄊ (W)
  "\u310b": "down", // ㄋ (S)
  "\u3107": "left", // ㄇ (A)
  "\u310e": "right", // ㄎ (D)
  // Traditional Chinese Cangjie on physical WASD
  "\u7530": "up", // 田 (W)
  "\u5c38": "down", // 尸 (S)
  "\u65e5": "left", // 日 (A)
  "\u6728": "right", // 木 (D)
  // Korean 2-Set Hangul on physical WASD
  "\u3148": "up", // ㅈ (W)
  "\u3134": "down", // ㄴ (S)
  "\u3141": "left", // ㅁ (A)
  "\u3147": "right", // ㅇ (D)
  // Cyrillic ЙЦУКЕН on physical WASD
  "\u0446": "up", // ц (W)
  "\u044b": "down", // ы (S)
  "\u0444": "left", // ф (A)
  "\u0432": "right", // в (D)
};

const CODE_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

const KEYCODE_DIRECTIONS: Record<number, Direction> = {
  38: "up",
  40: "down",
  37: "left",
  39: "right",
  87: "up", // W
  83: "down", // S
  65: "left", // A
  68: "right", // D
};

const CODE_LETTERS: Record<string, string> = {
  KeyA: "a",
  KeyB: "b",
  KeyC: "c",
  KeyD: "d",
  KeyE: "e",
  KeyG: "g",
  KeyH: "h",
  KeyP: "p",
  KeyR: "r",
  KeyS: "s",
  KeyT: "t",
  KeyW: "w",
  KeyY: "y",
};

export function normalizeEventKey(event: KeyLikeEvent): string {
  const raw = typeof event.key === "string" ? event.key : "";
  if (raw.length === 1) return raw.toLowerCase();
  if (raw === "Spacebar") return " ";
  return raw;
}

/**
 * Resolves a steering direction from a keyboard event across QWERTY, AZERTY,
 * CJK IMEs (Zhuyin / Cangjie / Pinyin / Japanese / Korean where `event.key` is
 * `"Process"` or a localized glyph), CapsLock, and synthetic test events.
 */
export function resolveDirectionKey(event: KeyLikeEvent): Direction | null {
  const key = normalizeEventKey(event);
  if (key && key !== "Process" && key !== "Unidentified" && KEY_DIRECTIONS[key]) {
    return KEY_DIRECTIONS[key];
  }
  if (typeof event.code === "string" && CODE_DIRECTIONS[event.code]) {
    return CODE_DIRECTIONS[event.code];
  }
  if (typeof event.keyCode === "number" && KEYCODE_DIRECTIONS[event.keyCode]) {
    return KEYCODE_DIRECTIONS[event.keyCode];
  }
  return null;
}

export function isArrowDirectionEvent(event: KeyLikeEvent): boolean {
  const key = normalizeEventKey(event);
  return (
    key.startsWith("Arrow") ||
    (typeof event.code === "string" && event.code.startsWith("Arrow"))
  );
}

/**
 * Resolves single-letter / action hotkeys (` `, `Enter`, `Escape`, `p`, `r`,
 * `c`, `h`, `g`, `?`) even when an IME or non-Latin keyboard layout is active.
 */
export function resolveHotkey(event: KeyLikeEvent): string {
  const key = normalizeEventKey(event);
  if (key === "?") return "?";
  if (
    key &&
    key !== "Process" &&
    key !== "Unidentified" &&
    (/^[a-z ]$/.test(key) ||
      key === "Enter" ||
      key === "Escape" ||
      key.startsWith("Arrow"))
  ) {
    return key;
  }
  if (event.code === "Space") return " ";
  if (event.code === "Enter" || event.code === "NumpadEnter") return "Enter";
  if (event.code === "Escape") return "Escape";
  if (typeof event.code === "string" && CODE_LETTERS[event.code]) {
    return CODE_LETTERS[event.code];
  }
  return key;
}
