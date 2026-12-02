import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

/**
 * `AccountPanel` is rendered with the real React server renderer, so these tests
 * exercise the component the browser actually mounts rather than a copy of its
 * markup. The panel owns the only credential fields in the app, so its shape is
 * worth pinning: a wrong `type` or a missing `autoComplete` is a real defect.
 */
const outFile = join("node_modules", ".cache", "snakebyte-accountpanel.cjs");
mkdirSync(dirname(outFile), { recursive: true });
buildSync({
  stdin: {
    contents: `
      export { AccountPanel } from "./src/components/AccountPanel";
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

// Written to disk rather than imported from a data URL: React must resolve
// through this repo's node_modules, and `react-dom/server` needs Node built-ins.
const { AccountPanel, createElement, renderToStaticMarkup } = await import(
  pathToFileURL(resolve(outFile)).href
);

const render = (props) =>
  renderToStaticMarkup(
    createElement(AccountPanel, {
      email: null,
      status: "signed-out",
      message: null,
      onSignIn: () => {},
      onSignOut: () => {},
      ...props,
    }),
  );

test("the signed-out panel shows a labelled email and password form", () => {
  const html = render({});

  assert.match(html, /<form/, "credentials are submitted by a real form");
  assert.match(html, /type="email"/, "email inputs get mobile keyboards");
  assert.match(html, /autocomplete="email"/i);
  assert.match(html, /type="password"/, "the password is masked by default");
  assert.match(html, /autocomplete="current-password"/i);

  // Every input has a real label, not just a placeholder.
  for (const id of ["account-email", "account-password"]) {
    assert.match(
      html,
      new RegExp(`for="${id}"`),
      `${id} must have a visible label`,
    );
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /data-testid="account-submit"/);
});

test("the signed-out panel never asks for an account", () => {
  const html = render({});
  assert.match(
    html,
    /Play offline without an account/,
    "guest play must be advertised as the default",
  );
  assert.doesNotMatch(html, /type="hidden"/, "no hidden credential fields");
});

test("an existing session shows the email instead of the form", () => {
  const html = render({ email: "player@example.com", status: "synced" });

  assert.doesNotMatch(html, /type="password"/, "the form is gone once signed in");
  assert.match(html, /player@example\.com/);
  assert.match(html, /Synced/);
  assert.match(html, /data-testid="account-sign-out"/);
  assert.match(html, /Progress syncs to every device/);
});

test("each sync state is labelled for the player", () => {
  const cases = [
    ["synced", /Synced/],
    ["syncing", /Syncing/],
    ["error", /Sync stopped/],
    ["signed-out", /Not synced/],
  ];
  for (const [status, expected] of cases) {
    const html = render({ email: "a@b.co", status });
    assert.match(html, expected, `status ${status} must be visible`);
    assert.match(
      html,
      new RegExp(`status-${status}`),
      `status ${status} is exposed as a hook for the dot colour`,
    );
  }
});

test("errors are announced to assistive technology", () => {
  const html = render({ status: "error", message: "Wrong email or password." });
  assert.match(html, /role="status"/, "status changes must be announced");
  assert.match(html, /Wrong email or password\./);
});

test("the panel is quiet while a request is in flight", () => {
  for (const status of ["signing-in", "syncing"]) {
    const html = render({ status, email: "a@b.co" });
    assert.match(html, /disabled/, `the sign-out button locks during ${status}`);
  }
  const form = render({ status: "signing-in" });
  assert.match(form, /Signing in/);
});

/**
 * Guards the one thing a screenshot would catch and a snapshot would not: the
 * panel must never render an email or password back as plain text in the form.
 */
test("credentials are never echoed into the markup", () => {
  const html = render({});
  assert.doesNotMatch(html, /value="[^"]+"/, "the form starts empty");
});
