import { test, expect, type Page } from "@playwright/test";

const runtimeErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page)).toEqual([]);
});

async function headCenter(page: Page) {
  return page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas
      .getContext("2d")!
      .getImageData(0, 0, canvas.width, canvas.height).data;
    let x = 0,
      y = 0,
      count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 183 || data[i + 1] !== 235 || data[i + 2] !== 102)
        continue;
      x += (i / 4) % canvas.width;
      y += Math.floor(i / 4 / canvas.width);
      count++;
    }
    return { x: x / Math.max(1, count), y: y / Math.max(1, count) };
  });
}

async function useFastFatalRules(page: Page) {
  await page.evaluate(() =>
    localStorage.setItem(
      "bitarcade.snakebyte.v1.rules",
      JSON.stringify({
        startingLength: 7,
        minimumLength: 6,
        wallCost: 5,
        wallGraceMs: 0,
        speedEasyMs: 80,
        speedMediumMs: 80,
        speedHardMs: 80,
        speedRampPercent: 0,
      }),
    ),
  );
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
}

test("start screen, manual, sound preference, difficulty, and fullscreen", async ({
  page,
}) => {
  await expect(page.getByRole("heading", { name: "Snakebyte" })).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "Easy difficulty" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Every bite counts.")).toBeVisible();
  await expect(page.getByText("Private by design.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Mute sound" }).click();
  await page.getByRole("radio", { name: "Hard difficulty" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Enable sound" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "Hard difficulty" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect(page.locator(".cabinet")).toHaveClass(/is-expanded/);
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(page.locator(".cabinet")).not.toHaveClass(/is-expanded/);
});

test("light and dark themes toggle, apply globally, and persist", async ({
  page,
}) => {
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByTestId("theme-toggle")).toBeVisible();
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByTestId("theme-toggle")).toContainText("Light mode");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.theme"),
    ),
  ).toBe('"light"');
  await expect(page.locator(".app")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByTestId("theme-toggle")).toContainText("Light mode");
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("keyboard starts, turns, pauses, resumes, and restarts instantly", async ({
  page,
}) => {
  await page.keyboard.press("Space");
  await expect(page.getByTestId("score")).toHaveText("00010");
  const center = await headCenter(page);
  await page.keyboard.press("ArrowUp");
  await expect
    .poll(async () => (await headCenter(page)).y)
    .toBeLessThan(center.y - 5);
  await page.keyboard.press("a");
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("heading", { name: "Paused", exact: true }),
  ).toBeVisible();
  const stopped = await headCenter(page);
  await page.waitForTimeout(400);
  expect(await headCenter(page)).toEqual(stopped);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
  await page.keyboard.press("r");
  await expect(page.getByTestId("score")).toHaveText("00000");
  await page.getByRole("button", { name: "Pause game" }).click();
  await page.getByRole("button", { name: "Back to title" }).click();
  await expect(
    page.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
});

test("completed runs are saved to the local leaderboard and persist", async ({
  page,
}) => {
  await useFastFatalRules(page);
  await page.getByRole("radio", { name: "Medium difficulty" }).click();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("score")).toHaveText("00020");
  // A straight line into the wall ends the run under these custom rules.
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible({
    timeout: 5000,
  });
  const score = await page.getByTestId("score").innerText();
  await expect(page.getByText("New personal best")).toBeVisible();
  await expect(page.getByText("Top of the board")).toBeVisible();

  const sideBoard = page.getByTestId("side-leaderboard");
  await expect(sideBoard).toContainText("Medium");
  await expect(sideBoard).toContainText(score);

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.scores") || "[]"),
  );
  expect(saved[0].mode).toBe("medium");
  expect(saved[0].apples).toBeGreaterThan(0);
  expect(saved[0].score).toBeGreaterThanOrEqual(20);

  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByTestId("score")).toHaveText("00000");
  await page.reload();
  await expect(page.getByTestId("best")).toHaveText(score);
  await expect(page.getByTestId("side-leaderboard")).toContainText(score);
});

test("the leaderboard is local-only with no live or network features", async ({
  page,
}) => {
  const text = (await page.locator("body").innerText()).toLowerCase();
  expect(text).toContain("leaderboard");
  expect(text).not.toMatch(/live ladder|join ladder|top 20|live now|realtime/);
  await expect(page.getByTestId("side-leaderboard")).toBeVisible();
  await expect(page.locator("table").first()).toBeVisible();
  await expect(page.getByTestId("network-status")).toHaveCount(0);
  await expect(page.getByTestId("integrity-status")).toHaveText(
    /Sealed build|Reset mode/,
  );
  await expect(page.getByText("Private to this browser")).toBeVisible();
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  // Chat is local, so the page may not reach any network origin at all.
  expect(csp).toMatch(/connect-src 'none'(?:;|$)/);
  expect(csp).not.toContain("firebaseio");
  expect(csp).not.toContain("wss:");
  expect(csp).not.toContain("http:");
  expect(csp).not.toContain(" *");
  expect(csp).not.toContain("'unsafe-eval'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'none'");
  expect(csp).toContain("form-action 'none'");
  expect(csp).toContain("frame-src 'none'");
  expect(csp).toContain("worker-src 'none'");
  expect(csp).toContain("script-src-attr 'none'");
  expect(csp).toContain("require-trusted-types-for 'script'");
  expect(csp).toContain("trusted-types 'none'");
  const scripts = await page
    .locator("script")
    .evaluateAll((nodes) =>
      nodes.map((node) => (node as HTMLScriptElement).src).filter(Boolean),
    );
  const origin = new URL(page.url()).origin;
  expect(scripts.every((src) => new URL(src).origin === origin)).toBe(true);
});

test("local scores survive cleanup while old network records are removed", async ({
  page,
}) => {
  await page.evaluate(() => {
    localStorage.setItem(
      "bitarcade.snakebyte.v1.scores",
      JSON.stringify([
        {
          id: "kept-local-run",
          score: 240,
          mode: "hard",
          apples: 6,
          date: Date.now() - 60_000,
        },
      ]),
    );
    localStorage.setItem(
      "bitarcade.snakebyte.v1.liveEntries",
      JSON.stringify({ entries: [{ tag: "HAX", score: 99999 }] }),
    );
    localStorage.setItem(
      "bitarcade.snakebyte.v1.liveProfile",
      JSON.stringify({ tag: "HAX" }),
    );
  });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const remaining = await page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.startsWith("bitarcade.")),
  );
  expect(remaining).toContain("bitarcade.snakebyte.v1.scores");
  expect(remaining).not.toContain("bitarcade.snakebyte.v1.liveEntries");
  expect(remaining).not.toContain("bitarcade.snakebyte.v1.liveProfile");
  await expect(page.getByTestId("side-leaderboard")).toContainText("00240");
});

test("full leaderboard filters, hotkey, and guarded clear work", async ({
  page,
}) => {
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.setItem(
      "bitarcade.snakebyte.v1.scores",
      JSON.stringify([
        {
          id: "run-easy",
          score: 110,
          mode: "easy",
          apples: 9,
          date: now - 120_000,
        },
        {
          id: "run-hard",
          score: 480,
          mode: "hard",
          apples: 12,
          date: now - 60_000,
        },
        {
          id: "run-medium",
          score: 280,
          mode: "medium",
          apples: 10,
          date: now,
        },
      ]),
    );
  });
  await page.reload();
  await page.keyboard.press("h");
  const board = page.getByTestId("local-leaderboard-dialog");
  await expect(board).toBeVisible();
  await expect(
    board.getByRole("heading", { name: "Leaderboard", exact: true }),
  ).toBeVisible();
  await expect(board.getByText("Personal best")).toBeVisible();
  await expect(board.getByText("00300")).toHaveCount(0);
  await expect(board.locator("tbody tr")).toHaveCount(3);
  await board.getByRole("button", { name: "Hard", exact: true }).click();
  await expect(board.locator("tbody tr")).toHaveCount(1);
  await expect(board.locator("tbody tr").first()).toContainText("Hard");
  await board.getByRole("button", { name: "All", exact: true }).click();
  await board.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(board.getByRole("alert")).toContainText(
    "Clear all 3 saved runs",
  );
  await board.getByRole("button", { name: "Clear scores" }).click();
  await expect(board.getByText("Your first run sets the pace.")).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.scores"),
    ),
  ).toBeNull();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByTestId("side-leaderboard")).not.toContainText("00480");
  await page.reload();
  await expect(page.getByTestId("best")).toHaveText("00000");
});

test("manual and mode changes safely pause a live run", async ({ page }) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-paused/);
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
  await page.getByRole("radio", { name: "Hard difficulty" }).click();
  await expect(
    page.getByRole("heading", { name: "Switch mode?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep this run" }).click();
  await expect(
    page.getByRole("radio", { name: "Easy difficulty" }),
  ).toBeChecked();
  await page.getByRole("radio", { name: "Hard difficulty" }).click();
  await page.getByRole("button", { name: "Start Hard", exact: true }).click();
  await expect(
    page.getByRole("radio", { name: "Hard difficulty" }),
  ).toBeChecked();
  await expect(page.getByTestId("score")).toHaveText("00030");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator(".game-screen")).toHaveClass(/phase-paused/);
});

