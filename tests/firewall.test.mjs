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

/**
 * Accounts are the one sanctioned network path. These tests pin the allowlist
 * from both sides: the exact origin must work, and every near-miss must not.
 */
const ACCOUNT_ORIGIN = "https://lubgxdkteahfdyexxmph.supabase.co";

function fetchEnv() {
  const calls = [];
  const { env, win } = createMockEnv();
  win.fetch = (input, init) => {
    calls.push({ input, init });
    return Promise.resolve({ ok: true, input });
  };
  return { env, win, calls };
}

test("firewall forwards fetch to the accounts origin only", () => {
  const { env, win, calls } = fetchEnv();
  applyFirewallToEnvironment(env);

  for (const target of [
    `${ACCOUNT_ORIGIN}/auth/v1/token`,
    `${ACCOUNT_ORIGIN}/rest/v1/snakebyte_profiles?select=*`,
    new URL(`${ACCOUNT_ORIGIN}/rest/v1/snakebyte_profiles`),
    { url: `${ACCOUNT_ORIGIN}/rest/v1/snakebyte_profiles` },
  ]) {
    assert.doesNotThrow(() => win.fetch(target), `allowed: ${target}`);
  }
  assert.equal(calls.length, 4, "every allowed call reached the real fetch");

  // The original arguments are passed through untouched.
  const request = {
    method: "POST",
    headers: { apikey: "public-key" },
    body: JSON.stringify({ hello: "world" }),
  };
  win.fetch(`${ACCOUNT_ORIGIN}/rest/v1/rpc/ping`, request);
  assert.deepEqual(calls.at(-1).init, request);
});

test("firewall still blocks every fetch that only looks like the accounts origin", () => {
  const { env, win, calls } = fetchEnv();
  applyFirewallToEnvironment(env);

  const rejected = [
    // Different origin entirely.
    "https://evil.example/",
    `https://evil.example/?${ACCOUNT_ORIGIN}`,
    // Lookalike hosts and subdomain tricks.
    "https://lubgxdkteahfdyexxmph.supabase.co.evil.example/",
    "https://lubgxdkteahfdyexxmph.supabase.co.evil.example",
    "https://evil-lubgxdkteahfdyexxmph.supabase.co/",
    "https://sub.lubgxdkteahfdyexxmph.supabase.co/",
    // Same host, wrong transport or port.
    "http://lubgxdkteahfdyexxmph.supabase.co/",
    "https://lubgxdkteahfdyexxmph.supabase.co:8443/",
    // Credentials smuggled into the authority.
    "https://user:pass@lubgxdkteahfdyexxmph.supabase.co/",
    "https://evil.example@lubgxdkteahfdyexxmph.supabase.co.evil.example/",
    // Non-https schemes the app never needs.
    "wss://lubgxdkteahfdyexxmph.supabase.co/",
    "ftp://lubgxdkteahfdyexxmph.supabase.co/",
    // Unresolvable input must fail closed, not throw and not pass.
    "",
    null,
    undefined,
    42,
    {},
    { notAUrl: true },
  ];

  for (const target of rejected) {
    assert.throws(
      () => win.fetch(target),
      /Blocked by Snakebyte firewall/,
      `must block: ${String(target)}`,
    );
  }
  assert.equal(calls.length, 0, "nothing reached the real fetch");
});

test("firewall still blocks the other network APIs outright", () => {
  const { env, win, nav } = createMockEnv();
  applyFirewallToEnvironment(env);

  for (const action of [
    () => new win.XMLHttpRequest(),
    () => new win.EventSource(`${ACCOUNT_ORIGIN}/realtime/v1`),
    () => nav.sendBeacon(`${ACCOUNT_ORIGIN}/analytics`),
    () => win.open(`${ACCOUNT_ORIGIN}/`),
  ]) {
    assert.throws(action, /Blocked by Snakebyte firewall/);
  }

  // A socket is permitted to the approved host only, matching connect-src.
  for (const other of [
    "wss://evil.example",
    "wss://lubgxdkteahfdyexxmph.supabase.co.evil.example",
    "ws://lubgxdkteahfdyexxmph.supabase.co",
  ]) {
    assert.throws(() => new win.WebSocket(other), /Blocked by Snakebyte firewall/,
      `socket must be refused: ${other}`);
  }
});

test("the allowlist counts blocked attempts so the status stays honest", () => {
  const { env, win } = fetchEnv();
  const status = applyFirewallToEnvironment(env);

  assert.throws(() => win.fetch("https://evil.example/"), /Blocked by Snakebyte/);
  assert.throws(() => win.fetch("https://evil.example/"), /Blocked by Snakebyte/);
  assert.equal(status.blocked, 2);
  assert.ok(status.rules.includes("accounts-allowlist"), "rule is advertised");
});
