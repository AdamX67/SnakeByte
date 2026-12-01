import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * liveChat.ts normally refuses to run until the placeholder config is
 * replaced, so these tests import a small harness that re-exports the module
 * with the database URL patched in. That keeps production fail-closed while
 * still exercising the real transport code.
 */
const bundle = buildSync({
  stdin: {
    contents: `
      export * from "./src/game/liveChat.ts";
      export * from "./src/game/firebaseConfig.ts";
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "browser",
  treeShaking: false,
});
const source = bundle.outputFiles[0].text;
const origin = "https://snakebyte-test-default-rtdb.firebaseio.com";
const patched = source
  .replace(
    /databaseURL: "https:\/\/YOUR_PROJECT-default-rtdb\.firebaseio\.com"/,
    `databaseURL: "${origin}"`,
  )
  .replace(/projectId: "YOUR_PROJECT"/, 'projectId: "snakebyte-test"');

assert.match(patched, /snakebyte-test-default-rtdb/);

const module = await import(
  `data:text/javascript;base64,${Buffer.from(patched).toString("base64")}#transport`
);
const {
  isLiveChatConfigured,
  LIVE_CHAT_PATH,
  pruneChatRoom,
  sendChatMessage,
  watchChatRoom,
} = module;
assert.equal(isLiveChatConfigured(), true);

function fakeWindow() {
  const calls = [];
  const win = {
    fetch: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200 };
    },
    setTimeout: (fn) => {
      calls.push({ timer: fn });
      return 1;
    },
    clearTimeout: () => {},
    MessageEvent: class {},
  };
  return { win, calls };
}

class FakeSource {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.listeners = new Map();
    this.closed = false;
    FakeSource.instances.push(this);
  }
  addEventListener(type, handler) {
    this.listeners.set(type, handler);
  }
  emit(type, data) {
    const handler = this.listeners.get(type);
    if (handler) handler({ data: JSON.stringify(data) });
  }
  close() {
    this.closed = true;
  }
}

test("watchChatRoom opens only the messages stream and forwards validated rows", () => {
  FakeSource.instances = [];
  const { win } = fakeWindow();
  win.EventSource = FakeSource;
  const statuses = [];
  const batches = [];
  const now = Date.now();

  const stop = watchChatRoom(
    {
      onStatus: (status) => statuses.push(status),
      onMessages: (messages) => batches.push(messages),
    },
    { win },
  );

  assert.equal(FakeSource.instances.length, 1);
  assert.equal(
    FakeSource.instances[0].url,
    `${origin}${LIVE_CHAT_PATH}.json?print=silent`,
  );

  const stream = FakeSource.instances[0];
  stream.emit("open", null);
  stream.emit("patch", {
    path: "/",
    data: {
      "-ok": { kind: "text", nick: "Ann", text: "hi", sentAt: now },
      "-bad": { kind: "text", nick: "", text: "", sentAt: now },
      "-old": {
        kind: "text",
        nick: "Old",
        text: "stale",
        sentAt: now - 20 * 60 * 60 * 1000,
      },
    },
  });

  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  assert.equal(batches[0][0].text, "hi");
  assert.deepEqual(
    statuses.map((status) => status.state),
    ["connecting", "live"],
  );

  // Incremental patch: one new row appended, one existing row removed.
  stream.emit("patch", {
    path: "/-ok2",
    data: { kind: "text", nick: "Bo", text: "yo", sentAt: now + 1000 },
  });
  stream.emit("patch", { path: "/-ok", data: null });

  assert.equal(batches.length, 3);
  assert.deepEqual(
    batches[2].map((message) => message.text),
    ["yo"],
  );

  stop();
  assert.equal(stream.closed, true);
});

test("watchChatRoom fails closed without a configured database", () => {
  const statuses = [];
  // The unpatched module still has the YOUR_PROJECT placeholder.
  const unpatched = buildSync({
    entryPoints: ["src/game/liveChat.ts"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
  }).outputFiles[0].text;
  return import(
    `data:text/javascript;base64,${Buffer.from(unpatched).toString("base64")}`
  ).then((module) => {
    const stop = module.watchChatRoom({
      onStatus: (status) => statuses.push(status.state),
      onMessages: () => {},
    });
    stop();
    assert.deepEqual(statuses, ["unconfigured"]);
  });
});

test("sendChatMessage posts a validated JSON body with a locked-down request", async () => {
  const { win, calls } = fakeWindow();
  const now = 1_800_000_000_000;
  const result = await sendChatMessage(
    { kind: "text", nick: "  Neo ", text: "  hello  " },
    { win, now },
  );
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${origin}${LIVE_CHAT_PATH}.json`);
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(calls[0].init.redirect, "error");
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    kind: "text",
    nick: "Neo",
    sentAt: now,
    text: "hello",
  });

  const rejected = await sendChatMessage(
    { kind: "text", nick: "Neo", text: "   " },
    { win, now },
  );
  assert.deepEqual(rejected, { ok: false, reason: "invalid" });
  assert.equal(calls.length, 1);

  const failing = {
    fetch: async () => ({ ok: false, status: 401 }),
  };
  assert.deepEqual(
    await sendChatMessage({ kind: "text", nick: "Neo", text: "hey" }, { win: failing }),
    { ok: false, reason: "failed" },
  );
  const throwing = {
    fetch: async () => {
      throw new Error("offline");
    },
  };
  assert.deepEqual(
    await sendChatMessage({ kind: "text", nick: "Neo", text: "hey" }, { win: throwing }),
    { ok: false, reason: "failed" },
  );
});

test("pruneChatRoom deletes only expired message keys", async () => {
  const { win, calls } = fakeWindow();
  const now = 1_800_000_000_000;
  const messages = [
    { id: "-old", kind: "text", nick: "a", text: "old", sentAt: now - 13 * 60 * 60 * 1000 },
    { id: "-new", kind: "text", nick: "b", text: "new", sentAt: now - 60_000 },
  ];
  assert.equal(await pruneChatRoom(messages, { win, now, keepMs: 12 * 60 * 60 * 1000 }), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[0].init.body), { "-old": null });

  assert.equal(await pruneChatRoom([messages[1]], { win, now }), false);
  assert.equal(calls.length, 1);
});