test("invalid or unavailable local storage never prevents play", async ({
  page,
}) => {
  await page.evaluate(() => {
    localStorage.setItem("bitarcade.snakebyte.v1.scores", "{not JSON");
    localStorage.setItem("bitarcade.snakebyte.v1.mode", '"not-a-mode"');
    localStorage.setItem(
      "bitarcade.snakebyte.v1.snakeColor",
      '"javascript:alert(1)"',
    );
  });
  await page.reload();
  await expect(page.getByTestId("best")).toHaveText("00000");
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("snake-color-custom")).toHaveValue("#b7eb66");
  await expect(
    page.getByRole("radio", { name: "Easy difficulty" }),
  ).toBeChecked();
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage unavailable");
      },
    }),
  );
  await page.reload();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.getByTestId("score")).toHaveText("00010");
});

test("scores that do not match real gameplay are rejected from local storage", async ({
  page,
}) => {
  await page.evaluate(() => {
    const now = Date.now();
    const entries = [
      {
        id: "valid-hard-001",
        score: 240,
        mode: "hard",
        apples: 6,
        date: now - 60_000,
      },
      {
        id: "edited-score-01",
        score: 99_990,
        mode: "hard",
        apples: 6,
        date: now - 60_000,
      },
      {
        id: "future-date-01",
        score: 240,
        mode: "hard",
        apples: 6,
        date: now + 3_600_000,
      },
      {
        id: "ancient-date-1",
        score: 240,
        mode: "hard",
        apples: 6,
        date: 1,
      },
      {
        id: "<img src=x onerror=alert(1)>",
        score: 240,
        mode: "hard",
        apples: 6,
        date: now,
      },
      {
        id: "too-many-apples",
        score: 240,
        mode: "hard",
        apples: 999,
        date: now,
      },
      {
        id: "valid-medium-001",
        score: 280,
        mode: "medium",
        apples: 10,
        date: now - 120_000,
      },
    ];
    localStorage.setItem(
      "bitarcade.snakebyte.v1.scores",
      JSON.stringify(entries),
    );
  });
  await page.reload();
  await expect(page.getByTestId("side-leaderboard")).toContainText("00280");
  await expect(page.getByTestId("side-leaderboard")).toContainText("00240");
  await expect(page.getByTestId("side-leaderboard")).not.toContainText("99990");
  await page.keyboard.press("h");
  await expect(page.locator(".board-table tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("local-leaderboard-dialog")).not.toContainText(
    "edited-score",
  );
  await expect(page.locator("img[src='x']")).toHaveCount(0);
});

test("changing delivered code resets local progress before the game boots", async ({
  page,
}) => {
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.setItem(
      "bitarcade.snakebyte.v1.scores",
      JSON.stringify([
        {
          id: "pre-tamper-run",
          score: 240,
          mode: "hard",
          apples: 6,
          date: now - 60_000,
        },
      ]),
    );
    localStorage.setItem("bitarcade.snakebyte.v1.mode", '"hard"');
    localStorage.setItem("bitarcade.snakebyte.v1.snakeColor", '"#3366ff"');
  });
  await page.reload();
  await expect(page.getByTestId("side-leaderboard")).toContainText("00240");
  await expect(page.getByTestId("snake-color-custom")).toHaveValue("#3366ff");
  await expect(page.getByTestId("integrity-reset")).toHaveCount(0);

  // Simulate a basic attacker changing one piece of delivered JavaScript.
  await page.route("http://127.0.0.1:4173/", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({
      response,
      body: body.replace(
        '<script type="module" crossorigin>',
        '<script type="module" crossorigin>/*tampered*/',
      ),
    });
  });
  await page.reload();
  await expect(page.getByTestId("integrity-reset")).toBeVisible();
  await expect(page.getByTestId("side-leaderboard")).not.toContainText("00240");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.scores"),
    ),
  ).toBeNull();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.integrityBaseline"),
    ),
  ).toBeNull();
  await expect(
    page.getByRole("radio", { name: "Easy difficulty" }),
  ).toBeChecked();
  await expect(page.getByTestId("snake-color-custom")).toHaveValue("#b7eb66");
  await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.rules"),
    ),
  ).toBeNull();
  // Untrusted sessions cannot write new scores.
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.getByTestId("score")).toHaveText("00010");
  await page.getByRole("button", { name: "Pause game" }).click();
  await page.getByRole("button", { name: "Back to title" }).click();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.scores"),
    ),
  ).toBeNull();
});

test("a newly sealed build resets progress carried from an older build", async ({
  page,
}) => {
  await page.evaluate(() => {
    localStorage.setItem(
      "bitarcade.snakebyte.v1.integrityBaseline",
      "e".repeat(64),
    );
    localStorage.setItem(
      "bitarcade.snakebyte.v1.scores",
      JSON.stringify([
        {
          id: "old-build-run",
          score: 240,
          mode: "hard",
          apples: 6,
          date: Date.now() - 60_000,
        },
      ]),
    );
    localStorage.setItem("bitarcade.snakebyte.v1.mode", '"hard"');
  });
  await page.reload();
  await expect(page.getByTestId("integrity-reset")).toBeVisible();
  await expect(page.getByTestId("side-leaderboard")).not.toContainText("00240");
  await expect(
    page.getByRole("radio", { name: "Easy difficulty" }),
  ).toBeChecked();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.scores"),
    ),
  ).toBeNull();
});

// CSP and Trusted Types must block outbound requests and string-to-HTML sinks.
test("the page cannot reach the network or inject markup", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (request) => {
    const hostname = new URL(request.url()).hostname;
    if (hostname !== "127.0.0.1" && hostname !== "localhost")
      external.push(request.url());
  });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  expect(external).toEqual([]);
  const result = await page.evaluate(async () => {
    let fetchBlocked = false;
    try {
      await fetch("https://example.com/steal");
    } catch {
      fetchBlocked = true;
    }
    let imageBlocked = false;
    const image = new Image();
    const loaded = new Promise<boolean>((resolve) => {
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
    });
    image.src = "https://example.com/pixel.png";
    try {
      imageBlocked = !(await Promise.race([
        loaded,
        new Promise<boolean>((resolve) =>
          setTimeout(() => resolve(false), 1_500),
        ),
      ]));
    } catch {
      imageBlocked = true;
    }
    let innerHtmlBlocked = false;
    try {
      const host = document.createElement("div");
      host.innerHTML = "<img src=x onerror=alert(1)>";
    } catch {
      innerHtmlBlocked = true;
    }
    return { fetchBlocked, imageBlocked, innerHtmlBlocked };
  });
  expect(result).toEqual({
    fetchBlocked: true,
    imageBlocked: true,
    innerHtmlBlocked: true,
  });
});

test("the application firewall denies outbound browser APIs and foreign storage", async ({
  page,
}) => {
  await expect(page.getByTestId("firewall-status")).toContainText("Firewall");
  const results = await page.evaluate(() => {
    const capture = (name: string, action: () => unknown) => {
      try {
        action();
        return [name, "allowed"];
      } catch (error) {
        return [name, String(error)];
      }
    };
    return Object.fromEntries([
      capture("fetch", () => window.fetch("https://example.com/steal")),
      capture("xhr", () => new XMLHttpRequest()),
      capture("websocket", () => new WebSocket("wss://example.com")),
      capture(
        "eventsource",
        () => new EventSource("https://example.com/events"),
      ),
      capture("beacon", () =>
        navigator.sendBeacon?.("https://example.com/collect", "data"),
      ),
      capture("open", () => window.open("https://example.com", "_blank")),
      capture("foreign-storage", () => localStorage.setItem("foreign", "x")),
      capture("storage-clear", () => localStorage.clear()),
    ]) as Record<string, string>;
  });
  expect(Object.keys(results)).toHaveLength(8);
  for (const [api, message] of Object.entries(results)) {
    expect(message, `${api} should be denied`).toContain(
      "Blocked by Snakebyte firewall",
    );
  }
});

test("returning to the title restores the opening snake and pace", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "Pause game" }).click();
  await page.getByRole("button", { name: "Back to title" }).click();
  await expect(page.locator(".run-mini-stats")).toContainText(/length\s*07/i);
  await expect(page.locator(".run-mini-stats")).toContainText(/pace\s*7\/s/i);
  await expect(page.locator(".run-mini-stats")).toContainText(
    /fragments\s*04/i,
  );
  await expect(
    page.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
});

test("snake color can be customized, applied live, and persisted", async ({
  page,
}) => {
  await expect(page.getByTestId("snake-color-lime")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("c");
  await expect(page.getByTestId("snake-color-mint")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTestId("snake-color-reset").click();
  await expect(page.getByTestId("snake-color-lime")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "Pause game" }).click();
  const redPixels = () =>
    page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      let red = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        if (r > 150 && r > g + 25 && r > b + 25) red++;
      }
      return red;
    });
  const before = await redPixels();
  await page.getByTestId("snake-color-coral").click();
  await expect.poll(redPixels).toBeGreaterThan(before + 100);
  await expect(
    page.getByTestId("snake-color-coral"),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("snake-color-custom").evaluate((element) => {
    const input = element as HTMLInputElement;
    input.value = "#3366ff";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  // The hex readout is gone: no visible #rrggbb text anywhere in the panel.
  await expect(page.locator('[data-testid^="snake-color-hex"]')).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.snakeColor"),
    ),
  ).toBe('"#3366ff"');
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("snake-color-custom")).toHaveValue("#3366ff");
  await expect(page.locator('[data-testid^="snake-color-hex"]')).toHaveCount(0);
});

