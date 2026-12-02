import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundled = buildSync({
  entryPoints: ["src/game/firewall.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
}).outputFiles[0].text;

const { applyFirewallToEnvironment } = await import(
  `data:text/javascript;base64,${Buffer.from(bundled).toString("base64")}`
);

function createMockEnv({
  protocol = "https:",
  hostname = "snakebyte.example",
  framed = false,
  topThrows = false,
} = {}) {
  const store = new Map();
  class MockStorage {
    get length() {
      return store.size;
    }
    key(index) {
      return [...store.keys()][index] ?? null;
    }
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    }
    setItem(key, value) {
      store.set(String(key), String(value));
    }
    removeItem(key) {
      store.delete(String(key));
    }
    clear() {
      store.clear();
    }
  }
  const storage = new MockStorage();
  const nav = {
    sendBeacon: () => true,
  };
  const win = {
    location: { protocol, hostname },
    open: () => null,
    fetch: () => Promise.resolve(),
    XMLHttpRequest: class {},
    WebSocket: class {},
    EventSource: class {},
    Storage: MockStorage,
    localStorage: storage,
    sessionStorage: new MockStorage(),
    navigator: nav,
    dispatchEvent: () => true,
  };
  win.self = win;
  if (topThrows) {
    Object.defineProperty(win, "top", {
      get() {
        throw new Error("Blocked cross-origin frame access");
      },
    });
  } else {
    win.top = framed ? {} : win;
  }
  return {
    env: {
      dev: false,
      win,
      nav,
      storageProto: MockStorage.prototype,
    },
    win,
    nav,
    store,
  };
}

test("firewall blocks outbound network APIs, foreign storage keys, and clear()", () => {
  const { env, win, nav } = createMockEnv();
  const status = applyFirewallToEnvironment(env);
  assert.equal(status.active, true);
  assert.equal(status.mode, "active");
  assert.equal(status.reason, "Active");

  for (const action of [
    () => win.fetch("https://example.com"),
    () => new win.XMLHttpRequest(),
    () => new win.WebSocket("wss://example.com"),
    () => new win.EventSource("https://example.com"),
    () => nav.sendBeacon("https://example.com"),
    () => win.open("https://example.com"),
    () => win.localStorage.setItem("foreign.key", "1"),
    () => win.localStorage.getItem("foreign.key"),
    () => win.localStorage.clear(),
  ]) {
    assert.throws(action, /Blocked by Snakebyte firewall/);
  }

  win.localStorage.setItem("bitarcade.snakebyte.v1.mode", '"hard"');
  assert.equal(win.localStorage.getItem("bitarcade.snakebyte.v1.mode"), '"hard"');
  win.localStorage.removeItem("bitarcade.snakebyte.v1.mode");
  assert.equal(win.localStorage.getItem("bitarcade.snakebyte.v1.mode"), null);
});

test("firewall still installs network/storage guards and denies storage when framed or over cleartext HTTP", () => {
  for (const scenario of [
    { framed: true, expectedReason: /Cross-origin framing restricted/ },
    { topThrows: true, expectedReason: /Cross-origin framing restricted/ },
    {
      protocol: "http:",
      hostname: "public.example.com",
      expectedReason: /Insecure transport restricted/,
    },
  ]) {
    const { env, win, nav } = createMockEnv(scenario);
    const status = applyFirewallToEnvironment(env);
    assert.equal(status.active, false);
    assert.equal(status.mode, "restricted");
    assert.match(status.reason, scenario.expectedReason);

    // Network and navigation guards must still be installed even when untrusted!
    assert.throws(
      () => win.fetch("https://example.com"),
      /Blocked by Snakebyte firewall: fetch/,
    );
    assert.throws(
      () => nav.sendBeacon("https://example.com"),
      /Blocked by Snakebyte firewall: sendBeacon/,
    );
    assert.throws(
      () => win.open("https://example.com"),
      /Blocked by Snakebyte firewall: window\.open/,
    );

    // Even allowlisted keys must be denied in untrusted framing/transport!
    assert.throws(
      () => win.localStorage.setItem("bitarcade.snakebyte.v1.mode", '"easy"'),
      /Blocked by Snakebyte firewall: (?:frame-deny|secure-origin)/,
    );
    assert.throws(
      () => win.localStorage.getItem("bitarcade.snakebyte.v1.mode"),
      /Blocked by Snakebyte firewall: (?:frame-deny|secure-origin)/,
    );
  }
});

test("firewall permits localhost HTTP development", () => {
  const { env, win } = createMockEnv({ protocol: "http:", hostname: "127.0.0.1" });
  const status = applyFirewallToEnvironment(env);
  assert.equal(status.active, true);
  win.localStorage.setItem("bitarcade.snakebyte.v1.theme", '"light"');
  assert.equal(
    win.localStorage.getItem("bitarcade.snakebyte.v1.theme"),
    '"light"',
  );
});

test("firewall denies every outbound network call now that chat is local", () => {
  const { env, win } = createMockEnv();
  let allowed = 0;
  const originalFetch = (...args) => {
    allowed += 1;
    return Promise.resolve({ ok: true, args });
  };
  win.fetch = originalFetch;
  class OriginalEventSource {
    constructor(url) {
      this.url = url;
    }
    close() {}
  }
  win.EventSource = OriginalEventSource;

  const status = {
    active: false,
    mode: "off",
    blocked: 0,
    reason: "Not installed",
    rules: [],
  };
  applyFirewallToEnvironment(env, status);

  // Even the URL that used to be the chat exception is refused: the lobby is
  // stored in this browser, so the app has no reason to reach the network.
  for (const url of [
    "https://snakebyte-test-default-rtdb.firebaseio.com/rooms/lobby/messages.json",
    "https://evil.example/x",
    "http://127.0.0.1:4173/",
  ]) {
    assert.throws(() => win.fetch(url), /Blocked by Snakebyte firewall: fetch/, url);
  }
  assert.equal(allowed, 0);
  assert.ok(status.blocked >= 3);
  assert.throws(
    () => new win.EventSource("https://evil.example/rooms/lobby/messages.json"),
    /Blocked by Snakebyte firewall: EventSource/,
  );
  assert.throws(() => new win.WebSocket("wss://evil.example/socket"), /Blocked by Snakebyte firewall/);
});

test("firewall reports a deny-all network rule", () => {
  const { env } = createMockEnv();
  const status = applyFirewallToEnvironment(env);
  assert.ok(status.rules.includes("network-deny-all"));
  assert.equal(status.rules.includes("chat-origin-allow"), false);
});
