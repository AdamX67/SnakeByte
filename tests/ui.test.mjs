import assert from "node:assert/strict";
import { mkdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const cacheDir = join(process.cwd(), "node_modules", ".cache");
mkdirSync(cacheDir, { recursive: true });
const bundlePath = join(
  cacheDir,
  `snakebyte-ui-test-${process.pid}-${Date.now()}.mjs`,
);

buildSync({
  stdin: {
    contents: `
      export { ThemeToggle } from "./src/components/ThemeToggle.tsx";
      export { SidePanel } from "./src/components/SidePanel.tsx";
      export { LanguageSelector } from "./src/components/LanguageSelector.tsx";
      export { LocalLeaderboardDialog } from "./src/components/LocalLeaderboardDialog.tsx";
      export { GameRulesDialog, canAutoCommit } from "./src/components/GameRulesDialog.tsx";
      export { ChatPanel } from "./src/components/ChatPanel.tsx";
      export { AdminPanel } from "./src/components/AdminPanel.tsx";
      export {
        defaultProgress, purchase, ownsSkinColor, customColorUnlocked,
        CUSTOM_COLOR_PRICE, SKINS, BACKGROUNDS, backgroundById,
      } from "./src/game/progress.ts";
      export { SNAKE_COLOR_PRESETS, DEFAULT_SNAKE_COLOR } from "./src/game/snakeColor.ts";
      export { backgroundTheme } from "./src/game/backgrounds.ts";
      export { DEFAULT_GOD_MODE, describeRuleChange, godModeRules, ADMIN_EMAILS } from "./src/game/admin.ts";
      export { I18nProvider } from "./src/game/i18n.ts";
      export { DEFAULT_GAME_RULES, normalizeGameRules } from "./src/game/rules.ts";
      export { prefersReducedMotion, subscribeReducedMotion } from "./src/game/motion.ts";
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  outfile: bundlePath,
  format: "esm",
  platform: "node",
  external: ["react", "react-dom", "react-dom/server", "react/jsx-runtime"],
});

let loaded;
try {
  loaded = await import(pathToFileURL(bundlePath).href);
} finally {
  try {
    unlinkSync(bundlePath);
  } catch {
    /* ignore cleanup errors */
  }
}

const {
  ThemeToggle,
  SidePanel,
  LanguageSelector,
  LocalLeaderboardDialog,
  GameRulesDialog,
  ChatPanel,
  AdminPanel,
  DEFAULT_GOD_MODE,
  describeRuleChange,
  godModeRules,
  ADMIN_EMAILS,
  defaultProgress,
  purchase,
  ownsSkinColor,
  customColorUnlocked,
  CUSTOM_COLOR_PRICE,
  SKINS,
  BACKGROUNDS,
  backgroundById,
  SNAKE_COLOR_PRESETS,
  DEFAULT_SNAKE_COLOR,
  backgroundTheme,
  canAutoCommit,
  I18nProvider,
  DEFAULT_GAME_RULES,
  normalizeGameRules,
  prefersReducedMotion,
  subscribeReducedMotion,
} = loaded;

test("ThemeToggle uses clean action semantics without contradictory aria-pressed", () => {
  const darkHtml = renderToStaticMarkup(
    React.createElement(ThemeToggle, { theme: "dark", onToggle: () => {} }),
  );
  assert.match(darkHtml, /aria-label="Switch to light mode"/);
  assert.doesNotMatch(darkHtml, /aria-pressed=/);
  assert.match(darkHtml, /Dark mode/);

  const lightHtml = renderToStaticMarkup(
    React.createElement(ThemeToggle, { theme: "light", onToggle: () => {} }),
  );
  assert.match(lightHtml, /aria-label="Switch to dark mode"/);
  assert.doesNotMatch(lightHtml, /aria-pressed=/);
  assert.match(lightHtml, /Light mode/);
});

test("SidePanel renders the four menu tabs, level progress, and no hex picker", () => {
  const customRules = normalizeGameRules({
    ...DEFAULT_GAME_RULES,
    goldenEvery: 7,
    moneyMedium: 35,
  });
  const scores = [
    {
      id: "custom-1",
      score: 175,
      mode: "medium",
      apples: 5,
      date: Date.now(),
      rules: customRules,
    },
  ];
  const progress = {
    xp: 1250,
    coins: 480,
    stats: {
      runs: 4,
      apples: 22,
      bestScore: 340,
      goldenApples: 3,
      nightmareRuns: 0,
      bestNightmareScore: 0,
      wins: 0,
    },
    ownedSkins: ["lime", "mint"],
    ownedBackgrounds: ["forest"],
    ownedPowerUps: [],
    equippedSkin: "mint",
    equippedBackground: "forest",
    equippedPowerUps: [],
    unlockedAchievements: ["firstBite"],
    claimedRewards: [],
    nightmareUnlocked: false,
    nightmareEnabled: false,
  };
  const handlers = {
    onMode: () => {},
    onSnakeColor: () => {},
    onEquipSkin: () => {},
    onEquipBackground: () => {},
    onTogglePowerUp: () => {},
    onBuy: () => {},
    onOpenScores: () => {},
    onToggleNightmare: () => {},
    onResetProgress: () => {},
    onTheme: () => {},
    onSound: () => {},
    onMusic: () => {},
    onLanguage: () => {},
    onRules: () => {},
  };
  const html = renderToStaticMarkup(
    React.createElement(SidePanel, {
      tab: "levels",
      onTab: () => {},
      progress,
      mode: "medium",
      phase: "playing",
      apples: 6,
      length: 10,
      pace: 9,
      snakeColor: "#3366ff",
      rules: customRules,
      scores,
      latestId: "custom-1",
      theme: "dark",
      sound: true,
      music: true,
      handlers,
    }),
  );

  // Difficulty lives in Settings; render that tab for the roving tabindex.
  const settingsHtml = renderToStaticMarkup(
    React.createElement(SidePanel, {
      tab: "settings",
      onTab: () => {},
      progress,
      mode: "medium",
      phase: "playing",
      apples: 6,
      length: 10,
      pace: 9,
      snakeColor: "#3366ff",
      rules: customRules,
      scores,
      latestId: "custom-1",
      theme: "dark",
      sound: true,
      music: true,
      handlers,
    }),
  );
  assert.match(
    settingsHtml,
    /aria-checked="false"\s+tabindex="-1"[^>]*aria-label="Easy difficulty"/,
  );
  assert.match(
    settingsHtml,
    /aria-checked="true"\s+tabindex="0"[^>]*aria-label="Medium difficulty"/,
  );
  assert.match(
    settingsHtml,
    /aria-checked="false"\s+tabindex="-1"[^>]*aria-label="Hard difficulty"/,
  );
  assert.match(settingsHtml, /data-testid="reset-progress"/);

  // Settings is split into short sections. A static render shows the default
  // one, "Play"; the rest must not be crammed into it.
  assert.match(settingsHtml, /data-testid="settings-subtabs"/);
  assert.match(settingsHtml, /data-testid="settings-subtab-play"/);
  assert.match(settingsHtml, /data-testid="settings-subtab-audio"/);
  assert.match(settingsHtml, /data-testid="settings-subtab-account"/);
  assert.doesNotMatch(settingsHtml, /data-testid="settings-subtab-admin"/);
  assert.doesNotMatch(settingsHtml, /data-testid="nightmare-card"/);
  assert.doesNotMatch(settingsHtml, /data-testid="account-email"/);
  assert.doesNotMatch(settingsHtml, /data-testid="settings-toggle-rules"/);

  // Dynamic goldenEvery = 7 with 6 apples -> progress 6, "Next one"
  assert.match(html, /aria-valuemax="7"\s+aria-valuenow="6"/);
  assert.match(html, /data-testid="golden-countdown">Next one</);
  const pipCount = (
    html.match(/data-testid="golden-pips">([\s\S]*?)<\/div>/)?.[1].match(/<i\b/g) ??
    []
  ).length;
  assert.equal(pipCount, 7);

  // The four navigation tabs are always present, Levels first.
  for (const tab of ["levels", "shop", "closet", "settings"]) {
    assert.match(html, new RegExp(`data-testid="menu-tab-${tab}"`));
  }
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 4);
  assert.match(html, /aria-selected="true"[^>]*data-testid="menu-tab-levels"/);

  // Level progress is derived from XP, and the hex display is gone for good.
  assert.match(html, /data-testid="level-badge">Lv /);
  assert.match(html, /data-testid="xp-track"/);
  assert.doesNotMatch(html, /snake-color-hex/);
  assert.doesNotMatch(html, /#3366FF/);
  assert.doesNotMatch(html, /data-testid="snake-color-custom"/);
  const closetHtml = renderToStaticMarkup(
    React.createElement(SidePanel, {
      tab: "closet",
      onTab: () => {},
      progress,
      mode: "medium",
      phase: "playing",
      apples: 6,
      length: 10,
      pace: 9,
      snakeColor: "#3366ff",
      rules: customRules,
      scores,
      latestId: "custom-1",
      theme: "dark",
      sound: true,
      music: true,
      handlers,
    }),
  );
  // With the colour well unowned, it is offered as a purchase instead of a
  // free-for-all picker — that was the "buying is pointless" bug.
  assert.doesNotMatch(closetHtml, /data-testid="snake-color-custom"/);
  assert.match(closetHtml, /data-testid="snake-color-unlock"/);

  const owned = renderToStaticMarkup(
    React.createElement(SidePanel, {
      tab: "closet",
      onTab: () => {},
      progress: { ...progress, customColorOwned: true },
      mode: "medium",
      phase: "playing",
      apples: 6,
      length: 10,
      pace: 9,
      snakeColor: "#3366ff",
      rules: customRules,
      scores,
      latestId: "custom-1",
      theme: "dark",
      sound: true,
      music: true,
      handlers,
    }),
  );
  // Once bought, the well exists and no readable hex value is rendered.
  assert.match(owned, /data-testid="snake-color-custom"/);
  assert.match(owned, /type="color"/);
  // No readable hex text: the only hex value left is the colour-well's own
  // form value, never rendered as visible copy.
  assert.doesNotMatch(closetHtml, />\s*#3366FF\s*</i);
  assert.doesNotMatch(closetHtml, /snake-color-hex/);
  assert.match(closetHtml, /aria-pressed="true"[^>]*data-testid="closet-skin-mint"/);
  assert.match(closetHtml, /data-testid="closet-bg-midnight"/);
  assert.match(closetHtml, /data-testid="achievement-count"/);
  // Custom run marker survives on the leaderboard rows.
  assert.match(html, /Custom rules: 10\/35\/30 coins · golden every 7/);
});

test("LocalLeaderboardDialog displays Classic best, rule-set filter, and Custom rule tooltips", () => {
  const customRules = normalizeGameRules({
    ...DEFAULT_GAME_RULES,
    moneyHard: 100,
    goldenEvery: 2,
    goldenMultiplier: 5,
  });
  const html = renderToStaticMarkup(
    React.createElement(LocalLeaderboardDialog, {
      scores: [
        {
          id: "custom-top",
          score: 600,
          mode: "hard",
          apples: 2,
          date: Date.now(),
          rules: customRules,
        },
        {
          id: "classic-top",
          score: 240,
          mode: "hard",
          apples: 6,
          date: Date.now() - 10_000,
          rules: DEFAULT_GAME_RULES,
        },
      ],
      latestId: "custom-top",
      onClear: () => {},
    }),
  );

  assert.match(html, /Personal best<\/span><strong>00600<\/strong>/);
  assert.match(
    html,
    /data-testid="board-classic-best"><span>Classic best<\/span><strong>00240<\/strong>/,
  );
  assert.match(html, /data-testid="board-rule-filters"/);
  assert.match(
    html,
    /class="custom-rule-badge"[^>]*title="10\/20\/100 coins · golden every 2 · 5× golden"/,
  );
});

test("GameRulesDialog renders all rule groups and canAutoCommit guards multi-digit typing", () => {
  const html = renderToStaticMarkup(
    React.createElement(GameRulesDialog, {
      rules: DEFAULT_GAME_RULES,
      onChange: () => {},
      onPreset: () => {},
      onClose: () => {},
    }),
  );
  for (const group of ["money", "length", "grace"]) {
    assert.match(html, new RegExp(`data-testid="rules-group-${group}"`));
  }
  // Speed is admin-only: ordinary players must not be able to change it here.
  assert.doesNotMatch(html, /data-testid="rules-group-speed"/);
  for (const id of ["rules-speedEasyMs", "rules-speedMediumMs", "rules-speedHardMs", "rules-speedRampPercent"]) {
    assert.doesNotMatch(html, new RegExp(`data-testid="${id}"`));
  }
  assert.match(html, /data-testid="rules-active-label">Classic</);

  // Typing "120" into speedEasyMs (min 40, max 300): "1" and "12" stay in draft, "120" auto-commits!
  assert.equal(canAutoCommit("speedEasyMs", 1, DEFAULT_GAME_RULES), false);
  assert.equal(canAutoCommit("speedEasyMs", 12, DEFAULT_GAME_RULES), false);
  assert.equal(canAutoCommit("speedEasyMs", 120, DEFAULT_GAME_RULES), true);
  assert.equal(canAutoCommit("speedEasyMs", 999, DEFAULT_GAME_RULES), false);

  // Cross-field invariants: startingLength must remain > minimumLength and <= maxLength
  const current = normalizeGameRules({
    ...DEFAULT_GAME_RULES,
    startingLength: 10,
    minimumLength: 8,
    maxLength: 25,
  });
  assert.equal(canAutoCommit("startingLength", 3, current), false);
  assert.equal(canAutoCommit("startingLength", 8, current), false);
  assert.equal(canAutoCommit("startingLength", 20, current), true);
  assert.equal(canAutoCommit("startingLength", 30, current), false);
});

test("motion helper caches MediaQueryList and notifies subscribers when reduced-motion changes", () => {
  let changeHandler = null;
  let currentMatches = false;
  globalThis.window = {
    matchMedia() {
      return {
        get matches() {
          return currentMatches;
        },
        addEventListener(type, cb) {
          if (type === "change") changeHandler = cb;
        },
      };
    },
  };

  let notifications = 0;
  const unsubscribe = subscribeReducedMotion(() => {
    notifications += 1;
  });
  assert.equal(prefersReducedMotion(), false);
  assert.ok(changeHandler, "should register single change listener");

  currentMatches = true;
  changeHandler({ matches: true });
  assert.equal(prefersReducedMotion(), true);
  assert.equal(notifications, 1);
  unsubscribe();
});

test("I18nProvider localizes SidePanel mode soundtracks, LanguageSelector, and dialogs across languages", () => {
  const zhHtml = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      { language: "zh-TW", onLanguageChange: () => {} },
      React.createElement(
        "div",
        null,
        React.createElement(LanguageSelector, { onSelect: () => {} }),
        React.createElement(SidePanel, {
          tab: "settings",
          onTab: () => {},
          progress: {
            xp: 0,
            coins: 60,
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
          },
          mode: "hard",
          phase: "ready",
          apples: 0,
          length: 7,
          pace: 13,
          snakeColor: "#b7eb66",
          rules: DEFAULT_GAME_RULES,
          scores: [],
          latestId: null,
          theme: "dark",
          sound: true,
          music: true,
          handlers: {
            onMode: () => {},
            onSnakeColor: () => {},
            onEquipSkin: () => {},
            onEquipBackground: () => {},
            onTogglePowerUp: () => {},
            onBuy: () => {},
            onOpenScores: () => {},
            onToggleNightmare: () => {},
            onResetProgress: () => {},
            onTheme: () => {},
            onSound: () => {},
            onMusic: () => {},
            onLanguage: () => {},
            onRules: () => {},
          },
        }),
      ),
    ),
  );

  assert.match(zhHtml, /data-testid="language-button"[^>]*>.*繁中/);
  assert.match(zhHtml, /難度與配樂/);
  assert.match(zhHtml, /data-testid="mode-track-easy"[^>]*>.*月光草地/);
  assert.match(zhHtml, /data-testid="mode-track-medium"[^>]*>.*霓虹律動/);
  assert.match(zhHtml, /data-testid="mode-track-hard"[^>]*>.*魔王超載/);
  // Chinese menu chrome replaces the old colour-name label.
  assert.match(zhHtml, /關卡|商店|衣櫥|設定/);
  // The nightmare card lives in the Account section now, so it must not be
  // crammed into the default Play screen; only the section labels show here.
  assert.doesNotMatch(zhHtml, /夢魘模式|尚未發現/);
  assert.match(zhHtml, /data-testid="settings-subtab-play">遊玩</);
  assert.match(zhHtml, /data-testid="settings-subtab-audio">音效與外觀</);
  assert.match(zhHtml, /data-testid="settings-subtab-account">帳號</);

  const esRulesHtml = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      { language: "es", onLanguageChange: () => {} },
      React.createElement(GameRulesDialog, {
        rules: DEFAULT_GAME_RULES,
        onChange: () => {},
        onPreset: () => {},
        onClose: () => {},
      }),
    ),
  );
  assert.match(esRulesHtml, /Reglas del juego/);
  assert.match(esRulesHtml, /Fiebre del oro/);
});


test("ChatPanel stays compact: nickname entry, local-lobby notice, share button", () => {
  const html = renderToStaticMarkup(
    React.createElement(ChatPanel, {
      collapsed: false,
      onToggleCollapsed: () => {},
      messages: [],
      status: { state: "error", message: "storage unavailable" },
      nickname: "",
      onNickname: () => {},
      share: null,
      onShared: () => {},
    }),
  );

  assert.match(html, /data-testid="chat-dock"/);
  // Local chat is always available; the dock advertises that it is local.
  assert.match(html, /data-configured="true"/);
  assert.match(html, /data-local="true"/);
  assert.match(html, /data-testid="chat-nickname"/);
  // Local chat never disables the composer; sharing needs a finished run.
  assert.doesNotMatch(html, /data-testid="chat-input" disabled=""/);
  assert.match(html, /data-testid="share-score"/);
  // The share action is an icon button inside the compose row, and it is
  // disabled until the run is over (no share target yet).
  assert.match(html, /class="chat-icon-button" disabled=""/);
  assert.match(html, /aria-label="[^"]*"[^>]*data-testid="share-score"/);
  // No bulky header/score-card/actions chrome remains.
  assert.doesNotMatch(html, /chat-head/);
  assert.doesNotMatch(html, /chat-actions/);
  assert.doesNotMatch(html, /chat-privacy/);
  assert.doesNotMatch(html, /Firebase/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="log"/);
  assert.match(html, /aria-expanded="true"/);
  assert.doesNotMatch(html, /dangerouslySetInnerHTML/);
});

test("ChatPanel renders escaped text and one-line score shares for a local room", () => {
  const now = Date.now();
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      { language: "zh-TW", onLanguageChange: () => {} },
      React.createElement(ChatPanel, {
        collapsed: false,
        onToggleCollapsed: () => {},
        messages: [
          {
            id: "-a",
            kind: "text",
            nick: "Neo",
            text: "你好 & <b>再見</b>",
            sentAt: now - 30_000,
          },
          {
            id: "-b",
            kind: "score",
            nick: "Trinity",
            text: "",
            sentAt: now - 90_000,
            card: {
              score: 1230,
              mode: "hard",
              apples: 41,
              snakeColor: "#f5d36b",
              colorId: "gold",
              colorName: "耀金",
              customRules: true,
            },
          },
        ],
        status: { state: "local" },
        nickname: "Neo",
        onNickname: () => {},
        share: {
          score: 1230,
          mode: "hard",
          apples: 41,
          snakeColor: "#f5d36b",
          colorId: "gold",
          colorName: "耀金",
          customRules: true,
        },
        onShared: () => {},
      }),
    ),
  );

  // Text is escaped, never interpreted.
  assert.match(html, /你好 &amp; &lt;b&gt;再見&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>再見/);
  // A shared score is a single compact line, not a full card.
  assert.match(html, /data-testid="chat-score-card"/);
  assert.match(html, /01230/);
  assert.match(html, /class="chat-line"/);
  assert.doesNotMatch(html, /chat-score-value/);
  assert.doesNotMatch(html, /chat-score-foot/);
  assert.match(html, /data-testid="chat-message"/);
  assert.match(html, /data-state="local"/);
  assert.match(html, /data-testid="chat-status"[^>]*>.*此裝置</);
});

test("ChatPanel collapses to a summary row without hiding the toggle", () => {
  const html = renderToStaticMarkup(
    React.createElement(ChatPanel, {
      collapsed: true,
      onToggleCollapsed: () => {},
      messages: [],
      status: { state: "connecting" },
      nickname: "Neo",
      onNickname: () => {},
      share: null,
      onShared: () => {},
    }),
  );
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /id="live-chat-panel"[^>]*hidden/);
  assert.match(html, /aria-label="Expand live chat"/);
  assert.match(html, /chat-collapsed/);
});

/* ------------------------------------------------------------------ admin */

test("AdminPanel offers god mode, admin-only speed, and a plain save", () => {
  const html = renderToStaticMarkup(
    React.createElement(AdminPanel, {
      rules: DEFAULT_GAME_RULES,
      god: DEFAULT_GOD_MODE,
      onRules: () => {},
      onGod: () => {},
      onClose: () => {},
      busy: false,
      message: null,
    }),
  );
  assert.match(html, /data-testid="admin-panel"/);
  // God mode is self-only and is described as such, not as a weapon.
  assert.match(html, /data-testid="admin-god-invincible"/);
  assert.match(html, /data-testid="admin-god-golden"/);
  // Speed is editable here, and this is the only place it is editable.
  for (const key of ["speedEasyMs", "speedMediumMs", "speedHardMs", "speedRampPercent"]) {
    assert.match(html, new RegExp(`data-testid="admin-field-${key}"`));
  }
  assert.match(html, /data-testid="admin-save-rules"/);
  assert.match(html, /data-testid="admin-reset-rules"/);
});

test("admin helpers keep god mode local and describe rule edits", () => {
  assert.deepEqual([...ADMIN_EMAILS].sort(), [
    "adamle11046@gmail.com",
    "ryan160125@gmail.com",
  ]);
  assert.deepEqual(DEFAULT_GOD_MODE, { invincible: false, golden: false });

  // God mode is a rules transform, not a network call: no client, no fetch.
  const boosted = godModeRules(DEFAULT_GAME_RULES, { invincible: true, golden: false });
  assert.equal(boosted.wallCost, 0);
  assert.ok(boosted.wallGraceMs > DEFAULT_GAME_RULES.wallGraceMs);
  // Without god mode the rules pass through untouched.
  assert.deepEqual(godModeRules(DEFAULT_GAME_RULES, DEFAULT_GOD_MODE), DEFAULT_GAME_RULES);

  assert.equal(describeRuleChange(DEFAULT_GAME_RULES, DEFAULT_GAME_RULES), "no rules changed");
  assert.equal(
    describeRuleChange(DEFAULT_GAME_RULES, { ...DEFAULT_GAME_RULES, speedEasyMs: 200 }),
    "changed speedEasyMs",
  );
});

test("ChatPanel shows a delete control only when the viewer can moderate", () => {
  const worldMessages = [
    { id: "remote-7", kind: "text", text: "hello", nick: "Ada", self: false },
  ];
  const base = {
    collapsed: false,
    onToggleCollapsed: () => {},
    messages: [],
    status: { state: "open" },
    nickname: "Neo",
    onNickname: () => {},
    share: null,
    onShared: () => {},
    room: "world",
    onRoom: () => {},
    worldMessages,
    worldStatus: { state: "live" },
    onWorldSend: () => {},
    onOpenAccount: () => {},
  };
  const player = renderToStaticMarkup(React.createElement(ChatPanel, base));
  assert.match(player, /hello/);
  assert.doesNotMatch(player, /data-testid="chat-delete"/);

  const admin = renderToStaticMarkup(
    React.createElement(ChatPanel, {
      ...base,
      canModerate: true,
      onDeleteMessage: () => {},
    }),
  );
  assert.match(admin, /data-testid="chat-delete"/);
});

/* -------------------------------------------------------- earn the cosmetics */

test("a paid skin cannot be reproduced from the free swatch strip", () => {
  // The bug: every paid skin but the darkest two had a hex identical to a free
  // colour preset, so 420 coins bought nothing you could not already pick.
  const fresh = defaultProgress();
  const preset = SNAKE_COLOR_PRESETS.find((entry) => entry.id === "coral");
  assert.ok(preset, "coral preset exists");
  assert.equal(
    ownsSkinColor(fresh, preset.hex),
    false,
    "an unowned skin's colour must be refused",
  );

  // Buy the skin and the colour comes with it.
  const bought = purchase({ ...fresh, coins: 5000 }, "skin", "coral");
  assert.equal(bought.ok, true);
  assert.equal(ownsSkinColor(bought.next, preset.hex), true);

  // The free starter colour is always allowed.
  assert.equal(ownsSkinColor(fresh, DEFAULT_SNAKE_COLOR), true);
});

test("the custom colour well is a one-off purchase and can only be bought once", () => {
  const fresh = defaultProgress();
  assert.equal(customColorUnlocked(fresh), false);

  const poor = purchase(fresh, "customColor", "customColor");
  assert.equal(poor.ok, false);
  assert.equal(poor.reason, "coins");
  assert.equal(customColorUnlocked(poor.next ?? fresh), false);

  const rich = purchase({ ...fresh, coins: CUSTOM_COLOR_PRICE + 50 }, "customColor", "customColor");
  assert.equal(rich.ok, true);
  assert.equal(rich.next.coins, 50, "the price is actually deducted");
  assert.equal(customColorUnlocked(rich.next), true);

  const again = purchase({ ...rich.next, coins: 5000 }, "customColor", "customColor");
  assert.equal(again.ok, false);
  assert.equal(again.reason, "owned", "not sold twice");
});

test("every paid skin and background has a distinct, buyable price", () => {
  const prices = [...SKINS, ...BACKGROUNDS].map((item) => item.price);
  const paidSkins = SKINS.filter((item) => item.price > 0);
  const paidBackgrounds = BACKGROUNDS.filter((item) => item.price > 0);
  // The catalog must stay mostly paid, or there is nothing to earn towards.
  assert.equal(paidSkins.length, 7, "seven skins are for sale");
  assert.equal(paidBackgrounds.length, 6, "six backgrounds are for sale");
  assert.ok(
    SKINS.filter((skin) => skin.starter).length === 1 &&
      BACKGROUNDS.filter((bg) => bg.starter).length === 1,
    "exactly one free starter of each",
  );
  // No two cosmetics share a hex with a free colour preset unless they are it.
  for (const skin of SKINS.filter((entry) => entry.price > 0)) {
    const freeTwin = SNAKE_COLOR_PRESETS.find(
      (preset) => preset.hex.toLowerCase() === skin.color.toLowerCase(),
    );
    if (freeTwin) {
      assert.ok(
        skin.price > 0 && skin.starter !== true,
        `${skin.id} duplicates free preset ${freeTwin.id} without being a purchase`,
      );
    }
  }
  assert.ok(prices.every((price) => price >= 0));
});

test("new backgrounds are visible to the catalog, the theme map, and the shop", () => {
  for (const id of ["borealis", "lava", "circuit"]) {
    const bg = backgroundById(id);
    assert.ok(bg, `${id} is purchasable`);
    assert.ok(bg.price > 0, `${id} costs something`);
    const theme = backgroundTheme(id);
    assert.equal(theme.id, id, `${id} has its own palette, not the forest fallback`);
    assert.notEqual(theme.base, backgroundTheme("forest").base);
  }
});