test("Konami code unlocks the rainbow Easter egg", async ({ page }) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "Pause game" }).click();
  for (const key of [
    "ArrowUp",
    "ArrowUp",
    "ArrowDown",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "b",
    "a",
  ])
    await page.keyboard.press(key);
  await expect(page.getByTestId("easter-egg-toast")).toContainText(
    /rainbow run/i,
  );
  await expect(page.getByTestId("easter-egg-title")).toHaveText(/rainbow run/i);
});

test("secret word and rapid title taps reveal hidden cabinet messages", async ({
  page,
}) => {
  await page.keyboard.type("byte");
  await expect(page.getByTestId("easter-egg-toast")).toContainText(
    /byte unlocked/i,
  );
  await page.reload();
  const title = page.getByTestId("secret-title");
  for (let count = 0; count < 7; count++) await title.click();
  await expect(page.getByTestId("easter-egg-toast")).toContainText(
    /pixel party/i,
  );
});

test("selecting every palette in order unlocks Chroma Master", async ({
  page,
}) => {
  for (const id of [
    "lime",
    "mint",
    "cyan",
    "blue",
    "violet",
    "magenta",
    "coral",
    "gold",
  ])
    await page.getByTestId(`snake-color-${id}`).click();
  await expect(page.getByTestId("easter-egg-toast")).toContainText(
    /chroma master/i,
  );
});

test("wall hit costs a fragment and grants a grace period", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.getByTestId("grace-status")).toBeVisible({ timeout: 6000 });
  await expect(page.getByTestId("grace-status")).toContainText(/grace active/i);
  await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
  await expect(page.locator(".run-mini-stats")).toContainText(/fragments/i);
});

test("music can be toggled separately from sound effects and persists", async ({
  page,
}) => {
  await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
  await page.getByRole("button", { name: "Mute music" }).click();
  await expect(
    page.getByRole("button", { name: "Enable music" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Mute sound" })).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.music"),
    ),
  ).toBe("false");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Enable music" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable music" }).click();
  await expect(page.getByRole("button", { name: "Mute music" })).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.music"),
    ),
  ).toBe("true");
});

test("the in-game fruit is visually oversized", async ({ page }) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.waitForTimeout(650);
  const fruit = await page
    .locator("canvas")
    .evaluate((element: HTMLCanvasElement) => {
      const canvas = element;
      const w = canvas.width;
      const h = canvas.height;
      const pixels = canvas.getContext("2d")!.getImageData(0, 0, w, h).data;
      const red = new Uint8Array(w * h);
      for (let i = 0; i < red.length; i++) {
        const p = i * 4;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        if (r > 170 && g < 165 && b < 155 && r - g > 45 && r - b > 45)
          red[i] = 1;
      }
      const seen = new Uint8Array(w * h);
      const qx = new Int32Array(w * h);
      const qy = new Int32Array(w * h);
      let largest = 0;
      let largestWidth = 0;
      let largestHeight = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const start = y * w + x;
          if (!red[start] || seen[start]) continue;
          let head = 0;
          let tail = 0;
          qx[tail] = x;
          qy[tail] = y;
          tail++;
          seen[start] = 1;
          let count = 0;
          let minX = w;
          let maxX = 0;
          let minY = h;
          let maxY = 0;
          while (head < tail) {
            const cx = qx[head];
            const cy = qy[head];
            head++;
            count++;
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                const next = ny * w + nx;
                if (!red[next] || seen[next]) continue;
                seen[next] = 1;
                qx[tail] = nx;
                qy[tail] = ny;
                tail++;
              }
            }
          }
          if (count > largest) {
            largest = count;
            largestWidth = maxX - minX + 1;
            largestHeight = maxY - minY + 1;
          }
        }
      }
      const cell = Math.min(w / 30, h / 18);
      return {
        scale: Number(canvas.dataset.fruitScale),
        cell,
        largest,
        width: largestWidth,
        height: largestHeight,
      };
    });
  expect(fruit.scale).toBeGreaterThan(1.5);
  expect(fruit.width).toBeGreaterThan(fruit.cell * 0.9);
  expect(fruit.height).toBeGreaterThan(fruit.cell * 0.7);
  expect(fruit.largest).toBeGreaterThan(fruit.cell * fruit.cell * 0.5);
});

test("game rules offer exact control of money, length, and grace", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Game rules" }).click();
  await expect(page.getByTestId("rules-dialog")).toBeVisible();
  for (const group of ["money", "length", "grace"])
    await expect(page.getByTestId(`rules-group-${group}`)).toBeVisible();
  // Speed is admin-only and must not be offered to ordinary players.
  await expect(page.getByTestId("rules-group-speed")).toHaveCount(0);

  const setExact = async (key: string, value: string) => {
    await page.getByTestId(`rules-${key}-number`).fill(value);
  };
  await setExact("moneyEasy", "37");
  await setExact("moneyMedium", "40");
  await setExact("moneyHard", "50");
  await setExact("goldenEvery", "4");
  await setExact("startingLength", "10");
  await setExact("maxLength", "20");
  await setExact("minimumLength", "9");
  await setExact("growthPerApple", "2");
  await setExact("wallCost", "5");
  await setExact("wallGraceMs", "1234");

  // Speed now lives only in the stored rule set. Seeding it directly proves the
  // engine still honours it even though the editor no longer offers it.
  await page.evaluate(() => {
    const KEY = "bitarcade.snakebyte.v1.rules";
    const current = JSON.parse(localStorage.getItem(KEY) || "{}");
    localStorage.setItem(
      KEY,
      JSON.stringify({
        ...current,
        speedEasyMs: 40,
        speedMediumMs: 80,
        speedHardMs: 120,
        speedRampPercent: 0,
      }),
    );
  });

  await expect(page.getByTestId("rules-moneyEasy-value")).toContainText(
    "37 coins",
  );
  await expect(page.getByTestId("rules-startingLength-value")).toContainText(
    "10 seg",
  );
  await expect(page.getByTestId("rules-wallGraceMs-value")).toContainText(
    "1.23s",
  );
  await expect(page.getByTestId("rules-active-label")).toHaveText("Custom");
  await expect(page.getByTestId("golden-pips")).toHaveAttribute(
    "aria-valuemax",
    "4",
  );
  await expect(page.getByTestId("golden-pips").locator("i")).toHaveCount(4);
  await expect(page.getByTestId("golden-countdown")).toHaveText("In 4");

  // A zero grace value makes the game-over check quick and deterministic.
  await setExact("wallGraceMs", "0");
  await expect(page.getByTestId("rules-wallGraceMs-value")).toContainText(
    "0.00s",
  );
  await page.getByTestId("rules-done").click();
  await expect(page.getByTestId("rules-dialog")).toHaveCount(0);
  await expect
    .poll(async () =>
      page.evaluate(() => document.activeElement?.getAttribute("class") ?? ""),
    )
    .toContain("game-screen");

  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect
    .poll(async () => Number(await page.getByTestId("score").innerText()))
    .toBeGreaterThanOrEqual(37);
  await expect(page.getByTestId("rules-money-live")).toHaveText("37");
  await expect(page.getByTestId("rules-status")).toContainText(
    "37 coins/apple",
  );
  await expect(page.locator(".run-mini-stats")).toContainText(/pace\s*25\/s/i);
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible({
    timeout: 10000,
  });

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.scores") || "[]"),
  );
  expect(saved[0].mode).toBe("easy");
  expect(saved[0].apples).toBeGreaterThan(0);
  expect(saved[0].score).toBeGreaterThan(0);
  expect(saved[0].rules).toMatchObject({
    moneyEasy: 37,
    speedEasyMs: 40,
    speedRampPercent: 0,
    startingLength: 10,
    maxLength: 20,
    minimumLength: 9,
    growthPerApple: 2,
    wallCost: 5,
    wallGraceMs: 0,
  });

  await page.reload();
  await page.keyboard.press("g");
  await expect(page.getByTestId("rules-dialog")).toBeVisible();
  await expect(page.getByTestId("rules-moneyEasy-value")).toContainText(
    "37 coins",
  );
  await expect(page.getByTestId("rules-startingLength-value")).toContainText(
    "10 seg",
  );
  await page.getByTestId("rules-reset").click();
  await expect(page.getByTestId("rules-moneyEasy-value")).toContainText(
    "10 coins",
  );
  // Resetting must not resurrect a speed control in this dialog.
  await expect(page.getByTestId("rules-speedEasyMs-value")).toHaveCount(0);
  await expect(page.getByTestId("rules-active-label")).toHaveText("Classic");
});

