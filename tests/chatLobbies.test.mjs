import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

/**
 * The dock now hosts two lobbies, and the difference between them is a privacy
 * promise: one stays on the device, the other is public and needs an account.
 * Rendering the real component pins that distinction.
 */
const outFile = resolve("node_modules/.cache/chat-lobbies.cjs");
mkdirSync(resolve("node_modules/.cache"), { recursive: true });
buildSync({
  stdin: {
    contents: `
      export { ChatPanel } from "./src/components/ChatPanel";
      export { I18nProvider } from "./src/game/i18n";
      export { createElement } from "react";
      export { renderToStaticMarkup } from "react-dom/server";
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  outfile: outFile,
  bundle: true,
  format: "cjs",
  platform: "node",
  jsx: "automatic",
  loader: { ".css": "empty" },
  define: { "import.meta.env.DEV": "false" },
  logLevel: "silent",
});

const { ChatPanel, I18nProvider, createElement: h, renderToStaticMarkup } =
  await import(pathToFileURL(outFile).href);

const render = (over = {}) =>
  renderToStaticMarkup(
    h(
      I18nProvider,
      { language: "en", setLanguage: () => {} },
      h(ChatPanel, {
        collapsed: false,
        onToggleCollapsed: () => {},
        messages: [],
        status: { state: "local" },
        nickname: "Alice",
        onNickname: () => {},
        share: null,
        onShared: () => {},
        room: "device",
        onRoom: () => {},
        worldMessages: [],
        worldStatus: { state: "signed-out" },
        onWorldSend: () => {},
        onOpenAccount: () => {},
        ...over,
      }),
    ),
  );

test("both lobbies are offered", () => {
  const html = render();
  assert.match(html, /data-testid="chat-lobby-device"/);
  assert.match(html, /data-testid="chat-lobby-world"/);
  assert.match(html, /role="tablist"/, "the switcher is announced as tabs");
  assert.match(html, /aria-selected="true"[^>]*/, "one lobby is always selected");
});

test("the device lobby never prompts for an account", () => {
  const html = render({ room: "device" });
  assert.doesNotMatch(
    html,
    /Sign in to chat with everyone/,
    "local chat must stay available without signing in",
  );
  assert.match(html, /data-room="device"/);
});

test("the world lobby explains itself and offers a sign-in path", () => {
  const html = render({ room: "world", worldStatus: { state: "signed-out" } });
  assert.match(html, /Sign in to chat with everyone/);
  assert.match(html, /data-testid="chat-open-account"/);
  assert.match(html, /data-room="world"/);
});

test("a signed-in world lobby shows live status and no sign-in prompt", () => {
  const html = render({ room: "world", worldStatus: { state: "live" } });
  assert.match(html, /Live/);
  assert.doesNotMatch(html, /Sign in to chat with everyone/);
  assert.match(html, /The world lobby is quiet/, "empty state is specific to the room");
});

test("world messages render in the world lobby, device messages in the device one", () => {
  const worldMessage = { id: "remote-9", kind: "text", nick: "Bea", text: "hi from NYC", sentAt: 1 };
  const deviceMessage = { id: "local-1", kind: "text", nick: "Alice", text: "only here", sentAt: 1 };

  const world = render({
    room: "world",
    worldStatus: { state: "live" },
    worldMessages: [worldMessage],
    messages: [deviceMessage],
  });
  assert.match(world, /hi from NYC/);
  assert.doesNotMatch(world, /only here/, "device messages must not leak into the world lobby");

  const device = render({ room: "device", messages: [deviceMessage], worldMessages: [worldMessage] });
  assert.match(device, /only here/);
  assert.doesNotMatch(device, /hi from NYC/);
});

test("a reconnecting lobby says so instead of pretending to be live", () => {
  const html = render({
    room: "world",
    worldStatus: { state: "offline", message: "Reconnecting…" },
  });
  assert.match(html, /Reconnecting/);
});
