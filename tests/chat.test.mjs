import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundle = buildSync({
  entryPoints: ["src/game/chat.ts"],
  bundle: true,
  write: false,
  format: "esm",
});
const {
  canSendNow,
  composeChatRecord,
  MAX_MESSAGE_LENGTH,
  MAX_NICKNAME_LENGTH,
  normalizeChatMessage,
  normalizeChatText,
  normalizeNickname,
  normalizeScoreCard,
  sanitizeChatText,
  selectChatWindow,
  shouldPrune,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

const NOW = 1_800_000_000_000;

test("nicknames and messages are single-line, trimmed, and length-capped", () => {
  assert.equal(normalizeNickname("  Neo\n\tByte  "), "Neo Byte");
  assert.equal(normalizeNickname("a".repeat(80)).length, MAX_NICKNAME_LENGTH);
  assert.equal(normalizeChatText("hi\u0000there\u007f!"), "hi there !");
  assert.equal(normalizeChatText("x".repeat(500)).length, MAX_MESSAGE_LENGTH);
  assert.equal(sanitizeChatText("   "), "");
  assert.equal(sanitizeChatText(42), "");
});

test("score cards accept only known modes, colors, and bounded numbers", () => {
  const card = normalizeScoreCard({
    score: 1234.6,
    mode: "hard",
    apples: 12.2,
    snakeColor: "#B7EB66",
    colorId: "lime",
    customRules: true,
  });
  assert.deepEqual(card, {
    score: 1235,
    mode: "hard",
    apples: 12,
    snakeColor: "#b7eb66",
    colorId: "lime",
    colorName: "",
    customRules: true,
  });

  assert.equal(normalizeScoreCard({ score: 0, mode: "easy" }), null);
  assert.equal(normalizeScoreCard({ score: 10, mode: "insane" }), null);
  assert.equal(normalizeScoreCard({ score: -5, mode: "easy" }), null);
  assert.equal(normalizeScoreCard("nope"), null);

  const hostile = normalizeScoreCard({
    score: 5,
    mode: "easy",
    snakeColor: "url(javascript:alert(1))",
    colorId: "<script>",
  });
  assert.equal(hostile.snakeColor, "#b7eb66");
  assert.equal(hostile.colorId, "custom");
});

test("incoming messages are validated before render and hostile rows are dropped", () => {
  const ok = normalizeChatMessage(
    "-Nabc",
    { kind: "text", nick: "Ann", text: "gg", sentAt: NOW - 1000 },
    NOW,
  );
  assert.deepEqual(ok, {
    id: "-Nabc",
    kind: "text",
    nick: "Ann",
    text: "gg",
    sentAt: NOW - 1000,
  });

  const rejected = [
    ["", { kind: "text", nick: "a", text: "b", sentAt: NOW }],
    ["-a", { kind: "image", nick: "a", text: "b", sentAt: NOW }],
    ["-a", { kind: "text", nick: "   ", text: "b", sentAt: NOW }],
    ["-a", { kind: "text", nick: "a", text: "   ", sentAt: NOW }],
    ["-a", { kind: "text", nick: "a", text: "b", sentAt: 0 }],
    ["-a", { kind: "text", nick: "a", text: "b", sentAt: NOW + 600_000 }],
    ["-a", { kind: "text", nick: "a", text: "b", sentAt: NOW - 13 * 60 * 60 * 1000 }],
    ["-a", { kind: "score", nick: "a", sentAt: NOW, card: { mode: "easy" } }],
    ["-a", null],
    [null, { kind: "text", nick: "a", text: "b", sentAt: NOW }],
  ];
  for (const [key, value] of rejected) {
    assert.equal(normalizeChatMessage(key, value, NOW), null, `should reject ${JSON.stringify(value)}`);
  }

  const scoreRow = normalizeChatMessage(
    "-b",
    {
      kind: "score",
      nick: "Ann",
      sentAt: NOW,
      card: { score: 90, mode: "medium", apples: 4, snakeColor: "#5ed5f5", colorId: "cyan" },
    },
    NOW,
  );
  assert.equal(scoreRow.kind, "score");
  assert.equal(scoreRow.card.score, 90);
  assert.equal(scoreRow.text, "");
});

test("the chat window dedupes, sorts oldest-first, and caps its length", () => {
  const rows = Array.from({ length: 80 }, (_, i) =>
    normalizeChatMessage(`-k${i}`, {
      kind: "text",
      nick: "n",
      text: `m${i}`,
      sentAt: NOW - (80 - i) * 1000,
    }, NOW),
  );
  const window = selectChatWindow(rows, 60);
  assert.equal(window.length, 60);
  assert.equal(window[0].text, "m20");
  assert.equal(window[59].text, "m79");

  const duped = selectChatWindow([window[0], window[0], window[1]], 60);
  assert.equal(duped.length, 2);
});

test("composeChatRecord builds the exact POST body and rejects empty payloads", () => {
  const text = composeChatRecord({ kind: "text", nick: " Neo ", text: "  hello  " }, NOW);
  assert.deepEqual(text, { kind: "text", nick: "Neo", sentAt: NOW, text: "hello" });
  assert.equal(composeChatRecord({ kind: "text", nick: "Neo", text: "   " }, NOW), null);
  assert.equal(composeChatRecord({ kind: "score", nick: "Neo", card: null }, NOW), null);

  const score = composeChatRecord(
    {
      kind: "score",
      nick: "Neo",
      card: { score: 400, mode: "hard", apples: 9, snakeColor: "#f5d36b", colorId: "gold", customRules: false },
    },
    NOW,
  );
  assert.equal(score.kind, "score");
  assert.deepEqual(score.card, {
    score: 400,
    mode: "hard",
    apples: 9,
    snakeColor: "#f5d36b",
    colorId: "gold",
    colorName: "",
    customRules: false,
  });
});

test("rate limiting and retention windows behave at their boundaries", () => {
  assert.equal(canSendNow(undefined, NOW, 1200), true);
  assert.equal(canSendNow(Number.NaN, NOW, 1200), true);
  assert.equal(canSendNow(NOW - 1199, NOW, 1200), false);
  assert.equal(canSendNow(NOW - 1200, NOW, 1200), true);
  assert.equal(shouldPrune(NOW - 12 * 60 * 60 * 1000 - 1, NOW), true);
  assert.equal(shouldPrune(NOW - 60_000, NOW), false);
});