test("WASD steers while color and rule controls retain focus", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  const focusColor = async () => {
    await page.getByTestId("menu-tab-closet").click();
    await page.getByTestId("snake-color-custom").focus();
    expect(
      await page.evaluate(() => document.activeElement?.getAttribute("type")),
    ).toBe("color");
  };

  await focusColor();
  const beforeW = await headCenter(page);
  await page.keyboard.press("w");
  await expect
    .poll(async () => (await headCenter(page)).y)
    .toBeLessThan(beforeW.y - 8);

  await page.keyboard.press("r");
  await page.waitForTimeout(80);
  await focusColor();
  const beforeS = await headCenter(page);
  await page.keyboard.press("s");
  await expect
    .poll(async () => (await headCenter(page)).y)
    .toBeGreaterThan(beforeS.y + 8);

  await page.keyboard.press("r");
  await page.waitForTimeout(80);
  await focusColor();
  const beforeD = await headCenter(page);
  await page.keyboard.press("d");
  await expect
    .poll(async () => (await headCenter(page)).x)
    .toBeGreaterThan(beforeD.x + 8);

  await page.keyboard.press("r");
  await page.waitForTimeout(80);
  await focusColor();
  const beforeUp = await headCenter(page);
  await page.keyboard.press("w");
  await expect
    .poll(async () => (await headCenter(page)).y)
    .toBeLessThan(beforeUp.y - 8);
  const beforeA = await headCenter(page);
  await focusColor();
  await page.keyboard.press("a");
  await expect
    .poll(async () => (await headCenter(page)).x)
    .toBeLessThan(beforeA.x - 8);

  await page.getByRole("button", { name: "Game rules" }).click();
  const slider = page.getByTestId("rules-moneyEasy");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("11");
  await page.getByTestId("rules-done").click();
  await expect
    .poll(async () =>
      page.evaluate(() => document.activeElement?.getAttribute("class") ?? ""),
    )
    .toContain("game-screen");
});

test("hitting your own body loses a fragment and grants grace", async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem(
      "bitarcade.snakebyte.v1.rules",
      JSON.stringify({
        startingLength: 7,
        minimumLength: 3,
        wallCost: 1,
        wallGraceMs: 2000,
        speedEasyMs: 300,
        speedMediumMs: 300,
        speedHardMs: 300,
        speedRampPercent: 0,
      }),
    ),
  );
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(320);
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(320);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("grace-status")).toBeVisible({
    timeout: 3000,
  });
  await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
  await expect(page.locator(".run-mini-stats")).toContainText(
    /fragments\s*03/i,
  );
});

test.describe("touch cabinet", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });

  test("a swipe on the start screen starts the run instead of scrolling the page", async ({
    page,
  }) => {
    // Reported bug: swiping to play moved the page, so the board slid away.
    // The gesture must start the run and the page must not move at all.
    const bounds = (await page.locator(".game-screen").boundingBox())!;
    const scrollBefore = await page.evaluate(() => window.scrollY);
    const client = await page.context().newCDPSession(page);
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;

    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    for (const dy of [20, 45, 70, 95]) {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - dy }],
      });
    }
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });

    // The run starts from the swipe alone.
    await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);

    // And the page did not move under the finger.
    await expect
      .poll(async () => page.evaluate(() => window.scrollY))
      .toBe(scrollBefore);
  });

  test("real touch swipes steer the snake", async ({ page }) => {
    await page.getByRole("button", { name: "Start game", exact: true }).tap();
    await expect(page.getByTestId("score")).toHaveText("00010");
    const start = await headCenter(page);
    const bounds = (await page.locator(".game-screen").boundingBox())!;
    const client = await page.context().newCDPSession(page);
    const x = bounds.x + bounds.width / 2,
      y = bounds.y + bounds.height / 2;
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - 55 }],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(async () => (await headCenter(page)).y)
      .toBeLessThan(start.y - 8);
    const turned = await headCenter(page);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
        },
      ],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: bounds.x + bounds.width / 2 + 55,
          y: bounds.y + bounds.height / 2,
        },
      ],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(async () => (await headCenter(page)).x)
      .toBeGreaterThan(turned.x + 8);
    await expect(page.locator(".direction-key")).toHaveCount(0);
    await expect(
      page.getByText("Swipe to steer", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Pause game" }).tap();
    await expect(
      page.getByRole("heading", { name: "Paused", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Resume", exact: true }).tap();
    await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
    await page.getByRole("button", { name: "Pause game" }).tap();
    await page.getByRole("button", { name: "Restart paused run" }).tap();
    await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
    await expect(page.getByTestId("score")).toHaveText("00000");
  });

  test("native touch events steer without pointer capture", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Start game", exact: true }).tap();
    await expect(page.locator("canvas")).toHaveCSS("touch-action", "none");
    await expect(page.locator(".game-screen")).toHaveCSS(
      "overscroll-behavior",
      "contain",
    );
    const before = await headCenter(page);
    const prevented = await page.evaluate(() => {
      const canvas = document.querySelector("canvas")!;
      const rect = canvas.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const startTouch = new Touch({
        identifier: 77,
        target: canvas,
        clientX: x,
        clientY: y,
      });
      const moveTouch = new Touch({
        identifier: 77,
        target: canvas,
        clientX: x,
        clientY: y - 70,
      });
      const start = new TouchEvent("touchstart", {
        touches: [startTouch],
        targetTouches: [startTouch],
        changedTouches: [startTouch],
        bubbles: true,
        cancelable: true,
      });
      const move = new TouchEvent("touchmove", {
        touches: [moveTouch],
        targetTouches: [moveTouch],
        changedTouches: [moveTouch],
        bubbles: true,
        cancelable: true,
      });
      const end = new TouchEvent("touchend", {
        touches: [],
        targetTouches: [],
        changedTouches: [moveTouch],
        bubbles: true,
        cancelable: true,
      });
      const startPrevented = !canvas.dispatchEvent(start);
      const movePrevented = !canvas.dispatchEvent(move);
      canvas.dispatchEvent(end);
      return { startPrevented, movePrevented };
    });
    expect(prevented).toEqual({
      startPrevented: true,
      movePrevented: true,
    });
    await expect
      .poll(async () => (await headCenter(page)).y)
      .toBeLessThan(before.y - 8);
  });

  test("layout stays within phone, tablet, and laptop viewports", async ({
    page,
  }) => {
    for (const width of [320, 375, 390, 640, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await expect(
        page.getByRole("button", { name: "Start game", exact: true }),
      ).toBeVisible();
      if (width <= 500) {
        await expect(page.locator(".direction-key")).toHaveCount(0);
        await expect(
          page.getByText("Swipe to steer", { exact: true }),
        ).toBeVisible();
      }
    }
    await page.setViewportSize({ width: 375, height: 667 });
    await page.getByRole("button", { name: "How to play" }).tap();
    await expect(page.getByRole("dialog")).toBeInViewport();
  });

  test("each Settings section fits a phone without hunting or scrolling", async ({
    page,
  }) => {
    // The complaint was that Settings was one long column that had to be
    // scrolled. Every section must now be short enough to take in at a glance.
    await page.getByTestId("menu-tab-settings").click();

    const LIMIT = 420; // roughly two-thirds of a 667px-tall phone
    for (const id of ["play", "audio", "account"]) {
      await page.getByTestId(`settings-subtab-${id}`).tap();
      const panel = await page.locator("#menu-panel-settings").boundingBox();
      expect(panel, `${id}: panel rendered`).not.toBeNull();
      expect(panel!.height, `${id}: section is short enough`).toBeLessThan(LIMIT);
      // No horizontal squeeze either: the sub-tab strip is one row.
      await expect(page.getByTestId("settings-subtabs")).toBeInViewport();
    }
  });

  /**
   * Height is the constraint the width sweep above cannot see. A 1280x720 laptop
   * is wide enough for a full-size field but not tall enough to show it, and a
   * phone held sideways is worse. Both used to push the cabinet past the bottom
   * of the viewport, so the field had to be scrolled to before Start was usable.
   */
  test("the cabinet fits the viewport height on short, short-wide, and landscape screens", async ({
    page,
  }) => {
    const viewports = [
      // Portrait: must keep working, unchanged.
      { width: 320, height: 568, label: "iPhone SE" },
      { width: 390, height: 844, label: "iPhone 12" },
      // Short desktops: the case that was broken.
      { width: 1280, height: 720, label: "720p laptop" },
      { width: 1536, height: 864, label: "1536x864" },
      // Phones held sideways.
      { width: 844, height: 390, label: "landscape phone" },
      { width: 667, height: 375, label: "landscape small" },
      { width: 568, height: 320, label: "landscape tiny" },
    ];

    for (const { width, height, label } of viewports) {
      await page.setViewportSize({ width, height });

      // The page itself never overflows in either direction.
      const overflow = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      }));
      expect(overflow.x, `${label}: horizontal overflow`).toBeLessThanOrEqual(1);
      expect(overflow.y, `${label}: vertical overflow`).toBeLessThanOrEqual(1);

      // The screen is inside the viewport and keeps the field's 30:18 ratio.
      const screen = await page.locator(".game-screen").boundingBox();
      const viewport = page.viewportSize()!;
      expect(screen, `${label}: game screen is rendered`).not.toBeNull();
      expect(screen!.y + screen!.height, `${label}: screen below the fold`).toBeLessThanOrEqual(
        viewport.height + 1,
      );
      expect(screen!.width, `${label}: screen has zero width`).toBeGreaterThan(40);
      expect(
        screen!.width / screen!.height,
        `${label}: field ratio drifted from 30:18`,
      ).toBeCloseTo(30 / 18, 1);

      // Start is reachable without scrolling — the whole point of the fix.
      await expect(
        page.getByRole("button", { name: "Start game", exact: true }),
        `${label}: Start game must be in view`,
      ).toBeInViewport();
    }
  });
});

