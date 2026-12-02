import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

/**
 * Local chat is bundled against a tiny in-memory stand-in for the storage
 * adapter, so this suite exercises the real validation, retention, and fan-out
 * logic without a browser, a DOM, or any network access.
 */
const result = await build({
  entryPoints: ["src/game/localChat.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
  plugins: [
    {
      name: "mock-storage",
      setup(build) {
        build.onResolve({ filter: /^\.\/storage$/ }, () => ({
          path: "storage-mock",
          namespace: "mock",
        }));
        build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: `
            export const state = { rows: {} };
            export function readChatChannel() { return state.rows; }
            export function writeChatChannel(rows) { state.rows = rows; }
          `,
          loader: "js",
        }));
      },
    },
  ],
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`
);
const { sendChatMessage, readLocalChat, writeLocalChat, watchChatRoom } = mod;

// Timestamps must sit inside the 12-hour retention window, so anchor on the
// real clock rather than a fixed date.
const NOW = Date.now();
const CARD = {
  score: 1230,
  mode: "hard",
  apples: 41,
  snakeColor: "#f5d36b",
  colorId: "gold",
  colorName: "Gold",
  customRules: false,
};

function resetStore() {
  writeLocalChat([], NOW);
}

test("local chat stores a validated message and reports it back", () => {
  resetStore();
  const result = sendChatMessage(
    { kind: "text", nick: " Neo ", text: "  hello   world  " },
    { now: NOW },
  );
  assert.equal(result.ok, true);
  assert.equal(result.messages.length, 1);
  const [message] = result.messages;
  assert.equal(message.kind, "text");
  assert.equal(message.nick, "Neo");
  assert.equal(message.text, "hello world");
  assert.equal(message.sentAt, NOW);
  assert.deepEqual(readLocalChat(NOW), result.messages);
});

test("local chat rejects malformed input instead of storing it", () => {
  resetStore();
  assert.equal(
    sendChatMessage({ kind: "text", nick: "", text: "x" }, { now: NOW }).ok,
    false,
  );
  assert.equal(
    sendChatMessage({ kind: "text", nick: "Neo", text: "   " }, { now: NOW }).ok,
    false,
  );
  assert.equal(
    sendChatMessage({ kind: "score", nick: "Neo", card: null }, { now: NOW }).ok,
    false,
  );
  assert.equal(
    sendChatMessage(
      { kind: "score", nick: "Neo", card: { ...CARD, score: 0 } },
      { now: NOW },
    ).ok,
    false,
  );
  assert.equal(readLocalChat(NOW).length, 0);
});

test("score shares keep plain-text labels only, capped at 24 characters", () => {
  resetStore();
  const result = sendChatMessage(
    {
      kind: "score",
      nick: "Trinity",
      card: { ...CARD, colorName: "<img src=x onerror=alert(1)>" },
    },
    { now: NOW },
  );
  assert.equal(result.ok, true);
  // Stored as literal text; React escapes it at render time.
  assert.equal(
    result.messages[0].card.colorName,
    "<img src=x onerror=alert(1)>".slice(0, 24),
  );
});

test("expired rows are pruned and never resurface", () => {
  resetStore();
  sendChatMessage({ kind: "text", nick: "Neo", text: "old" }, { now: NOW });
  const HOUR = 60 * 60 * 1000;
  // Still inside the 12-hour retention window…
  assert.equal(readLocalChat(NOW + 11 * HOUR).length, 1);
  // …and gone once the window has passed.
  assert.equal(readLocalChat(NOW + 13 * HOUR).length, 0);
});

test("the room is capped so the store cannot grow forever", () => {
  resetStore();
  for (let i = 0; i < 70; i += 1) {
    sendChatMessage(
      { kind: "text", nick: "Neo", text: `message ${i}` },
      { now: NOW + i * 2_000 },
    );
  }
  const messages = readLocalChat(NOW + 200_000);
  assert.ok(messages.length <= 48);
  assert.equal(messages.at(-1).text, "message 69");
});

test("watchers hear in-page sends and can be disposed", () => {
  resetStore();
  const seen = [];
  // Node has no `window`; the watcher takes an injectable one.
  const fakeWindow = {
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const stop = watchChatRoom(
    { onStatus: () => {}, onMessages: (next) => seen.push(next) },
    { win: fakeWindow },
  );
  assert.equal(seen.length, 1, "watch emits the current room immediately");
  sendChatMessage({ kind: "text", nick: "Neo", text: "hi" }, { now: NOW });
  assert.equal(seen.at(-1).length, 1);
  stop();
  sendChatMessage(
    { kind: "text", nick: "Neo", text: "ignored" },
    { now: NOW + 1_000 },
  );
  assert.equal(seen.at(-1).length, 1, "disposed watchers stop updating");
});

test("tampered rows are coerced or dropped, never trusted verbatim", () => {
  // Rows shaped like a hand-edited store: a valid one plus rows that break the
  // protocol in different ways.
  const raw = {
    good: { kind: "text", nick: "Neo", text: "hi", sentAt: NOW },
    longNick: {
      kind: "text",
      nick: "x".repeat(200),
      text: "long",
      sentAt: NOW,
    },
    badMode: {
      kind: "score",
      nick: "Neo",
      sentAt: NOW,
      card: { ...CARD, mode: "nope" },
    },
    badKind: { kind: "system", nick: "Neo", text: "nope", sentAt: NOW },
    noNick: { kind: "text", nick: "", text: "nope", sentAt: NOW },
    oversized: {
      kind: "text",
      nick: "Neo",
      text: "y".repeat(8_000),
      sentAt: NOW,
    },
    stale: {
      kind: "text",
      nick: "Neo",
      text: "old",
      sentAt: NOW - 48 * 60 * 60 * 1000,
    },
  };
  const rebuilt = writeLocalChat(
    Object.entries(raw).map(([id, row]) => ({
      id,
      kind: row.kind,
      nick: row.nick,
      text: row.text ?? "",
      sentAt: row.sentAt,
      card: row.card,
    })),
    NOW,
  );

  // Rows the protocol cannot express are dropped outright; everything else is
  // coerced into range (nickname and text caps) instead of being trusted.
  const ids = rebuilt.map((message) => message.id);
  assert.deepEqual(ids, ["good", "longNick", "oversized"]);
  const [good, longNick, oversized] = rebuilt;
  assert.equal(good.nick, "Neo");
  assert.equal(longNick.nick.length, 16);
  assert.equal(oversized.text.length, 160);
  for (const message of readLocalChat(NOW)) {
    assert.ok(message.nick.length <= 16);
    assert.ok(message.kind === "text" || message.kind === "score");
  }
});
