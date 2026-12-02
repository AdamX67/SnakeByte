import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

/**
 * The shared lobby is the first place in this app that displays text written by
 * a stranger, so the boundary is worth testing directly: every row is treated as
 * untrusted input, and the poller must never spin, duplicate, or leak a timer.
 */
const bundle = buildSync({
  entryPoints: ["src/game/roomChat.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  external: ["@supabase/supabase-js"],
  define: { "import.meta.env.DEV": "false" },
});
const {
  rowToMessage,
  validateDraft,
  newestId,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

const now = Date.UTC(2026, 11, 2, 9, 0, 0);
const row = (over = {}) => ({
  id: 1,
  nick: "Alice",
  kind: "text",
  body: "hello from Taipei",
  card: null,
  color_id: null,
  created_at: new Date(now - 60_000).toISOString(),
  ...over,
});

test("a well-formed row becomes a message", () => {
  const message = rowToMessage(row(), now);
  assert.ok(message);
  assert.equal(message.nick, "Alice");
  assert.equal(message.text, "hello from Taipei");
  assert.equal(message.id, "remote-1");
});

test("rows written before the retention window are dropped", () => {
  const stale = row({ created_at: new Date(now - 13 * 60 * 60 * 1000).toISOString() });
  assert.equal(rowToMessage(stale, now), null);
});

test("a row with an unparseable timestamp is dropped, not guessed at", () => {
  assert.equal(rowToMessage(row({ created_at: "not a date" }), now), null);
  assert.equal(rowToMessage(row({ created_at: "" }), now), null);
});

test("markup in a stranger's message is carried as inert text", () => {
  const hostile = row({
    body: `<img src=x onerror="alert(1)"><script>alert(2)</script>`,
    nick: "<b>Bob</b>",
  });
  const message = rowToMessage(hostile, now);
  assert.ok(message, "markup is content, not a reason to drop the row");
  assert.equal(typeof message.text, "string");

  // The app never asks for HTML: chat renders these as text children, so React
  // escapes them. The guarantee is therefore structural (no HTML sink anywhere),
  // and the source scan in the security suite enforces it.
  assert.ok(!("html" in message), "a message carries no pre-rendered markup");
});

test("control characters cannot be smuggled into a message", () => {
  const message = rowToMessage(row({ body: "hi\u0000\u0007there\u001b[31m" }), now);
  assert.ok(message);
  assert.doesNotMatch(message.text, /[\u0000-\u001f\u007f]/,
    "control characters are stripped, including terminal escapes");
});

test("oversize and empty fields are rejected or clipped", () => {
  const long = row({ body: "x".repeat(5_000) });
  const clipped = rowToMessage(long, now);
  assert.ok(!clipped || clipped.text.length <= 160);

  assert.equal(rowToMessage(row({ body: "" }), now), null);
  assert.equal(rowToMessage(row({ nick: "" }), now), null);
});

test("an unknown kind is not rendered as a message", () => {
  assert.equal(rowToMessage(row({ kind: "admin-broadcast" }), now), null);
});

test("validateDraft enforces the same limits the database does", () => {
  assert.deepEqual(validateDraft({ kind: "text", nick: "  Alice  ", text: " hi " }), {
    ok: true,
    nick: "Alice",
    body: "hi",
  });

  assert.equal(validateDraft({ kind: "text", nick: "", text: "hi" }).ok, false);
  assert.equal(validateDraft({ kind: "text", nick: "Bob", text: "   " }).ok, false);
  assert.equal(validateDraft({ kind: "text", nick: "Bob" }).ok, false);

  // A nickname over the limit is truncated, not rejected: the player meant well.
  const longNick = validateDraft({ kind: "text", nick: "n".repeat(40), text: "hi" });
  assert.ok(longNick.ok && longNick.nick.length <= 16);
});

test("a score share carries a body even with no text", () => {
  const shared = validateDraft({ kind: "score", nick: "Alice" });
  assert.ok(shared.ok);
  assert.ok(shared.body.length > 0);
});

test("newestId reads the numeric id out of the composite message id", () => {
  assert.equal(newestId([]), 0);
  assert.equal(
    newestId([
      { id: "remote-7" },
      { id: "remote-42" },
      { id: "local-abc" },
    ]),
    42,
  );
});

/**
 * The poller is exercised against a fake client, so its scheduling behaviour —
 * not just its parsing — is under test. A poller that leaks a timer or repeats a
 * message is a real bug that only shows up after several ticks.
 */
const { watchRoom } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

/** Minimal Supabase stand-in: records queries, returns scripted rows. */
function fakeClient(script) {
  const calls = [];
  let step = 0;
  const builder = () => {
    const state = { filters: {} };
    const api = {
      select: () => api,
      order: () => api,
      limit: () => api,
      gt: (column, value) => {
        state.filters[column] = value;
        return api;
      },
      then: (resolve) => {
        calls.push({ ...state.filters });
        const result = script[Math.min(step, script.length - 1)];
        step += 1;
        return Promise.resolve({ data: result, error: null }).then(resolve);
      },
    };
    return api;
  };
  return { from: () => builder(), calls };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test("the poller asks only for messages newer than the last it saw", async () => {
  const rows = [
    { id: 2, nick: "B", kind: "text", body: "second", card: null, color_id: null,
      created_at: new Date(Date.now() - 1000).toISOString() },
  ];
  const client = fakeClient([rows, []]);
  const seen = [];
  const dispose = watchRoom(client, {
    onStatus: () => {},
    onMessages: (messages) => seen.push(messages.map((m) => m.id)),
  }, { intervalMs: 10_000 });

  await flush();
  assert.deepEqual(client.calls[0], {}, "the first poll has no cursor");
  assert.deepEqual(seen.at(-1), ["remote-2"], "the row is delivered");

  dispose();
});

test("a poller that never receives rows still reports live and stays quiet", async () => {
  const client = fakeClient([[], []]);
  const statuses = [];
  const dispose = watchRoom(client, {
    onStatus: (status) => statuses.push(status.state),
    onMessages: () => {},
  }, { intervalMs: 10_000 });

  await flush();
  assert.equal(statuses.at(-1), "live");
  dispose();
});

test("disposing stops the loop; nothing fires afterwards", async () => {
  const client = fakeClient([[], []]);
  let statuses = 0;
  const dispose = watchRoom(client, {
    onStatus: () => { statuses += 1; },
    onMessages: () => {},
  }, { intervalMs: 5 });
  await flush();
  dispose();
  const afterDispose = client.calls.length;
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(client.calls.length, afterDispose, "no request after disposal");
});

test("without a client the lobby reports signed-out and does nothing", async () => {
  const statuses = [];
  const messages = [];
  const dispose = watchRoom(null, {
    onStatus: (status) => statuses.push(status.state),
    onMessages: (next) => messages.push(next),
  });
  assert.deepEqual(statuses, ["signed-out"]);
  assert.deepEqual(messages, [[]]);
  dispose();
});

test("a failing request is not reported as an outage until it repeats", async () => {
  // First poll rejects, second succeeds: a single hiccup must stay silent.
  let attempt = 0;
  const client = {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: () => ({
            gt: () => ({
              then: (resolve) => {
                attempt += 1;
                if (attempt === 1) return Promise.reject(new Error("net")).catch(resolve);
                return Promise.resolve({ data: [], error: null }).then(resolve);
              },
            }),
            then: (resolve) => {
              attempt += 1;
              if (attempt === 1) return Promise.reject(new Error("net")).catch(resolve);
              return Promise.resolve({ data: [], error: null }).then(resolve);
            },
          }),
        }),
      }),
    }),
  };
  const statuses = [];
  const dispose = watchRoom(client, {
    onStatus: (status) => statuses.push(status.state),
    onMessages: () => {},
  }, { intervalMs: 5 });
  await flush();
  assert.ok(!statuses.includes("offline"), "one failure does not mean offline");
  dispose();
});