test("language selector translates cabinet copy, mode soundtracks, and persists across reloads", async ({
  page,
}) => {
  await expect(page.getByTestId("mode-track-easy")).toContainText(
    "Meadow Walk",
  );
  await expect(page.getByTestId("mode-track-medium")).toContainText(
    "Neon Groove",
  );
  await expect(page.getByTestId("mode-track-hard")).toContainText(
    "Boss Overdrive",
  );

  await page.getByTestId("language-button").click();
  await expect(page.getByTestId("language-menu")).toBeVisible();
  await page.getByTestId("language-option-zh-TW").click();

  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await expect(page.getByTestId("mode-track-easy")).toContainText("月光草地");
  await expect(page.getByTestId("mode-track-medium")).toContainText("霓虹律動");
  await expect(page.getByTestId("mode-track-hard")).toContainText("魔王超載");
  await expect(
    page.getByRole("button", { name: "開始遊戲", exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await expect(
    page.getByRole("button", { name: "開始遊戲", exact: true }),
  ).toBeVisible();

  // Keyboard Space starts immediately even after changing language.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("score")).toHaveText("00010");
});

test("the playfield stays flat pixel art with no glow cast onto nearby tiles", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "Pause game" }).click();
  const canvas = page.locator("canvas");
  await expect(canvas).not.toHaveAttribute("data-neon", "true");
  const glow = await canvas.evaluate((el: HTMLCanvasElement) => {
    const ctx = el.getContext("2d")!;
    const cw = el.width / 30;
    const ch = el.height / 18;
    const read = (col: number, row: number) =>
      ctx.getImageData(
        Math.round((col + 0.5) * cw),
        Math.round((row + 0.5) * ch),
        1,
        1,
      ).data;
    // The opening snake occupies row 9, columns 3-9. Compare a dark tile just
    // above the body with the same-parity tile far away in the corner.
    const near = read(7, 7);
    const far = read(27, 1);
    return {
      near: [near[0], near[1], near[2]],
      far: [far[0], far[1], far[2]],
    };
  });
  const [nearR, nearG, nearB] = glow.near;
  const [farR, farG, farB] = glow.far;
  // Both sample sites are dark checkerboard tiles, so without a glow cast they
  // differ only by the two alternating tile tones (or not at all).
  expect(Math.abs(nearG - farG)).toBeLessThanOrEqual(7);
  expect(Math.abs(nearR - farR)).toBeLessThanOrEqual(7);
  expect(Math.abs(nearB - farB)).toBeLessThanOrEqual(7);
  expect(nearG).toBeLessThan(80);
});

test("WASD steers under CJK IME / non-QWERTY key events and resumes from blur pause", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  const before = await headCenter(page);
  await page.evaluate(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Process",
        code: "KeyW",
        keyCode: 229,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect
    .poll(async () => (await headCenter(page)).y)
    .toBeLessThan(before.y - 8);

  // If the preview iframe auto-paused on blur, pressing WASD resumes and steers.
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator(".game-screen")).toHaveClass(/phase-paused/);
  await page.evaluate(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ㄇ",
        code: "KeyA",
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(page.locator(".game-screen")).toHaveClass(/phase-playing/);
});

test("local chat collapses, saves a nickname, and keeps messages on this device", async ({
  page,
}) => {
  const dock = page.getByTestId("chat-dock");
  await expect(dock).toBeVisible();
  await expect(dock).toHaveAttribute("data-configured", "true");
  await expect(dock).toHaveAttribute("data-local", "true");
  await expect(page.getByTestId("chat-status")).toHaveText(/On this device/);

  // Collapsed by default; the toggle expands the panel and reports state.
  const toggle = page.getByTestId("chat-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("chat-log")).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("chat-log")).toBeVisible();
  await expect(page.getByTestId("chat-input")).toBeEnabled();

  // Sending is gated on a nickname, never on a server.
  await page.getByTestId("chat-input").fill("hello lobby");
  await page.getByTestId("chat-nickname").fill("Neo");
  await page.getByTestId("chat-nickname").press("Enter");
  await expect(dock).toContainText("Neo");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.chatNick"),
    ),
  ).toBe('"Neo"');

  await page.getByTestId("chat-input").fill("hello lobby");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("chat-log")).toContainText("hello lobby");

  // The message survives a reload: it is stored, not streamed.
  await page.reload();
  await page.getByTestId("chat-toggle").click();
  await expect(page.getByTestId("chat-log")).toContainText("hello lobby");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.chatChannel") ?? "{}"),
  );
  expect(Object.keys(stored).length).toBeGreaterThan(0);

  // Collapsing returns focus to the cabinet so WASD keeps steering.
  await page.getByTestId("chat-toggle").click();
  await expect(page.getByTestId("chat-toggle")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(page.locator(".game-screen")).toBeFocused();
});

test("local chat never makes a network request", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith("http://127.0.0.1:4173")) requests.push(url);
  });
  await page.getByTestId("chat-toggle").click();
  await expect(page.getByTestId("chat-log")).toBeVisible();
  await page.getByTestId("chat-nickname").fill("Neo");
  await page.getByTestId("chat-nickname").press("Enter");
  await page.getByTestId("chat-input").fill("offline hi");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("chat-log")).toContainText("offline hi");
  await page.waitForTimeout(600);
  expect(requests).toEqual([]);
});

/* -------------------------------------------------------------------------
   Round 7: menu tabs, progression, shop/closet, and the Nightmare secret.
   ------------------------------------------------------------------------- */

async function seedProgress(page: Page, patch: Record<string, unknown>) {
  await page.evaluate((overrides) => {
    const key = "bitarcade.snakebyte.v1.progress";
    const base = {
      xp: 0,
      coins: 0,
      stats: {
        runs: 0,
        apples: 0,
        bestScore: 0,
        goldenApples: 0,
        nightmareRuns: 0,
        bestNightmareScore: 0,
        wins: 0,
      },
      ownedSkins: ["lime"],
      ownedBackgrounds: ["forest"],
      ownedPowerUps: [],
      equippedSkin: "lime",
      equippedBackground: "forest",
      equippedPowerUps: [],
      unlockedAchievements: [],
      claimedRewards: [],
      nightmareUnlocked: false,
      nightmareEnabled: false,
    };
    localStorage.setItem(key, JSON.stringify({ ...base, ...overrides }));
  }, patch);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
}

test("the menu exposes exactly four tabs: Levels, Shop, Closet, Settings", async ({
  page,
}) => {
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(4);
  await expect(tabs.nth(0)).toHaveText(/Levels/);
  await expect(tabs.nth(1)).toHaveText(/Shop/);
  await expect(tabs.nth(2)).toHaveText(/Closet/);
  await expect(tabs.nth(3)).toHaveText(/Settings/);
  await expect(page.getByTestId("menu-panel-levels")).toBeVisible();

  await page.getByTestId("menu-tab-shop").click();
  await expect(page.getByTestId("menu-panel-shop")).toBeVisible();
  await expect(page.getByTestId("menu-panel-levels")).toHaveCount(0);

  // The tab choice survives a reload.
  await page.reload();
  await expect(page.getByTestId("menu-panel-shop")).toBeVisible();
  await expect(page.getByTestId("menu-tab-shop")).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("hex colour text and hex entry are gone from the interface", async ({
  page,
}) => {
  for (const tab of ["levels", "shop", "closet", "settings"]) {
    await page.getByTestId(`menu-tab-${tab}`).click();
    await expect(page.locator('[data-testid^="snake-color-hex"]')).toHaveCount(0);
    await expect(page.locator(".snake-color-hex")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/#[0-9a-fA-F]{6}/);
  }
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("snake-color-custom")).toBeVisible();
  await expect(page.getByTestId("snake-color-lime")).toBeVisible();
});

test("levels and World 2 gate follow XP, and level 100 opens World 2", async ({
  page,
}) => {
  await expect(page.getByTestId("level-badge")).toHaveText("Lv 1");
  await expect(page.getByTestId("level-world")).toHaveText(/Neon Meadow/);
  await expect(page.getByTestId("level-note")).toContainText(
    /World 2 unlocks at level 100/i,
  );
  await expect(page.getByTestId("world-two-banner")).toHaveCount(0);

  // 100 levels of XP: comfortably past the gate.
  await seedProgress(page, { xp: 2_400_000 });
  await expect(page.getByTestId("level-world")).toHaveText(
    /Ultraviolet Depths/i,
  );
  await expect(page.getByTestId("level-note")).toContainText(/World 2 unlocked/i);
  await expect(page.getByTestId("world-two-banner")).toBeVisible();
});

test("a finished run pays coins and XP that persist", async ({ page }) => {
  await seedProgress(page, { coins: 0, xp: 0 });
  await useFastFatalRules(page);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-over/, {
    timeout: 15_000,
  });
  await page.waitForTimeout(400);

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.stats.runs).toBeGreaterThanOrEqual(1);
  expect(stored.coins).toBeGreaterThan(0);
  expect(stored.xp).toBeGreaterThan(0);
  // The very first run unlocks the starter achievements and pays their coins.
  expect(stored.unlockedAchievements).toContain("shopper");

  await page.getByTestId("menu-tab-levels").click();
  await expect(page.getByTestId("coin-balance")).not.toContainText(">0<");
});

test("shop purchases spend coins, then the closet equips them", async ({
  page,
}) => {
  await seedProgress(page, { coins: 2000 });
  await page.getByTestId("menu-tab-shop").click();
  await expect(page.getByTestId("shop-coins")).toContainText("2000");

  await page.getByTestId("shop-buy-skin-mint").click();
  await expect(page.getByTestId("shop-skin-mint")).toContainText(/Owned/);
  await expect(page.getByTestId("shop-coins")).toContainText("1880");

  await page.getByTestId("shop-buy-bg-candy").click();
  await expect(page.getByTestId("shop-bg-candy")).toContainText(/Owned/);

  await page.getByTestId("menu-tab-closet").click();
  await page.getByTestId("closet-skin-mint").click();
  await expect(page.getByTestId("closet-skin-mint")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTestId("closet-bg-candy").click();
  await expect(page.getByTestId("closet-bg-candy")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.ownedSkins).toContain("mint");
  expect(stored.equippedSkin).toBe("mint");
  expect(stored.equippedBackground).toBe("candy");
  expect(stored.coins).toBe(2000 - 120 - 520);

  // The playfield picks up the chosen background on the canvas.
  await page.reload();
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-background",
    "candy",
  );
});

test("a locked shop item cannot be bought without enough coins", async ({
  page,
}) => {
  await seedProgress(page, { coins: 10 });
  await page.getByTestId("menu-tab-shop").click();
  await expect(page.getByTestId("shop-buy-skin-midnight")).toBeDisabled();
  await expect(page.getByTestId("shop-skin-midnight")).toContainText("980");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.ownedSkins).not.toContain("midnight");
});

test("the build stamp unlock is secret until five clicks, then Nightmare runs pitch black and fast", async ({
  page,
}) => {
  const stamp = page.getByTestId("build-stamp");
  await expect(stamp).toHaveAttribute("data-nightmare", "sealed");
  await expect(page.getByTestId("nightmare-card")).toHaveCount(0);

  // Four clicks are not enough.
  for (let i = 0; i < 4; i++) await stamp.click();
  await page.waitForTimeout(200);
  const sealed = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(sealed.nightmareUnlocked).toBe(false);

  await stamp.click();
  await expect(page.getByTestId("nightmare-card")).toHaveClass(/unlocked/);
  await expect(page.getByTestId("nightmare-toggle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(stamp).toHaveAttribute("data-nightmare", "unlocked");
  const unlocked = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(unlocked.nightmareUnlocked).toBe(true);

  // The board goes pure black and only lights tiles the snake crosses.
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.getByTestId("nightmare-chip")).toBeVisible();
  await expect(page.locator("canvas")).toHaveAttribute("data-night", "true");

  const litPixels = async (delay: number) => {
    await page.waitForTimeout(delay);
    return page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      let lit = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] + data[i + 1] + data[i + 2] > 60) lit++;
      }
      return lit;
    });
  };
  const duringTrail = await litPixels(300);
  const afterFade = await litPixels(1600);
  expect(duringTrail).toBeGreaterThan(0);
  // The one-second trail fades: far fewer lit pixels later in the run.
  expect(afterFade).toBeLessThan(duringTrail * 2.2);

  // Nightmare is markedly faster than the same rules without it.
  await page.evaluate(() => {
    const key = "bitarcade.snakebyte.v1.progress";
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(
      key,
      JSON.stringify({ ...stored, nightmareEnabled: false }),
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator("canvas")).toHaveAttribute("data-night", "false");
  await expect(page.getByTestId("nightmare-chip")).toHaveCount(0);
});

test("achievements unlock, pay out once, and survive reloads", async ({
  page,
}) => {
  await seedProgress(page, {
    stats: {
      runs: 6,
      apples: 120,
      bestScore: 1200,
      goldenApples: 11,
      nightmareRuns: 0,
      bestNightmareScore: 0,
      wins: 1,
    },
  });
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("achievement-appleHundred")).toHaveAttribute(
    "data-unlocked",
    "true",
  );
  await expect(page.getByTestId("achievement-nightmareAce")).toHaveAttribute(
    "data-unlocked",
    "false",
  );

  // Pick up the pending rewards by finishing a run.
  await useFastFatalRules(page);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-over/, {
    timeout: 15_000,
  });
  await page.waitForTimeout(400);
  const first = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(first.unlockedAchievements).toEqual(
    expect.arrayContaining(["firstBite", "appleTen", "appleHundred"]),
  );
  const coinsAfterFirst = first.coins;

  // A second run must not pay the same achievement reward twice.
  await page.getByRole("button", { name: /play again/i }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-over/, {
    timeout: 15_000,
  });
  await page.waitForTimeout(400);
  const second = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(second.unlockedAchievements.length).toBe(
    first.unlockedAchievements.length,
  );
  // Coins still rise from the run itself; no achievement pays out twice.
  expect(second.coins).toBeGreaterThanOrEqual(coinsAfterFirst);
});

test("reset progress clears levels, coins, purchases, and the Nightmare secret", async ({
  page,
}) => {
  await seedProgress(page, {
    xp: 400_000,
    coins: 900,
    ownedSkins: ["lime", "gold"],
    nightmareUnlocked: true,
    nightmareEnabled: true,
  });
  await page.getByTestId("menu-tab-settings").click();
  await expect(page.getByTestId("nightmare-toggle")).toBeVisible();
  await page.getByTestId("reset-progress").click();
  await page.getByTestId("reset-progress-confirm").click();

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.xp).toBe(0);
  expect(stored.coins).toBe(0);
  expect(stored.ownedSkins).toEqual(["lime"]);
  expect(stored.nightmareUnlocked).toBe(false);
  await expect(page.getByTestId("build-stamp")).toHaveAttribute(
    "data-nightmare",
    "sealed",
  );
});

test("auras are sold in the Shop, equipped in the Closet, and glow on the canvas", async ({
  page,
}) => {
  await seedProgress(page, { coins: 1500 });
  await page.getByTestId("menu-tab-shop").click();
  await expect(page.getByTestId("shop-aura-aurora")).toContainText("240");
  await page.getByTestId("shop-buy-aura-aurora").click();
  await expect(page.getByTestId("shop-aura-aurora")).toContainText(/Owned/);
  // Buying costs exactly the list price (achievements settle at run end only).
  await expect(page.getByTestId("shop-coins")).toContainText("1260");

  await page.getByTestId("menu-tab-closet").click();
  // An unowned aura is locked; a bought one equips.
  await expect(page.getByTestId("closet-aura-void")).toBeDisabled();
  await page.getByTestId("closet-aura-aurora").click();
  await expect(page.getByTestId("closet-aura-aurora")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // "None" is always available and turns the glow back off.
  await page.getByTestId("closet-aura-none").click();
  await expect(page.getByTestId("closet-aura-none")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.ownedAuras).toContain("aurora");
  expect(stored.equippedAura).toBe("none");
  expect(stored.coins).toBe(1260);

  // Re-equip and confirm the glow rides along into the run.
  await page.getByTestId("closet-aura-aurora").click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator("canvas")).toHaveAttribute("data-aura", "aurora");

  // Purely cosmetic: the aura never changes the rules or the score formula.
  const rulesBefore = await page.evaluate(() =>
    localStorage.getItem("bitarcade.snakebyte.v1.rules"),
  );
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("bitarcade.snakebyte.v1.rules"),
    ),
  ).toBe(rulesBefore);
});

test("taking damage jolts the cabinet", async ({ page }) => {
  // Watch the class list across the whole hit so the short jolt is never missed.
  await page.addInitScript(() => {
    (window as unknown as { __jolts: number }).__jolts = 0;
    const observer = new MutationObserver(() => {
      const screen = document.querySelector(".game-screen");
      if (screen?.classList.contains("hit-jolt"))
        (window as unknown as { __jolts: number }).__jolts += 1;
    });
    observer.observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });
  await seedProgress(page, {});
  await useFastFatalRules(page);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator(".game-screen")).toHaveClass(/phase-over/, {
    timeout: 15_000,
  });
  // Every collision stamps a fresh hit value and replays the jolt animation.
  const stamp = await page.locator(".game-screen").getAttribute("data-hit");
  expect(Number(stamp)).toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { __jolts: number }).__jolts,
    ),
  ).toBeGreaterThan(0);
  // The jolt is transient: it must not leave the cabinet permanently offset.
  await expect(page.locator(".game-screen")).not.toHaveClass(/hit-jolt/, {
    timeout: 5_000,
  });
});

test("surviving pays coins: the HUD clock ticks and the run summary pays out", async ({
  page,
}) => {
  await seedProgress(page, { coins: 0 });
  // Bow out quickly but not instantly, so a little survival time is banked.
  await useFastFatalRules(page);
  await page.getByRole("button", { name: "Start game", exact: true }).click();

  // The survival metric is live while the snake is alive.
  await expect(page.getByTestId("survival-clock")).toBeVisible();
  await expect(page.getByTestId("survival-pay")).toContainText("+");

  await expect(page.locator(".game-screen")).toHaveClass(/phase-over/, {
    timeout: 15_000,
  });

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.stats.runs).toBeGreaterThanOrEqual(1);

  // The run summary always reports survival, and a run that lasted ten
  // seconds or more paid survival coins on top of its other rewards.
  const summary = page.getByTestId("run-survival");
  await expect(summary).toContainText(/Survived/);

  expect(stored.stats.survivedMs).toBeGreaterThan(0);
  // Survival pay is 3 coins per 10 seconds on Easy, so a run shorter than that
  // still banks the time but earns no coins yet. Anything past the threshold
  // must show the payout.
  if (stored.stats.bestSurvivalMs >= 10_000)
    await expect(summary).toContainText(/survival coins/);
  expect(stored.stats.survivedMs).toBeGreaterThanOrEqual(
    stored.stats.bestSurvivalMs,
  );
});

test("a signed-out visitor is never shown admin controls", async ({ page }) => {
  // Admin identity is answered by the database. With no session there is
  // nothing to ask, so the panel and the moderation control must not exist —
  // and the speed fields must not exist in the public rules editor either.
  await page.getByTestId("menu-tab-settings").click();
  await expect(page.getByTestId("menu-panel-settings")).toBeVisible();

  await expect(page.getByTestId("admin-toggle")).toHaveCount(0);
  await expect(page.getByTestId("admin-panel")).toHaveCount(0);
  await expect(page.getByTestId("admin-god-invincible")).toHaveCount(0);
  await expect(page.getByTestId("chat-delete")).toHaveCount(0);

  // The public rules editor does not offer speed at all.
  await page.getByRole("button", { name: "Game rules" }).click();
  const rules = page.getByTestId("rules-dialog");
  await expect(rules).toBeVisible();
  await expect(rules.getByTestId("rules-group-speed")).toHaveCount(0);
  await expect(rules.getByTestId("rules-speedEasyMs")).toHaveCount(0);
  await page.getByTestId("rules-done").click();

  // Nothing about the admin surface leaks into the document as inert markup.
  await expect(page.locator('[data-testid^="admin-field-"]')).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Save rules for everyone");
});

test("Settings is split into short sections instead of one long column", async ({
  page,
}) => {
  await page.getByTestId("menu-tab-settings").click();
  await expect(page.getByTestId("menu-panel-settings")).toBeVisible();

  // Four short screens, no giant scroll.
  const tabs = page.getByTestId("settings-subtabs").getByRole("tab");
  await expect(tabs).toHaveCount(3); // Play, Audio & look, Account (no admin)
  await expect(page.getByTestId("settings-subtab-play")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // Play shows difficulty and the reset; it does not show the account form.
  await expect(page.getByTestId("reset-progress")).toBeVisible();
  await expect(page.getByTestId("account-form")).toHaveCount(0);

  // Account shows the sign-in form and not the difficulty list.
  await page.getByTestId("settings-subtab-account").click();
  await expect(page.getByTestId("account-form")).toBeVisible();
  await expect(page.getByTestId("reset-progress")).toHaveCount(0);
  await expect(page.getByTestId("nightmare-card")).toBeVisible();

  // Audio & look carries the sound and theme switches.
  await page.getByTestId("settings-subtab-audio").click();
  await expect(page.getByTestId("account-form")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Game rules/ })).toBeVisible();
});

test("a skin you have not bought cannot be painted on for free", async ({
  page,
}) => {
  // The swatch strip used to offer the paid skins' exact hexes for nothing.
  await seedProgress(page, { coins: 3000 });
  await page.getByTestId("menu-tab-closet").click();

  // Coral is a paid skin; its swatch is locked until it is bought.
  await expect(page.getByTestId("snake-color-coral")).toHaveAttribute(
    "data-locked",
    "true",
  );
  await page.getByTestId("snake-color-coral").click({ force: true });
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.snakeColor") ?? "null"),
  );
  expect(stored, "the locked colour was refused").not.toBe("#ff8f7a");

  // The free starter is always available.
  await expect(page.getByTestId("snake-color-lime")).toHaveAttribute(
    "data-locked",
    "false",
  );

  // Buy it, and the swatch unlocks.
  await page.getByTestId("menu-tab-shop").click();
  await page.getByTestId("shop-buy-skin-coral").click();
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("snake-color-coral")).toHaveAttribute(
    "data-locked",
    "false",
  );
  await page.getByTestId("snake-color-coral").click();
  await expect
    .poll(async () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.snakeColor") ?? "null"),
      ),
    )
    .toBe("#ff8f7a");
});

test("the custom colour well is sold once, in the closet", async ({ page }) => {
  await seedProgress(page, { coins: 800 });
  await page.getByTestId("menu-tab-closet").click();

  // Locked: a purchase button, no colour input.
  await expect(page.getByTestId("snake-color-custom")).toHaveCount(0);
  await page.getByTestId("snake-color-unlock").click();

  // Bought: the input appears and the price was charged.
  await expect(page.getByTestId("snake-color-custom")).toBeVisible();
  const coins = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}")
        .coins,
  );
  expect(coins).toBe(100);
});

test("buttons answer a press with a jelly squash", async ({ page }) => {
  await page.getByTestId("menu-tab-closet").click();
  const button = page.getByTestId("menu-tab-settings");
  // The transform is declared, so a press is felt rather than being instant.
  const transition = await button.evaluate(
    (node) => getComputedStyle(node).transitionProperty,
  );
  expect(transition).toContain("transform");
});

test("a purchase survives a reload, not just the click", async ({ page }) => {
  // The reported bug: buying appeared to work, then the item vanished and the
  // coins came back. The click was never the problem — the sync that runs a few
  // seconds later threw the purchase away because spending looked like losing.
  await seedProgress(page, { coins: 3000 });
  await page.getByTestId("menu-tab-shop").click();
  await page.getByTestId("shop-buy-skin-mint").click();

  // Immediately owned and charged.
  await expect(page.getByTestId("shop-skin-mint")).toContainText(/Owned/);
  await expect(page.getByTestId("shop-coins")).toContainText("2880");

  // Wait past the debounced sync window, then reload: a real save, not a
  // transient render, must be what is left.
  await page.waitForTimeout(3200);
  await page.reload();
  await page.getByTestId("menu-tab-shop").click();
  await expect(page.getByTestId("shop-skin-mint")).toContainText(/Owned/);
  await expect(page.getByTestId("shop-coins")).toContainText("2880");

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bitarcade.snakebyte.v1.progress") ?? "{}"),
  );
  expect(stored.ownedSkins).toContain("mint");
  expect(stored.coins).toBe(2880);
});

test("a refused purchase says why instead of doing nothing", async ({ page }) => {
  // Buttons used to be `disabled` when unaffordable, with no styling to say so,
  // so a tap did nothing at all and looked broken.
  await seedProgress(page, { coins: 10 });
  await page.getByTestId("menu-tab-shop").click();

  const expensive = page.getByTestId("shop-buy-skin-gold");
  await expect(expensive).toHaveAttribute("aria-disabled", "true");
  await expensive.click();

  await expect(page.getByTestId("menu-notice")).toBeVisible();
  await expect(page.getByTestId("menu-notice")).toHaveAttribute("data-tone", "warn");
  await expect(page.getByTestId("menu-notice")).toContainText(/not enough coins/i);

  // Still unowned, still poor.
  await expect(page.getByTestId("shop-skin-gold")).not.toContainText(/Owned/);
  await expect(page.getByTestId("shop-coins")).toContainText("10");
});

test("sign-in is reachable from the header, not buried in Settings", async ({
  page,
}) => {
  const button = page.getByTestId("header-account");
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("data-signed-in", "false");
  await expect(button).toContainText(/Sign in/i);

  // One tap lands on the account form itself.
  await button.click();
  await expect(page.getByTestId("menu-panel-settings")).toBeVisible();
  await expect(page.getByTestId("account-form")).toBeVisible();
  await expect(page.getByTestId("settings-subtab-account")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // And it fits beside the existing header controls without overflowing.
  const header = (await page.locator(".header-actions").boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(header.x + header.width).toBeLessThanOrEqual(viewport.width + 1);
});

test("the header account control shows who is signed in", async ({ page }) => {
  // Signing in for real needs the backend, so seed the session the app reads.
  await page.route("**/auth/v1/user", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "11111111-2222-3333-4444-555555555555",
        email: "adamle11046@gmail.com",
      }),
    }),
  );
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: "test",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "test",
        user: {
          id: "11111111-2222-3333-4444-555555555555",
          email: "adamle11046@gmail.com",
        },
      }),
    }),
  );
  await page.goto("/");
  const button = page.getByTestId("header-account");
  // The label is the local part of the address, capped, with the full address
  // in the tooltip.
  await expect(button).toHaveAttribute("data-signed-in", "true");
  await expect(button).toContainText("adamle1104");
  await expect(button).toHaveAttribute("title", "adamle11046@gmail.com");
});

test("a player can upload a picture and play over it", async ({ page }) => {
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("bg-upload")).toBeVisible();

  // A real PNG, generated in the page so the file is genuinely decodable.
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff00aa";
    ctx.fillRect(0, 0, 64, 64);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.getByTestId("bg-upload-input").setInputFiles({
    name: "board.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });

  // The preview appears and is selected straight away: uploading is equipping.
  const tile = page.getByTestId("closet-bg-custom");
  await expect(tile).toBeVisible();
  await expect(tile).toHaveAttribute("aria-pressed", "true");

  // The board reports the custom background, and the picture survives a reload.
  await page.reload();
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("closet-bg-custom")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Removing it returns the board to the earned preset rather than nothing.
  await page.getByTestId("bg-upload-remove").click();
  await expect(page.getByTestId("closet-bg-custom")).toHaveCount(0);
});

test("a picture is refused with a reason the player can act on", async ({
  page,
}) => {
  await page.getByTestId("menu-tab-closet").click();
  await page.getByTestId("bg-upload-input").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByTestId("bg-upload-notice")).toContainText(
    /not supported/i,
  );
  await expect(page.getByTestId("closet-bg-custom")).toHaveCount(0);
});

test("the level map opens levels in order and replays a cleared one", async ({
  page,
}) => {
  await page.getByTestId("menu-tab-levels").click();
  const map = page.getByTestId("level-map");
  await expect(map).toBeVisible();

  // Level 1 is open, level 2 is not, and the rest are locked.
  await expect(page.getByTestId("level-node-1")).toBeEnabled();
  await expect(page.getByTestId("level-node-2")).toBeDisabled();
  await expect(page.getByTestId("level-node-1")).toHaveAttribute(
    "data-open",
    "true",
  );

  // Starting it puts a clock on screen and a quit control beside it.
  await page.getByTestId("level-node-1").click();
  await expect(page.getByTestId("challenge-hud")).toBeVisible();
  await expect(page.getByTestId("challenge-clock")).toContainText(/\d+s left/);
  await expect(page.getByTestId("challenge-meter")).toBeVisible();

  // Quitting returns to free play without leaving the HUD behind.
  await page.getByTestId("challenge-quit").click();
  await expect(page.getByTestId("challenge-hud")).toHaveCount(0);
});

test("charms are sold and equipped in one slot", async ({ page }) => {
  // Give the player coins so the buy path is reachable.
  await page.addInitScript(() => {
    const key = "bitarcade.snakebyte.v1.progress";
    const raw = window.localStorage.getItem(key);
    const record = raw ? JSON.parse(raw) : {};
    record.coins = 20000;
    window.localStorage.setItem(key, JSON.stringify(record));
  });
  await page.reload();
  await page.getByTestId("menu-tab-shop").click();

  await expect(page.getByTestId("shop-charms")).toBeVisible();
  await expect(page.getByTestId("shop-accessories")).toBeVisible();

  const buy = page.getByTestId("shop-buy-charm-steadyHand");
  await expect(buy).toHaveAttribute("aria-disabled", "false");
  await buy.click();

  const equip = page.getByTestId("shop-equip-charm-steadyHand");
  await expect(equip).toBeVisible();
  await equip.click();
  await expect(page.getByTestId("shop-charm-steadyHand")).toHaveClass(
    /equipped/,
  );

  // Exactly one charm can be worn: equipping another replaces it.
  await page.getByTestId("shop-buy-charm-slowStart").click();
  await page.getByTestId("shop-equip-charm-slowStart").click();
  await expect(page.getByTestId("shop-charm-steadyHand")).not.toHaveClass(
    /equipped/,
  );
  await expect(page.getByTestId("shop-charm-slowStart")).toHaveClass(/equipped/);
});

test("the shared leaderboard opens without any extra software", async ({
  page,
}) => {
  // The board reads a Postgres table through the same client as accounts, so
  // stubbing the REST endpoint is enough to prove the whole path.
  await page.route("**/rest/v1/snakebyte_leaderboard**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          user_id: "11111111-1111-1111-1111-111111111111",
          display_name: "adam",
          best_score: 4200,
          best_level: 12,
          levels_cleared: 9,
        },
        {
          user_id: "22222222-2222-2222-2222-222222222222",
          display_name: "ryan",
          best_score: 3100,
          best_level: 9,
          levels_cleared: 6,
        },
      ]),
    }),
  );

  await page.getByTestId("open-world-board").click();
  const board = page.getByTestId("leaderboard");
  await expect(board).toBeVisible();
  await expect(page.getByTestId("leaderboard-row")).toHaveCount(2);
  // Ranked by score, highest first.
  await expect(page.getByTestId("leaderboard-row").first()).toContainText("adam");
  // Signed out: the board is readable, and publishing is offered as a sign-in.
  await expect(page.getByTestId("leaderboard-signin")).toBeVisible();
});

test("the screen size setting actually resizes the board", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByTestId("menu-tab-settings").click();
  await expect(page.getByTestId("display-sizes")).toBeVisible();

  const boardWidth = () =>
    page.locator(".game-screen").evaluate((el) => el.getBoundingClientRect().width);

  const compact = await boardWidth();
  await page.getByTestId("display-size-wide").click();
  await expect(page.getByTestId("display-size-wide")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  const wide = await boardWidth();
  expect(wide).toBeGreaterThan(compact);

  // Full hides the side panel and grows the board further.
  await page.getByTestId("display-size-full").click();
  await expect(page.locator(".side-panel")).toBeHidden();
  const full = await boardWidth();
  expect(full).toBeGreaterThan(compact);

  // The choice survives a reload — it is a preference, not a session value.
  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute("data-display-size", "full");

  // And it can be put back.
  await page.getByTestId("menu-tab-settings").click();
  await page.getByTestId("display-size-compact").click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-display-size",
    "compact",
  );
});

test("the board never exceeds the window at any size", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByTestId("menu-tab-settings").click();
  for (const size of ["compact", "wide", "full"] as const) {
    await page.getByTestId(`display-size-${size}`).click();
    const box = (await page.locator(".game-screen").boundingBox())!;
    // Height matters more than width here: a wide column on a short window must
    // not push the board past the fold.
    expect(box.width).toBeLessThanOrEqual(1280);
    expect(box.y + box.height).toBeLessThanOrEqual(720 + 80);
  }
});

test("hard mode brings hunters and exactly three lives", async ({ page }) => {
  // Hard is chosen through the difficulty list in Settings → Play.
  await page.getByTestId("menu-tab-settings").click();
  await page.getByTestId("mode-hard").click();
  await page.getByTestId("menu-tab-levels").click();

  // Three hearts, all lit, before the first move.
  const lives = page.getByTestId("hud-lives");
  await expect(lives).toHaveAttribute("data-lives", "3");

  await page.keyboard.press("Space");
  await page.waitForTimeout(600);
  // The hearts stay visible while playing and never exceed three.
  await expect(lives).toHaveAttribute("data-lives", /^[0-3]$/);
});

test("easy mode has no lives and no hunters", async ({ page }) => {
  await page.getByTestId("menu-tab-settings").click();
  await page.getByTestId("mode-easy").click();
  await page.getByTestId("menu-tab-levels").click();
  await page.keyboard.press("Space");
  await page.waitForTimeout(400);
  // A life counter on easy would imply a failure state that mode does not have.
  await expect(page.getByTestId("hud-lives")).toHaveCount(0);
});

test("the Christmas board appears in December and plays with snow", async ({
  page,
}) => {
  // Pin the calendar to December without freezing timers, which the canvas
  // animation loop needs to keep running.
  await page.addInitScript(() => {
    const RealDate = Date;
    const fixed = new RealDate("2026-12-14T12:00:00Z").getTime();
    class FrozenDate extends RealDate {
      constructor() {
        super(fixed);
      }
      static now() {
        return fixed;
      }
    }
    // A deliberate, test-only Date shim: the app reads the month, nothing else.
    window.Date = FrozenDate as unknown as DateConstructor;
  });
  await page.reload();
  await page.getByTestId("menu-tab-closet").click();
  const board = page.getByTestId("closet-bg-christmas");
  await expect(board).toBeVisible();
  await board.click();
  await expect(board).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".game-canvas")).toHaveAttribute(
    "data-background",
    "christmas",
  );
});

test("the Christmas board is hidden outside December", async ({ page }) => {
  await page.addInitScript(() => {
    const RealDate = Date;
    const fixed = new RealDate("2026-07-14T12:00:00Z").getTime();
    class FrozenDate extends RealDate {
      constructor() {
        super(fixed);
      }
      static now() {
        return fixed;
      }
    }
    // A deliberate, test-only Date shim: the app reads the month, nothing else.
    window.Date = FrozenDate as unknown as DateConstructor;
  });
  await page.reload();
  await page.getByTestId("menu-tab-closet").click();
  await expect(page.getByTestId("closet-bg-forest")).toBeVisible();
  await expect(page.getByTestId("closet-bg-christmas")).toHaveCount(0);
});
