import { createContext, createElement, useContext, type ReactNode } from "react";
import type { EggKind } from "./easterEggs";
import type { Mode } from "./engine";
import type { GameRules } from "./rules";

export type ColorNameKey =
  | "lime"
  | "mint"
  | "cyan"
  | "blue"
  | "violet"
  | "magenta"
  | "coral"
  | "gold"
  | "custom";

export const LANGUAGE_CODES = [
  "en",
  "zh-TW",
  "ja",
  "ko",
  "es",
  "fr",
  "de",
  "pt",
] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export type LanguageMeta = {
  code: LanguageCode;
  shortLabel: string;
  nativeName: string;
  englishName: string;
  cjk?: boolean;
};

export const LANGUAGES: readonly LanguageMeta[] = [
  { code: "en", shortLabel: "EN", nativeName: "English", englishName: "English" },
  {
    code: "zh-TW",
    shortLabel: "繁中",
    nativeName: "繁體中文",
    englishName: "Traditional Chinese",
    cjk: true,
  },
  {
    code: "ja",
    shortLabel: "日本語",
    nativeName: "日本語",
    englishName: "Japanese",
    cjk: true,
  },
  {
    code: "ko",
    shortLabel: "한국어",
    nativeName: "한국어",
    englishName: "Korean",
    cjk: true,
  },
  { code: "es", shortLabel: "ES", nativeName: "Español", englishName: "Spanish" },
  { code: "fr", shortLabel: "FR", nativeName: "Français", englishName: "French" },
  { code: "de", shortLabel: "DE", nativeName: "Deutsch", englishName: "German" },
  {
    code: "pt",
    shortLabel: "PT",
    nativeName: "Português",
    englishName: "Portuguese",
  },
];

export function normalizeLanguage(value: unknown): LanguageCode {
  if (typeof value !== "string") return DEFAULT_LANGUAGE;
  const trimmed = value.trim();
  const exact = LANGUAGES.find((item) => item.code === trimmed);
  if (exact) return exact.code;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("zh")) return "zh-TW";
  const prefix = LANGUAGES.find(
    (item) => item.code.toLowerCase() === lower || lower.startsWith(`${item.code.toLowerCase()}-`),
  );
  return prefix ? prefix.code : DEFAULT_LANGUAGE;
}

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((item) => item.code === code) ?? LANGUAGES[0];
}

export type RuleCopy = {
  label: string;
  hint: string;
};

export type Translations = {
  skipToGame: string;
  arcadeControls: string;
  howToPlay: string;
  language: {
    label: string;
    menuLabel: string;
    buttonAria: (current: string) => string;
  };
  theme: {
    switchLight: string;
    switchDark: string;
    titleDark: string;
    titleLight: string;
    darkMode: string;
    lightMode: string;
    on: string;
    off: string;
  };
  sound: {
    mute: string;
    enable: string;
    on: string;
    off: string;
  };
  music: {
    mute: string;
    enable: string;
    on: string;
    off: string;
  };
  rulesButton: {
    label: string;
    aria: string;
    title: string;
  };
  collection: {
    title: string;
    cartridgeNo: string;
    verifiedTitle: string;
    soloTitle: string;
    sealedBuild: string;
    resetMode: string;
    soloArcade: string;
    cabinetReset: string;
    disabledSession: string;
    savedNormally: string;
  };
  hud: {
    cabinetAria: string;
    screenAria: string;
    money: string;
    best: string;
    survival: string;
    survivalAria: (seconds: number) => string;
    resumeAria: string;
    pauseAria: string;
    pauseTitle: string;
    enterFullscreenAria: string;
    exitFullscreenAria: string;
    enterFullscreenTitle: string;
    exitFullscreenTitle: string;
  };
  start: {
    forestAlt: string;
    eyebrow: string;
    secretTitleTooltip: string;
    tagline: string;
    startGame: string;
    orPress: string;
    press: string;
    spaceKey: string;
    tapToPlay: string;
  };
  paused: {
    eyebrow: string;
    title: string;
    body: string;
    resume: string;
    restartAria: string;
    restart: string;
    backToTitle: string;
  };
  end: {
    newBest: string;
    runComplete: string;
    youWin: string;
    gameOver: string;
    coins: string;
    applesCount: (count: number) => string;
    survived: (clock: string) => string;
    survivalPay: (coins: number) => string;
    modeLabel: (modeName: string) => string;
    openBoardAria: string;
    topOfBoard: string;
    rankOnBoard: (rank: number) => string;
    playAgain: string;
    backToTitle: string;
  };
  status: {
    recoveryGrace: string;
    ready: string;
    playing: string;
    paused: string;
    over: string;
    won: string;
    graceActive: string;
    graceTitle: string;
  };
  touch: {
    aria: string;
    swipe: string;
    directions: string;
  };
  controls: {
    aria: string;
    heading: string;
    or: string;
    move: string;
    pauseResumeAria: string;
    pause: string;
    resume: string;
    restartAria: string;
    restart: string;
    colorAria: string;
    color: string;
    boardAria: string;
    localLeaderboard: string;
  };
  footer: {
    noCoins: string;
    firewall: string;
    embedded: string;
    devMode: string;
    firewallOff: string;
  };
  srStatus: {
    ready: (modeName: string) => string;
    active: (status: string, score: number, fragments: number) => string;
  };
  modes: Record<
    Mode,
    {
      label: string;
      description: string;
      track: string;
    }
  >;
  colors: Record<ColorNameKey, string>;
  side: {
    panelAria: string;
    difficultyTitle: string;
    difficultyOptionAria: (modeName: string) => string;
    trackTitle: (trackName: string) => string;
    snakeColorTitle: string;
    presetsAria: string;
    swatchAria: (colorName: string) => string;
    customColorAria: string;
    customColorTitle: string;
    customLabel: string;
    resetAria: string;
    resetTitle: string;
    resetLabel: string;
    leaderboardTitle: string;
    localBadge: string;
    savedRunsCaption: (count: number) => string;
    emptyRunsCaption: string;
    topFiveCaption: string;
    colMode: string;
    colScore: string;
    customRulesAria: string;
    customRulesPrefix: string;
    privateNote: string;
    viewAllAria: string;
    viewAll: string;
    goldenBiteTitle: string;
    nextOne: string;
    inCount: (count: number) => string;
    progressAria: string;
    statApples: string;
    statLength: string;
    statPace: string;
    statMoney: string;
    statMoneyTitle: string;
    statFragments: string;
    statFragmentsTitle: string;
    guideSummary: (
      money: number,
      rules: GameRules,
      graceSeconds: string,
    ) => string;
  };
  dialogs: {
    closeAria: string;
    kickerScores: string;
    kickerRules: string;
    kickerHelp: string;
    helpTitle: string;
    helpIntro: (
      startingLength: number,
      wallCost: number,
      minimumLength: number,
    ) => string;
    helpSteer: string;
    helpArrows: string;
    helpPauseResume: string;
    helpRestart: string;
    helpLeaderboard: string;
    helpSnakeColor: string;
    helpGameRules: string;
    helpOnMobile: string;
    helpSwipeAny: string;
    helpBiteTitle: string;
    helpBiteBody: (rules: GameRules) => string;
    helpGoldenBody: (rules: GameRules) => string;
    helpPrivacyTitle: string;
    helpPrivacyBody: string;
    helpGotIt: string;
    switchTitle: string;
    switchIntro: (modeName: string) => { before: string; mode: string; after: string };
    switchStart: (modeName: string) => string;
    switchKeep: string;
  };
  chat: {
    button: string;
    openAria: string;
    collapseAria: string;
    expandAria: string;
    panelAria: string;
    title: string;
    subtitle: string;
    statusLocal: string;
    statusError: string;
    localTitle: string;
    localBody: string;
    nicknameLabel: string;
    nicknamePlaceholder: string;
    nicknameSave: string;
    nicknameChange: string;
    nicknameInvalid: string;
    messageAria: string;
    messagePlaceholder: string;
    send: string;
    shareScore: string;
    shareScoreHint: string;
    sharedNotice: string;
    emptyTitle: string;
    emptyBody: string;
    scoreCardLabel: (modeName: string) => string;
    scoreCardCoins: string;
    scoreCardApples: (count: number) => string;
    scoreCardCustom: string;
    privacyNote: string;
    rateLimited: string;
    sendFailed: string;
    newMessages: (count: number) => string;
    you: string;
    lobbyDevice: string;
    lobbyWorld: string;
    lobbyAria: string;
    statusWorldLive: string;
    statusConnecting: string;
    statusOffline: string;
    statusWorldSignedOut: string;
    signInToChat: string;
    signInToChatBody: string;
    signInToChatCta: string;
    worldNick: string;
    worldEmptyTitle: string;
    worldEmptyBody: string;
  };
  leaderboard: {
    title: string;
    subtitle: string;
    localBadge: string;
    summaryAria: string;
    personalBest: string;
    classicBest: string;
    savedRuns: string;
    modesPlayed: string;
    filterDifficultyAria: string;
    filterRuleSetAria: string;
    all: string;
    allRules: string;
    classic: string;
    custom: string;
    clear: string;
    confirmAria: string;
    confirmPrompt: (count: number) => string;
    confirmYes: string;
    confirmNo: string;
    tableAria: string;
    tableCaption: string;
    colRank: string;
    colMode: string;
    colApples: string;
    colWhen: string;
    colScore: string;
    justNow: string;
    minutesAgo: (m: number) => string;
    hoursAgo: (h: number) => string;
    daysAgo: (d: number) => string;
    emptyFirst: string;
    emptyFiltered: (ruleLabel: string, modeLabel: string) => string;
    emptyFirstHint: string;
    emptyFilteredHint: string;
    footnote: string;
  };
  rulesDialog: {
    title: string;
    subtitle: string;
    customLabel: string;
    presetsAria: string;
    presets: {
      classic: string;
      goldRush: string;
      highStakes: string;
    };
    groups: {
      speed: string;
      money: string;
      length: string;
      grace: string;
    };
    fields: Record<keyof GameRules, RuleCopy>;
    exactAria: (label: string) => string;
    exactTitle: (label: string) => string;
    note: string;
    resetClassic: string;
    done: string;
  };
  eggs: {
    secretFound: string;
    items: Record<EggKind, { title: string; message: string }>;
  };
  menu: {
    aria: string;
    tabs: {
      levels: string;
      shop: string;
      closet: string;
      settings: string;
    };
    levelLabel: (level: number) => string;
    worldLabel: (world: number) => string;
    xpLabel: (into: number, need: number) => string;
    coinsLabel: (coins: number) => string;
    nextUnlock: (level: number) => string;
    worldClear: string;
    worldTwoLocked: (level: number) => string;
    worldTwoUnlocked: string;
    worldOneName: string;
    worldTwoName: string;
    levelTrackAria: string;
    milestoneEvery: (step: number) => string;
    levelBadge: (level: number) => string;
    xpShort: (xp: number) => string;
    coinShort: (coins: number) => string;
    shopTitle: string;
    shopSubtitle: string;
    shopSkins: string;
    shopBackgrounds: string;
    shopPowerUps: string;
    shopAuras: string;
    buy: string;
    buyAria: (name: string, price: number) => string;
    owned: string;
    equipped: string;
    equip: string;
    equipAria: (name: string) => string;
    needCoins: string;
    purchased: (name: string) => string;
    notEnoughCoins: string;
    /** Sign-in control in the site header. */
    headerSignIn: string;
    headerAccountHint: string;
    uploadBackgroundTitle: string;
    uploadBackgroundBody: string;
    uploadBackgroundCta: string;
    customBackgroundLabel: string;
    removeBackground: string;
    uploadBackgroundTooBig: string;
    uploadBackgroundBadType: string;
    uploadBackgroundFailed: string;
    uploadBackgroundSaved: string;
    colorLocked: string;
    alreadyOwned: string;
    purchaseFailed: string;
    customColorLabel: string;
    powerUpSlots: (used: number, total: number) => string;
    closetTitle: string;
    closetSubtitle: string;
    closetSkinLegend: string;
    closetBackgroundLegend: string;
    closetPowerLegend: string;
    backgroundForest: string;
    backgroundMidnight: string;
    backgroundSunset: string;
    backgroundCandy: string;
    backgroundBorealis: string;
    backgroundLava: string;
    backgroundCircuit: string;
    powerExtraGrace: string;
    powerExtraGraceNote: string;
    powerHeadStart: string;
    powerHeadStartNote: string;
    powerGoldenTouch: string;
    powerGoldenTouchNote: string;
    lockedSkin: string;
    lockedBackground: string;
    closetAuraLegend: string;
    auraNone: string;
    auraAurora: string;
    auraEmber: string;
    auraDream: string;
    auraVoid: string;
    lockedAura: string;
    achievementsTitle: string;
    achievementsProgress: (unlocked: number, total: number) => string;
    achievementNames: Record<string, string>;
    achievementNotes: Record<string, string>;
    achievementUnlocked: (name: string) => string;
    achievementReward: (coins: number) => string;
    settingsTitle: string;
    settingsAudio: string;
    /** Sub-tab labels for the split Settings screen. */
    settingsSections: {
      play: string;
      audio: string;
      account: string;
      admin: string;
    };
    settingsLook: string;
    settingsLanguage: string;
    settingsNightmare: string;
    nightmareOn: string;
    nightmareOff: string;
    nightmareSecret: string;
    nightmareLocked: string;
    nightmareHint: string;
    nightmareSpeed: string;
    nightmareTrail: string;
    resetProgress: string;
    resetProgressAria: string;
    resetConfirm: string;
    resetCancel: string;
    progressSaved: string;
    statsTitle: string;
    statRuns: string;
    statApples: string;
    statBest: string;
    statGolden: string;
    statNightmare: string;
    nextLevel: (xp: number) => string;
    maxLevel: string;
    worldTwoBanner: string;
    worldTwoBannerBody: string;
    coinEarn: (coins: number, xp: number) => string;
    levelUp: (level: number) => string;
    locked: string;
    skinNames: Record<string, string>;
    skinNotes: Record<string, string>;
    levelNames: Record<string, string>;
    buildStampAria: string;
    buildStampTitle: string;
  };
};

const en: Translations = {
  skipToGame: "Skip to game",
  arcadeControls: "Arcade controls",
  howToPlay: "How to play",
  language: {
    label: "Language",
    menuLabel: "Select language",
    buttonAria: (current) => `Language: ${current}`,
  },
  theme: {
    switchLight: "Switch to light mode",
    switchDark: "Switch to dark mode",
    titleDark: "Dark mode active. Switch to light mode.",
    titleLight: "Light mode active. Switch to dark mode.",
    darkMode: "Dark mode",
    lightMode: "Light mode",
    on: "On",
    off: "Off",
  },
  sound: {
    mute: "Mute sound",
    enable: "Enable sound",
    on: "Sound on",
    off: "Sound off",
  },
  music: {
    mute: "Mute music",
    enable: "Enable music",
    on: "Music on",
    off: "Music off",
  },
  rulesButton: {
    label: "Rules",
    aria: "Game rules",
    title: "Game rules (G)",
  },
  collection: {
    title: "Arcade collection",
    cartridgeNo: "No. 001",
    verifiedTitle: "Build integrity verified",
    soloTitle: "Single-player arcade",
    sealedBuild: "Sealed build",
    resetMode: "Reset mode",
    soloArcade: "Solo arcade",
    cabinetReset: "Cabinet reset",
    disabledSession: "Local scores are disabled for this session.",
    savedNormally: "New runs in this session will be saved normally.",
  },
  hud: {
    cabinetAria: "Snakebyte arcade cabinet",
    screenAria: "Snakebyte game screen",
    money: "Money",
    best: "Best",
    survival: "Survival",
    survivalAria: (seconds) => `Survival pay: ${seconds} seconds alive this run`,
    resumeAria: "Resume game",
    pauseAria: "Pause game",
    pauseTitle: "Pause or resume (Space)",
    enterFullscreenAria: "Enter fullscreen",
    exitFullscreenAria: "Exit fullscreen",
    enterFullscreenTitle: "Fullscreen",
    exitFullscreenTitle: "Exit fullscreen",
  },
  start: {
    forestAlt:
      "A bright green pixel snake meets a red apple in a moonlit mountain forest.",
    eyebrow: "Arcade original",
    secretTitleTooltip: "The cabinet keeps a few secrets.",
    tagline: "Eat. Grow. Beat your best.",
    startGame: "Start game",
    orPress: "or press",
    press: "press",
    spaceKey: "Space",
    tapToPlay: "Tap to play",
  },
  paused: {
    eyebrow: "Run on hold",
    title: "Paused",
    body: "Your next bite can wait.",
    resume: "Resume",
    restartAria: "Restart paused run",
    restart: "Restart run",
    backToTitle: "Back to title",
  },
  end: {
    newBest: "New personal best",
    runComplete: "Run complete",
    youWin: "You win!",
    gameOver: "Game over",
    coins: "Coins",
    applesCount: (count) => `${count} ${count === 1 ? "apple" : "apples"}`,
    survived: (clock) => `Survived ${clock}`,
    survivalPay: (coins) => `+${coins} survival coins`,
    modeLabel: (modeName) => `${modeName} mode`,
    openBoardAria: "Open local leaderboard",
    topOfBoard: "Top of the board",
    rankOnBoard: (rank) => `On the board at #${rank}`,
    playAgain: "Play again",
    backToTitle: "Back to title",
  },
  status: {
    recoveryGrace: "Recovery grace",
    ready: "Awaiting input",
    playing: "Run in progress",
    paused: "Game paused",
    over: "Run complete",
    won: "Board cleared",
    graceActive: "Grace active",
    graceTitle: "Wall and body bumps are free until grace expires",
  },
  touch: {
    aria: "Touch steering instructions",
    swipe: "Swipe to steer",
    directions: "Up · Down · Left · Right",
  },
  controls: {
    aria: "Keyboard shortcuts",
    heading: "Controls",
    or: "or",
    move: "Move",
    pauseResumeAria: "Pause or resume run",
    pause: "Pause",
    resume: "Resume",
    restartAria: "Restart run",
    restart: "Restart",
    colorAria: "Cycle snake color",
    color: "Color",
    boardAria: "Open local leaderboard",
    localLeaderboard: "Local leaderboard",
  },
  footer: {
    noCoins: "No coins required",
    firewall: "Firewall",
    embedded: "Embedded",
    devMode: "Dev mode",
    firewallOff: "Firewall off",
  },
  srStatus: {
    ready: (modeName) => `Ready. ${modeName} difficulty. Press Space to start.`,
    active: (status, score, fragments) =>
      `${status}. Score ${score}. ${fragments} fragments left.`,
  },
  modes: {
    easy: {
      label: "Easy",
      description: "Steady and forgiving",
      track: "Meadow Walk",
    },
    medium: {
      label: "Medium",
      description: "Quick, lively corners",
      track: "Neon Groove",
    },
    hard: {
      label: "Hard",
      description: "Blistering pace",
      track: "Boss Overdrive",
    },
  },
  colors: {
    lime: "Lime",
    mint: "Mint",
    cyan: "Cyan",
    blue: "Blue",
    violet: "Violet",
    magenta: "Magenta",
    coral: "Coral",
    gold: "Gold",
    custom: "Custom",
  },
  side: {
    panelAria: "Game settings and local leaderboard",
    difficultyTitle: "Difficulty",
    difficultyOptionAria: (modeName) => `${modeName} difficulty`,
    trackTitle: (trackName) => `Soundtrack: ${trackName}`,
    snakeColorTitle: "Snake color",
    presetsAria: "Snake color presets",
    swatchAria: (colorName) => `${colorName} snake color`,
    customColorAria: "Custom snake color",
    customColorTitle: "Choose a custom snake color",
    customLabel: "Custom",
    resetAria: "Reset snake color to Lime",
    resetTitle: "Reset to Lime",
    resetLabel: "Reset",
    leaderboardTitle: "Leaderboard",
    localBadge: "Local",
    savedRunsCaption: (count) =>
      `${count} ${count === 1 ? "run" : "runs"} saved on this device`,
    emptyRunsCaption: "Your best runs on this device",
    topFiveCaption: "Your top five local scores on this device",
    colMode: "Mode",
    colScore: "Score",
    customRulesAria: "Custom rules",
    customRulesPrefix: "Custom rules",
    privateNote: "Private to this browser",
    viewAllAria: "View all local scores",
    viewAll: "View all",
    goldenBiteTitle: "Golden bite",
    nextOne: "Next one",
    inCount: (count) => `In ${count}`,
    progressAria: "Progress to the next golden apple",
    statApples: "Apples",
    statLength: "Length",
    statPace: "Pace",
    statMoney: "Money",
    statMoneyTitle: "Money earned for a regular apple on this difficulty",
    statFragments: "Fragments",
    statFragmentsTitle: "Extra collision-recovery fragments",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} coins/apple · golden every ${rules.goldenEvery} · ${rules.goldenMultiplier}× · ${rules.startingLength}–${rules.maxLength} length · +${rules.growthPerApple}/apple · ${rules.wallCost} collision cost · ${graceSeconds}s grace`,
  },
  dialogs: {
    closeAria: "Close dialog",
    kickerScores: "Snakebyte / Local scoreboard",
    kickerRules: "Snakebyte / Rulebook",
    kickerHelp: "Snakebyte / Field manual",
    helpTitle: "How to play",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `You start with ${startingLength} chunky segments and a clear run to the first apple. Eat to grow. A wall or body hit costs ${wallCost === 1 ? "a fragment" : `${wallCost} fragments`} and grants brief grace; at the minimum safe length (${minimumLength}), another collision ends the run. The pace climbs as you eat.`,
    helpSteer: "Steer",
    helpArrows: "Arrows",
    helpPauseResume: "Pause / resume",
    helpRestart: "Instant restart",
    helpLeaderboard: "Leaderboard",
    helpSnakeColor: "Snake color",
    helpGameRules: "Game rules",
    helpOnMobile: "On mobile",
    helpSwipeAny: "Swipe in any direction",
    helpBiteTitle: "Every bite counts.",
    helpBiteBody: (rules) =>
      `Easy: ${rules.moneyEasy} pts. Medium: ${rules.moneyMedium}. Hard: ${rules.moneyHard}.`,
    helpGoldenBody: (rules) =>
      `Every ${rules.goldenEvery === 5 ? "fifth" : `${rules.goldenEvery}th`} apple is golden and worth ${rules.goldenMultiplier}x points.`,
    helpPrivacyTitle: "Private by design.",
    helpPrivacyBody:
      "No account, no network requests. Your local leaderboard and chosen color stay in this browser.",
    helpGotIt: "Got it",
    switchTitle: "Switch mode?",
    switchIntro: (modeName) => ({
      before: "Start a new run on ",
      mode: modeName,
      after: ". Your current run will end.",
    }),
    switchStart: (modeName) => `Start ${modeName}`,
    switchKeep: "Keep this run",
  },
  chat: {
    button: "Chat",
    openAria: "Open live chat",
    collapseAria: "Collapse live chat",
    expandAria: "Expand live chat",
    panelAria: "Live chat with other players",
    title: "Live chat",
    subtitle: "This lobby",
    statusLocal: "On this device",
    statusError: "Chat unavailable",
    localTitle: "Chat lives on this device",
    localBody: "Messages are saved in this browser and show up in every Snakebyte tab here. Nothing is sent to a server.",
    nicknameLabel: "Nickname",
    nicknamePlaceholder: "Your name",
    nicknameSave: "Save",
    nicknameChange: "Change",
    nicknameInvalid: "Pick a nickname first",
    messageAria: "Chat message",
    messagePlaceholder: "Say something…",
    send: "Send",
    shareScore: "Share Score",
    shareScoreHint: "Finish a run to share a score",
    sharedNotice: "Score shared in chat",
    emptyTitle: "No messages yet",
    emptyBody: "Say hi, or post your best run.",
    scoreCardLabel: (modeName) => `shared a ${modeName} run`,
    scoreCardCoins: "coins",
    scoreCardApples: (count) => `${count} apples`,
    scoreCardCustom: "Custom rules",
    privacyNote: "Public to everyone in this lobby. Keep personal details out.",
    rateLimited: "Slow down a moment.",
    sendFailed: "Message failed. Check your connection.",
    newMessages: (count) => `${count} new`,
    you: "You",
    lobbyDevice: "This device",
    lobbyWorld: "World",
    lobbyAria: "Choose a lobby",
    statusWorldLive: "Live",
    statusConnecting: "Connecting…",
    statusOffline: "Reconnecting",
    statusWorldSignedOut: "Sign in",
    signInToChat: "Sign in to chat with everyone",
    signInToChatBody:
      "The world lobby connects players anywhere in the world. Sign in with an email account to join — your nickname comes from your account.",
    signInToChatCta: "Open account settings",
    worldNick: "You",
    worldEmptyTitle: "The world lobby is quiet",
    worldEmptyBody: "Say hello — anyone playing Snakebyte can read it.",
  },
  leaderboard: {
    title: "Leaderboard",
    subtitle: "Your best runs, saved only in this browser.",
    localBadge: "Local",
    summaryAria: "Leaderboard summary",
    personalBest: "Personal best",
    classicBest: "Classic best",
    savedRuns: "Saved runs",
    modesPlayed: "Modes played",
    filterDifficultyAria: "Filter local leaderboard by difficulty",
    filterRuleSetAria: "Filter local leaderboard by rule set",
    all: "All",
    allRules: "All rules",
    classic: "Classic",
    custom: "Custom",
    clear: "Clear",
    confirmAria: "Confirm clear scores",
    confirmPrompt: (count) =>
      `Clear all ${count} saved runs? This only affects this browser and cannot be undone.`,
    confirmYes: "Clear scores",
    confirmNo: "Cancel",
    tableAria: "Local high scores",
    tableCaption: "Your top runs on this device, ranked by score",
    colRank: "Rank",
    colMode: "Mode",
    colApples: "Apples",
    colWhen: "When",
    colScore: "Score",
    justNow: "Just now",
    minutesAgo: (m) => `${m}m ago`,
    hoursAgo: (h) => `${h}h ago`,
    daysAgo: (d) => `${d}d ago`,
    emptyFirst: "Your first run sets the pace.",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `No ${ruleLabel ? `${ruleLabel} ` : ""}${modeLabel ? `${modeLabel} ` : ""}runs yet.`,
    emptyFirstHint: "Every completed run is saved here automatically.",
    emptyFilteredHint: "Try another filter or finish a new run.",
    footnote:
      "Stored in this browser only. No account, no rankings from other players, and no network connection. Hover a Custom badge to inspect its rule set.",
  },
  rulesDialog: {
    title: "Game rules",
    subtitle: "Full control. Changes start a fresh run.",
    customLabel: "Custom",
    presetsAria: "Rule presets",
    presets: {
      classic: "Classic",
      goldRush: "Gold rush",
      highStakes: "High stakes",
    },
    groups: {
      speed: "Speed",
      money: "Money",
      length: "Length",
      grace: "Grace & collisions",
    },
    fields: {
      speedEasyMs: {
        label: "Easy tick",
        hint: "Milliseconds per Easy step. Lower is faster.",
      },
      speedMediumMs: {
        label: "Medium tick",
        hint: "Milliseconds per Medium step.",
      },
      speedHardMs: {
        label: "Hard tick",
        hint: "Milliseconds per Hard step.",
      },
      speedRampPercent: {
        label: "Speed ramp",
        hint: "Percent gained every four apples; set 0 for constant speed.",
      },
      moneyEasy: {
        label: "Easy money",
        hint: "Coins earned for one ordinary apple on Easy.",
      },
      moneyMedium: {
        label: "Medium money",
        hint: "Coins earned for one ordinary apple on Medium.",
      },
      moneyHard: {
        label: "Hard money",
        hint: "Coins earned for one ordinary apple on Hard.",
      },
      goldenEvery: {
        label: "Golden apple rate",
        hint: "Collect every Nth apple to trigger a golden bonus.",
      },
      goldenMultiplier: {
        label: "Golden bonus",
        hint: "Money multiplier applied to a golden apple.",
      },
      startingLength: {
        label: "Starting length",
        hint: "Segments on a fresh run; long snakes open facing up.",
      },
      maxLength: {
        label: "Maximum length",
        hint: "The snake stops growing at this cap, but still scores.",
      },
      minimumLength: {
        label: "Minimum length",
        hint: "A wall or body hit below this safe length ends the run.",
      },
      growthPerApple: {
        label: "Growth per apple",
        hint: "Extra segments are added smoothly over following ticks.",
      },
      wallCost: {
        label: "Collision cost",
        hint: "Fragments lost when a wall or body hit is recovered.",
      },
      wallGraceMs: {
        label: "Collision grace",
        hint: "Exact milliseconds when extra wall and body bumps are free.",
      },
    },
    exactAria: (label) => `${label} exact value`,
    exactTitle: (label) => `Enter an exact ${label.toLowerCase()} value`,
    note: "Scores are tagged with the exact rules used, so custom runs stay valid on the local leaderboard. Pause, color, audio, and security settings are unchanged.",
    resetClassic: "Reset to Classic",
    done: "Done",
  },
  eggs: {
    secretFound: "Secret found",
    items: {
      rainbow: {
        title: "Rainbow run",
        message:
          "Chromatic coils engaged. The snake is cycling the whole arcade palette.",
      },
      pixelParty: {
        title: "Pixel party",
        message: "You found the cabinet's hidden confetti switch.",
      },
      chromaMaster: {
        title: "Chroma master",
        message: "Every preset in perfect order. The cabinet salutes you.",
      },
      goldRush: {
        title: "Gold rush",
        message: "Three golden apples in one run. Legendary.",
      },
      byteCabinet: {
        title: "Byte unlocked",
        message: "A secret from the old arcade cabinets.",
      },
    },
  },
  menu: {
    aria: "Game menu",
    tabs: {
      levels: "Levels",
      shop: "Shop",
      closet: "Closet",
      settings: "Settings",
    },
    levelLabel: (level) => `Level ${level}`,
    worldLabel: (world) => `World ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `${coins} coins`,
    nextUnlock: (level) => `World 2 unlocks at level ${level}`,
    worldClear: "World 1 cleared",
    worldTwoLocked: (level) => `Level ${level} to unlock World 2`,
    worldTwoUnlocked: "World 2 unlocked",
    worldOneName: "Neon Meadow",
    worldTwoName: "Ultraviolet Depths",
    levelTrackAria: "Level progress",
    milestoneEvery: (step) => `A new milestone every ${step} levels`,
    levelBadge: (level) => `Lv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "Shop",
    shopSubtitle: "Spend the coins you earn while playing.",
    shopSkins: "Skins",
    shopBackgrounds: "Backgrounds",
    shopPowerUps: "Power-ups",
    shopAuras: "Auras",
    buy: "Buy",
    buyAria: (name, price) => `Buy ${name} for ${price} coins`,
    owned: "Owned",
    equipped: "Equipped",
    equip: "Equip",
    equipAria: (name) => `Equip ${name}`,
    needCoins: "Need more coins",
    purchased: (name) => `${name} purchased`,
    notEnoughCoins: "Not enough coins yet. Keep playing!",
    colorLocked: "That colour comes with a skin. Buy it in the Shop first.",
    headerSignIn: "Sign in",
    headerAccountHint: "Sign in to save progress across devices",
    uploadBackgroundTitle: "Your own picture",
    uploadBackgroundBody: "Upload a photo to play over. It stays on this device.",
    uploadBackgroundCta: "Upload picture",
    customBackgroundLabel: "My picture",
    removeBackground: "Remove",
    uploadBackgroundTooBig: "That picture is too large — try a smaller one.",
    uploadBackgroundBadType: "That file type is not supported — use JPEG, PNG, or WebP.",
    uploadBackgroundFailed: "That picture could not be read.",
    uploadBackgroundSaved: "Picture set as your background.",
    alreadyOwned: "Already yours.",
    purchaseFailed: "That purchase did not go through.",
    customColorLabel: "Any colour",
    powerUpSlots: (used, total) => `${used} of ${total} slots used`,
    closetTitle: "Closet",
    closetSubtitle: "Pick the look you take into the arcade.",
    closetSkinLegend: "Snake skin",
    closetBackgroundLegend: "Background",
    closetPowerLegend: "Power-ups",
    backgroundForest: "Forest",
    backgroundMidnight: "Midnight",
    backgroundSunset: "Sunset",
    backgroundCandy: "Candy",
    backgroundBorealis: "Borealis",
    backgroundLava: "Lava",
    backgroundCircuit: "Circuit",
    powerExtraGrace: "Extra Grace",
    powerExtraGraceNote: "Adds 0.6s of recoverable wall grace.",
    powerHeadStart: "Head Start",
    powerHeadStartNote: "Starts every run two segments longer.",
    powerGoldenTouch: "Golden Touch",
    powerGoldenTouchNote: "Golden apples appear one bite sooner.",
    lockedSkin: "Buy this skin in the Shop",
    lockedBackground: "Buy this background in the Shop",
    closetAuraLegend: "Glow aura",
    auraNone: "No aura",
    auraAurora: "Aurora",
    auraEmber: "Ember",
    auraDream: "Dream",
    auraVoid: "Void",
    lockedAura: "Buy this aura in the Shop",
    achievementsTitle: "Achievements",
    achievementsProgress: (unlocked, total) => `${unlocked} of ${total} unlocked`,
    achievementNames: {
      firstBite: "First Bite",
      appleTen: "Apple Picker",
      appleHundred: "Century Crunch",
      runFive: "Regular",
      scoreThousand: "Four Digits",
      levelTen: "Getting Somewhere",
      levelFifty: "Halfway There",
      worldTwo: "Through the Gate",
      goldenTen: "Gold Digger",
      nightmareFirst: "Sweet Dreams",
      nightmareAce: "Night Terror",
      victory: "Champion",
      shopper: "First Purchase",
      collector: "Complete Set",
      glowUp: "Glow Up",
      survivor: "Still Breathing",
      endurance: "Marathon",
    },
    achievementNotes: {
      firstBite: "Eat your first apple.",
      appleTen: "Eat 10 apples in total.",
      appleHundred: "Eat 100 apples in total.",
      runFive: "Finish five runs.",
      scoreThousand: "Score 1,000 in one run.",
      levelTen: "Reach level 10.",
      levelFifty: "Reach level 50.",
      worldTwo: "Reach level 100 and open World 2.",
      goldenTen: "Catch 10 golden apples.",
      nightmareFirst: "Survive a Nightmare run.",
      nightmareAce: "Score 500 in Nightmare Mode.",
      victory: "Win a run.",
      shopper: "Buy three things from the Shop.",
      collector: "Own every skin and background.",
      glowUp: "Own three auras.",
      survivor: "Survive 60 seconds in one run.",
      endurance: "Survive ten minutes in total.",
    },
    achievementUnlocked: (name) => `${name} unlocked`,
    achievementReward: (coins) => `+${coins} coins`,
    settingsTitle: "Settings",
    settingsAudio: "Audio",
    settingsSections: { play: "Play", audio: "Audio & look", account: "Account", admin: "Admin" },
    settingsLook: "Look",
    settingsLanguage: "Language",
    settingsNightmare: "Nightmare Mode",
    nightmareOn: "Nightmare on",
    nightmareOff: "Nightmare off",
    nightmareSecret: "Secret mode",
    nightmareLocked: "Not discovered",
    nightmareHint: "Something is hiding in the build stamp at the bottom of the page.",
    nightmareSpeed: "Double-speed snake",
    nightmareTrail: "One-second light trail",
    resetProgress: "Reset progress",
    resetProgressAria: "Reset all levels, coins, and purchases",
    resetConfirm: "Reset everything?",
    resetCancel: "Cancel",
    progressSaved: "Progress saved",
    statsTitle: "Career stats",
    statRuns: "Runs",
    statApples: "Apples",
    statBest: "Best",
    statGolden: "Golden",
    statNightmare: "Nightmare",
    nextLevel: (xp) => `${xp} XP to the next level`,
    maxLevel: "Max level reached",
    worldTwoBanner: "World 2 unlocked",
    worldTwoBannerBody: "Ultraviolet Depths is open. Higher speed, sharper colours, no mercy.",
    coinEarn: (coins, xp) => `+${coins} coins, +${xp} XP`,
    levelUp: (level) => `Level ${level}!`,
    locked: "Locked",
    skinNames: {
      lime: "Lime",
      mint: "Mint",
      cyan: "Cyan",
      violet: "Violet",
      magenta: "Magenta",
      coral: "Coral",
      gold: "Gold",
      midnight: "Midnight",
    },
    skinNotes: {
      cute: "Round, glossy, and very pleased with itself.",
      pixel: "Chunky retro blocks with a wink.",
      royal: "A little crown, a lot of confidence.",
      shadow: "Sleek, quiet, and slightly mysterious.",
    },
    levelNames: {
      "1_9": "First wiggles",
      "10_24": "Finding a rhythm",
      "25_49": "Sharp turns",
      "50_74": "Golden season",
      "75_99": "Final ascent",
      "100": "World 2 gate",
      "101_149": "Ultraviolet",
      "150_200": "Deep void",
    },
    buildStampAria: "Build version. Something might happen if you tap it.",
    buildStampTitle: "Secret?",
  },
};

const zhTW: Translations = {
  skipToGame: "跳至遊戲畫面",
  arcadeControls: "機台控制列",
  howToPlay: "遊戲說明",
  language: {
    label: "語言",
    menuLabel: "選擇語言",
    buttonAria: (current) => `語言：${current}`,
  },
  theme: {
    switchLight: "切換至淺色模式",
    switchDark: "切換至深色模式",
    titleDark: "目前為深色模式，點擊切換淺色模式。",
    titleLight: "目前為淺色模式，點擊切換深色模式。",
    darkMode: "深色模式",
    lightMode: "淺色模式",
    on: "開啟",
    off: "關閉",
  },
  sound: {
    mute: "關閉音效",
    enable: "開啟音效",
    on: "音效 開",
    off: "音效 關",
  },
  music: {
    mute: "關閉配樂",
    enable: "開啟配樂",
    on: "配樂 開",
    off: "配樂 關",
  },
  rulesButton: {
    label: "規則",
    aria: "遊戲規則",
    title: "遊戲規則 (G)",
  },
  collection: {
    title: "街機珍藏系列",
    cartridgeNo: "編號 001",
    verifiedTitle: "封裝完整性已驗證",
    soloTitle: "單人街機模式",
    sealedBuild: "安全封裝版",
    resetMode: "重置模式",
    soloArcade: "單人街機",
    cabinetReset: "機台已重置",
    disabledSession: "本次遊玩已停用本機紀錄儲存。",
    savedNormally: "本次遊玩的新紀錄將正常儲存。",
  },
  hud: {
    cabinetAria: "Snakebyte 街機機台",
    screenAria: "Snakebyte 遊戲畫面",
    money: "金幣",
    best: "最高分",
    survival: "生存",
    survivalAria: (seconds) => `生存獎勵：本局已存活 ${seconds} 秒`,
    resumeAria: "繼續遊戲",
    pauseAria: "暫停遊戲",
    pauseTitle: "暫停或繼續 (Space)",
    enterFullscreenAria: "進入全螢幕",
    exitFullscreenAria: "退出全螢幕",
    enterFullscreenTitle: "全螢幕",
    exitFullscreenTitle: "退出全螢幕",
  },
  start: {
    forestAlt: "月光山林中，翠綠像素小蛇正朝著紅蘋果前進。",
    eyebrow: "街機原創作品",
    secretTitleTooltip: "這座機台藏著幾個小秘密。",
    tagline: "吞食・成長・超越極限。",
    startGame: "開始遊戲",
    orPress: "或按",
    press: "按",
    spaceKey: "Space",
    tapToPlay: "點擊畫面開始",
  },
  paused: {
    eyebrow: "回合暫停中",
    title: "已暫停",
    body: "下一口蘋果隨時等你回來。",
    resume: "繼續遊戲",
    restartAria: "重新開始目前回合",
    restart: "重新開始",
    backToTitle: "返回標題",
  },
  end: {
    newBest: "刷新個人最佳紀錄",
    runComplete: "回合結束",
    youWin: "完美通關！",
    gameOver: "遊戲結束",
    coins: "金幣",
    applesCount: (count) => `${count} 顆蘋果`,
    survived: (clock) => `存活 ${clock}`,
    survivalPay: (coins) => `+${coins} 生存金幣`,
    modeLabel: (modeName) => `${modeName}模式`,
    openBoardAria: "開啟本機排行榜",
    topOfBoard: "榮登榜首",
    rankOnBoard: (rank) => `本機排行第 #${rank} 名`,
    playAgain: "再玩一局",
    backToTitle: "返回標題",
  },
  status: {
    recoveryGrace: "無敵緩衝中",
    ready: "等待開始",
    playing: "遊戲進行中",
    paused: "遊戲已暫停",
    over: "回合結束",
    won: "全場制霸",
    graceActive: "護盾生效中",
    graceTitle: "緩衝期間再次撞牆或撞身不會扣減長度",
  },
  touch: {
    aria: "觸控轉向說明",
    swipe: "滑動螢幕控制方向",
    directions: "上 · 下 · 左 · 右",
  },
  controls: {
    aria: "鍵盤快捷鍵",
    heading: "操作控制",
    or: "或",
    move: "移動",
    pauseResumeAria: "暫停或繼續",
    pause: "暫停",
    resume: "繼續",
    restartAria: "重新開始",
    restart: "重開",
    colorAria: "切換蛇身顏色",
    color: "配色",
    boardAria: "開啟本機排行榜",
    localLeaderboard: "本機排行榜",
  },
  footer: {
    noCoins: "免投幣暢玩",
    firewall: "防火牆",
    embedded: "內嵌模式",
    devMode: "開發模式",
    firewallOff: "防火牆關閉",
  },
  srStatus: {
    ready: (modeName) => `準備就緒，${modeName}難度，按空白鍵開始。`,
    active: (status, score, fragments) =>
      `${status}。分數 ${score}。剩餘緩衝節數 ${fragments}。`,
  },
  modes: {
    easy: {
      label: "簡單",
      description: "節奏平穩、容錯寬鬆",
      track: "月光草地",
    },
    medium: {
      label: "中等",
      description: "靈巧過彎、合成器律動",
      track: "霓虹律動",
    },
    hard: {
      label: "困難",
      description: "疾速狂飆、極限反應",
      track: "魔王超載",
    },
  },
  colors: {
    lime: "萊姆綠",
    mint: "薄荷綠",
    cyan: "電光青",
    blue: "寶藍",
    violet: "紫羅蘭",
    magenta: "洋紅",
    coral: "珊瑚紅",
    gold: "耀金",
    custom: "自訂",
  },
  side: {
    panelAria: "遊戲設定與本機排行榜",
    difficultyTitle: "難度與配樂",
    difficultyOptionAria: (modeName) => `${modeName}難度`,
    trackTitle: (trackName) => `專屬配樂：${trackName}`,
    snakeColorTitle: "蛇身配色",
    presetsAria: "預設蛇身配色",
    swatchAria: (colorName) => `${colorName}配色`,
    customColorAria: "自訂蛇身顏色",
    customColorTitle: "挑選自訂蛇身顏色",
    customLabel: "自訂",
    resetAria: "重置為萊姆綠",
    resetTitle: "重置為萊姆綠",
    resetLabel: "重置",
    leaderboardTitle: "排行榜",
    localBadge: "本機",
    savedRunsCaption: (count) => `此裝置已儲存 ${count} 筆紀錄`,
    emptyRunsCaption: "此裝置上的最佳紀錄",
    topFiveCaption: "此裝置前五名最高分",
    colMode: "難度",
    colScore: "分數",
    customRulesAria: "自訂規則",
    customRulesPrefix: "自訂規則",
    privateNote: "僅儲存於此瀏覽器",
    viewAllAria: "檢視全部本機紀錄",
    viewAll: "查看全部",
    goldenBiteTitle: "黃金蘋果",
    nextOne: "下一顆！",
    inCount: (count) => `還差 ${count} 顆`,
    progressAria: "距離下一顆黃金蘋果的進度",
    statApples: "蘋果",
    statLength: "長度",
    statPace: "速度",
    statMoney: "賞金",
    statMoneyTitle: "此難度每顆普通蘋果獲得的金幣",
    statFragments: "緩衝節",
    statFragmentsTitle: "可承受碰撞的額外身體節數",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} 金幣/顆 · 每 ${rules.goldenEvery} 顆黃金蘋果 · ${rules.goldenMultiplier}× · 長度 ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/顆 · 碰撞扣 ${rules.wallCost} · 護盾 ${graceSeconds} 秒`,
  },
  dialogs: {
    closeAria: "關閉視窗",
    kickerScores: "Snakebyte / 本機計分板",
    kickerRules: "Snakebyte / 規則設定",
    kickerHelp: "Snakebyte / 操作手冊",
    helpTitle: "遊戲說明",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `開局擁有 ${startingLength} 節蛇身，前方即有第一顆蘋果。吃蘋果變長；撞牆或撞到身體會消耗 ${wallCost} 節蛇身並獲得短暫無敵護盾。當長度降至安全下限（${minimumLength} 節）時再次碰撞即結束回合。速度會隨進食逐漸加快。`,
    helpSteer: "控制方向",
    helpArrows: "方向鍵",
    helpPauseResume: "暫停 / 繼續",
    helpRestart: "立即重開",
    helpLeaderboard: "排行榜",
    helpSnakeColor: "切換配色",
    helpGameRules: "遊戲規則",
    helpOnMobile: "行動裝置",
    helpSwipeAny: "向任意方向滑動",
    helpBiteTitle: "每一口都算數。",
    helpBiteBody: (rules) =>
      `簡單：${rules.moneyEasy} 分 · 中等：${rules.moneyMedium} 分 · 困難：${rules.moneyHard} 分。`,
    helpGoldenBody: (rules) =>
      `每第 ${rules.goldenEvery} 顆為黃金蘋果，價值 ${rules.goldenMultiplier} 倍分數。`,
    helpPrivacyTitle: "隱私優先設計。",
    helpPrivacyBody:
      "免帳號、零網路連線。排行榜與配色設定僅保存在你的瀏覽器中。",
    helpGotIt: "了解了",
    switchTitle: "切換難度？",
    switchIntro: (modeName) => ({
      before: "即將以",
      mode: modeName,
      after: "難度開始新局，目前的進度將會結束。",
    }),
    switchStart: (modeName) => `開始${modeName}模式`,
    switchKeep: "繼續目前回合",
  },
  chat: {
    button: "聊天室",
    openAria: "開啟即時聊天",
    collapseAria: "收合即時聊天",
    expandAria: "展開即時聊天",
    panelAria: "與其他玩家的即時聊天",
    title: "即時聊天",
    subtitle: "本機廳玩家",
    statusLocal: "此裝置",
    statusError: "聊天無法使用",
    localTitle: "此裝置",
    localBody: "聊天只留在此瀏覽器。訊息保存在此瀏覽器，並顯示在此裝置上所有 Snakebyte 分頁，不會傳送到伺服器。",
    nicknameLabel: "暱稱",
    nicknamePlaceholder: "你的名字",
    nicknameSave: "儲存",
    nicknameChange: "更改",
    nicknameInvalid: "請先設定暱稱",
    messageAria: "聊天訊息",
    messagePlaceholder: "說點什麼…",
    send: "送出",
    shareScore: "分享分數",
    shareScoreHint: "完成一局後即可分享分數",
    sharedNotice: "分數已分享到聊天室",
    emptyTitle: "尚無訊息",
    emptyBody: "打個招呼，或分享你的最佳成績。",
    scoreCardLabel: (modeName) => `分享了${modeName}成績`,
    scoreCardCoins: "金幣",
    scoreCardApples: (count) => `${count} 顆蘋果`,
    scoreCardCustom: "自訂規則",
    privacyNote: "本機廳所有人皆可見，請勿留下個人資料。",
    rateLimited: "請稍候再送出。",
    sendFailed: "訊息送出失敗，請檢查網路。",
    newMessages: (count) => `${count} 則新訊息`,
    you: "你",
    lobbyDevice: "本機",
    lobbyWorld: "世界",
    lobbyAria: "選擇聊天室",
    statusWorldLive: "連線中",
    statusConnecting: "連線中…",
    statusOffline: "重新連線",
    statusWorldSignedOut: "登入",
    signInToChat: "登入後與全世界的玩家聊天",
    signInToChatBody:
      "世界聊天室可以連線到世界各地的玩家。用電子郵件帳號登入即可加入，暱稱會沿用你的帳號。",
    signInToChatCta: "開啟帳號設定",
    worldNick: "你",
    worldEmptyTitle: "世界聊天室很安靜",
    worldEmptyBody: "打個招呼吧——所有在玩 Snakebyte 的人都看得到。",
  },
  leaderboard: {
    title: "本機排行榜",
    subtitle: "最佳戰績僅私密保存在此瀏覽器。",
    localBadge: "本機",
    summaryAria: "排行榜摘要",
    personalBest: "個人最高",
    classicBest: "經典最高",
    savedRuns: "已存回合",
    modesPlayed: "已玩難度",
    filterDifficultyAria: "依難度篩選排行榜",
    filterRuleSetAria: "依規則類型篩選排行榜",
    all: "全部",
    allRules: "全部規則",
    classic: "經典",
    custom: "自訂",
    clear: "清除",
    confirmAria: "確認清除分數",
    confirmPrompt: (count) =>
      `確定清除全部 ${count} 筆紀錄？此操作僅影響目前瀏覽器且無法復原。`,
    confirmYes: "確定清除",
    confirmNo: "取消",
    tableAria: "本機高分榜",
    tableCaption: "此裝置依分數排序的最佳紀錄",
    colRank: "名次",
    colMode: "難度",
    colApples: "蘋果",
    colWhen: "時間",
    colScore: "分數",
    justNow: "剛剛",
    minutesAgo: (m) => `${m} 分鐘前`,
    hoursAgo: (h) => `${h} 小時前`,
    daysAgo: (d) => `${d} 天前`,
    emptyFirst: "完成第一局來立下標竿吧！",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `尚無${ruleLabel}${modeLabel}紀錄。`,
    emptyFirstHint: "每局完成的成績都會自動儲存在此。",
    emptyFilteredHint: "請切換其他篩選條件或完成新回合。",
    footnote:
      "僅儲存於此瀏覽器，無帳號、無外部連線。將游標停留在「自訂」標籤可檢視該局規則。",
  },
  rulesDialog: {
    title: "遊戲規則",
    subtitle: "自由微調所有參數，修改後將開啟新局。",
    customLabel: "自訂",
    presetsAria: "規則預設組",
    presets: {
      classic: "經典街機",
      goldRush: "黃金狂潮",
      highStakes: "極限高賠",
    },
    groups: {
      speed: "速度節奏",
      money: "賞金倍率",
      length: "蛇身長度",
      grace: "碰撞與護盾",
    },
    fields: {
      speedEasyMs: {
        label: "簡單步進時間",
        hint: "簡單模式每格毫秒數，數值越小越快。",
      },
      speedMediumMs: {
        label: "中等步進時間",
        hint: "中等模式每格毫秒數。",
      },
      speedHardMs: {
        label: "困難步進時間",
        hint: "困難模式每格毫秒數。",
      },
      speedRampPercent: {
        label: "加速幅度",
        hint: "每吃 4 顆蘋果提升的速度百分比；設為 0 則維持定速。",
      },
      moneyEasy: {
        label: "簡單蘋果賞金",
        hint: "簡單模式每顆普通蘋果獲得的金幣。",
      },
      moneyMedium: {
        label: "中等蘋果賞金",
        hint: "中等模式每顆普通蘋果獲得的金幣。",
      },
      moneyHard: {
        label: "困難蘋果賞金",
        hint: "困難模式每顆普通蘋果獲得的金幣。",
      },
      goldenEvery: {
        label: "黃金蘋果頻率",
        hint: "每收集第 N 顆蘋果即變為黃金蘋果。",
      },
      goldenMultiplier: {
        label: "黃金蘋果倍率",
        hint: "黃金蘋果的賞金乘數。",
      },
      startingLength: {
        label: "初始長度",
        hint: "新局開始時的蛇身節數。",
      },
      maxLength: {
        label: "最大長度上限",
        hint: "達上限後不再變長，但仍持續計分。",
      },
      minimumLength: {
        label: "最低安全長度",
        hint: "低於此長度時再次碰撞即結束遊戲。",
      },
      growthPerApple: {
        label: "每顆成長節數",
        hint: "吃下蘋果後逐步增加的蛇身節數。",
      },
      wallCost: {
        label: "碰撞損耗節數",
        hint: "撞牆或撞身恢復時扣減的節數。",
      },
      wallGraceMs: {
        label: "碰撞護盾時間",
        hint: "碰撞後免疫額外傷害的毫秒數。",
      },
    },
    exactAria: (label) => `${label}精確數值`,
    exactTitle: (label) => `輸入${label}的精確數值`,
    note: "每筆分數都會記錄當下規則，因此自訂規則成績也能安全保存於排行榜。",
    resetClassic: "重置為經典規則",
    done: "完成",
  },
  eggs: {
    secretFound: "發現彩蛋",
    items: {
      rainbow: {
        title: "彩虹狂奔",
        message: "炫彩線圈啟動！小蛇正在循環切換全套街機調色盤。",
      },
      pixelParty: {
        title: "像素派對",
        message: "你找到了機台隱藏的彩紙開關！",
      },
      chromaMaster: {
        title: "色彩大師",
        message: "依序點亮所有預設配色，街機向你致敬。",
      },
      goldRush: {
        title: "黃金傳說",
        message: "單局連吃三顆黃金蘋果，傳奇身手！",
      },
      byteCabinet: {
        title: "解鎖密語",
        message: "來自經典老街機時代的隱藏暗號。",
      },
    },
  },
  menu: {
    aria: "遊戲選單",
    tabs: {
      levels: "關卡",
      shop: "商店",
      closet: "衣櫥",
      settings: "設定",
    },
    levelLabel: (level) => `第 ${level} 關`,
    worldLabel: (world) => `世界 ${world}`,
    xpLabel: (into, need) => `${into} / ${need} 經驗值`,
    coinsLabel: (coins) => `${coins} 金幣`,
    nextUnlock: (level) => `第 ${level} 關解鎖世界 2`,
    worldClear: "世界 1 已通關",
    worldTwoLocked: (level) => `第 ${level} 關解鎖世界 2`,
    worldTwoUnlocked: "世界 2 已解鎖",
    worldOneName: "霓虹草原",
    worldTwoName: "紫外深淵",
    levelTrackAria: "關卡進度",
    milestoneEvery: (step) => `每 ${step} 關一個新里程碑`,
    levelBadge: (level) => `Lv ${level}`,
    xpShort: (xp) => `${xp} 經驗`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "商店",
    shopSubtitle: "用遊戲中賺取的金幣消費。",
    shopSkins: "造型",
    shopBackgrounds: "背景",
    shopPowerUps: "道具",
    shopAuras: "光環",
    buy: "購買",
    buyAria: (name, price) => `以 ${price} 金幣購買 ${name}`,
    owned: "已擁有",
    equipped: "使用中",
    equip: "裝備",
    equipAria: (name) => `裝備 ${name}`,
    needCoins: "金幣不足",
    purchased: (name) => `已購買 ${name}`,
    notEnoughCoins: "金幣還不夠，再玩一下吧！",
    colorLocked: "這個顏色要購買對應造型才能使用，請先到商店購買。",
    headerSignIn: "登入",
    headerAccountHint: "登入後可在不同裝置同步進度",
    uploadBackgroundTitle: "你自己的圖片",
    uploadBackgroundBody: "上傳照片作為遊戲背景。圖片只會保留在這台裝置。",
    uploadBackgroundCta: "上傳圖片",
    customBackgroundLabel: "我的圖片",
    removeBackground: "移除",
    uploadBackgroundTooBig: "這張圖片太大了，請改用較小的圖片。",
    uploadBackgroundBadType: "不支援這種檔案格式，請使用 JPEG、PNG 或 WebP。",
    uploadBackgroundFailed: "無法讀取這張圖片。",
    uploadBackgroundSaved: "已設為你的背景。",
    alreadyOwned: "已經是你的了。",
    purchaseFailed: "購買沒有完成。",
    customColorLabel: "自訂顏色",
    powerUpSlots: (used, total) => `已使用 ${used} / ${total} 個欄位`,
    closetTitle: "衣櫥",
    closetSubtitle: "挑選你要帶進機台的造型。",
    closetSkinLegend: "蛇的造型",
    closetBackgroundLegend: "背景",
    closetPowerLegend: "道具",
    backgroundForest: "森林",
    backgroundMidnight: "午夜",
    backgroundSunset: "夕陽",
    backgroundCandy: "糖果",
    backgroundBorealis: "極光",
    backgroundLava: "熔岩",
    backgroundCircuit: "電路",
    powerExtraGrace: "額外寬容",
    powerExtraGraceNote: "增加 0.6 秒可恢復的撞牆寬容時間。",
    powerHeadStart: "搶先起步",
    powerHeadStartNote: "每局開始時多兩節身體。",
    powerGoldenTouch: "黃金之觸",
    powerGoldenTouchNote: "黃金蘋果提早一口出現。",
    lockedSkin: "在商店購買此造型",
    lockedBackground: "在商店購買此背景",
    closetAuraLegend: "光環",
    auraNone: "無光環",
    auraAurora: "極光",
    auraEmber: "餘燼",
    auraDream: "幻夢",
    auraVoid: "虛空",
    lockedAura: "在商店購買此光環",
    achievementsTitle: "成就",
    achievementsProgress: (unlocked, total) => `已解鎖 ${unlocked} / ${total}`,
    achievementNames: {
      firstBite: "第一口",
      appleTen: "採蘋果的人",
      appleHundred: "百果咬碎",
      runFive: "常客",
      scoreThousand: "四位數",
      levelTen: "漸入佳境",
      levelFifty: "走了一半",
      worldTwo: "穿越之門",
      goldenTen: "淘金者",
      nightmareFirst: "好夢",
      nightmareAce: "夜驚",
      victory: "冠軍",
      shopper: "初次消費",
      collector: "全套收藏",
      glowUp: "發光體",
      survivor: "還有呼吸",
      endurance: "耐力賽",
    },
    achievementNotes: {
      firstBite: "吃下第一顆蘋果。",
      appleTen: "總共吃 10 顆蘋果。",
      appleHundred: "總共吃 100 顆蘋果。",
      runFive: "完成五局遊戲。",
      scoreThousand: "單局得分 1,000。",
      levelTen: "達到第 10 關。",
      levelFifty: "達到第 50 關。",
      worldTwo: "達到第 100 關並開啟世界 2。",
      goldenTen: "抓到 10 顆黃金蘋果。",
      nightmareFirst: "在夢魘模式中活下來。",
      nightmareAce: "在夢魘模式中得分 500。",
      victory: "贏得一局。",
      shopper: "在商店買三樣東西。",
      collector: "擁有全部造型與背景。",
      glowUp: "擁有 3 個光環。",
      survivor: "單局存活 60 秒。",
      endurance: "累計存活 10 分鐘。",
    },
    achievementUnlocked: (name) => `解鎖「${name}」`,
    achievementReward: (coins) => `+${coins} 金幣`,
    settingsTitle: "設定",
    settingsAudio: "音效",
    settingsSections: { play: "遊玩", audio: "音效與外觀", account: "帳號", admin: "管理" },
    settingsLook: "外觀",
    settingsLanguage: "語言",
    settingsNightmare: "夢魘模式",
    nightmareOn: "夢魘模式開啟",
    nightmareOff: "夢魘模式關閉",
    nightmareSecret: "祕密模式",
    nightmareLocked: "尚未發現",
    nightmareHint: "頁面下方的版本標記裡藏著什麼東西。",
    nightmareSpeed: "雙倍速蛇",
    nightmareTrail: "一秒光跡",
    resetProgress: "重設進度",
    resetProgressAria: "重設所有關卡、金幣與購買",
    resetConfirm: "要全部重設嗎？",
    resetCancel: "取消",
    progressSaved: "進度已儲存",
    statsTitle: "生涯統計",
    statRuns: "局數",
    statApples: "蘋果",
    statBest: "最佳",
    statGolden: "黃金",
    statNightmare: "夢魘",
    nextLevel: (xp) => `還需 ${xp} 經驗升級`,
    maxLevel: "已達最高等級",
    worldTwoBanner: "世界 2 已解鎖",
    worldTwoBannerBody: "紫外深淵已開啟。更快的速度、更銳利的色彩、毫不留情。",
    coinEarn: (coins, xp) => `+${coins} 金幣，+${xp} 經驗`,
    levelUp: (level) => `第 ${level} 級！`,
    locked: "未解鎖",
    skinNames: {
      lime: "萊姆",
      mint: "薄荷",
      cyan: "青色",
      violet: "紫羅蘭",
      magenta: "洋紅",
      coral: "珊瑚",
      gold: "黃金",
      midnight: "午夜",
    },
    skinNotes: {
      cute: "圓滾滾、亮晶晶，還很得意。",
      pixel: "厚實復古方塊，帶著一抹笑意。",
      royal: "小皇冠，大自信。",
      shadow: "俐落、安靜，帶點神祕。",
    },
    levelNames: {
      "1_9": "初次擺動",
      "10_24": "找到節奏",
      "25_49": "急轉彎",
      "50_74": "黃金季節",
      "75_99": "最後攀升",
      "100": "世界 2 之門",
      "101_149": "紫外線",
      "150_200": "深淵",
    },
    buildStampAria: "版本標記。也許點幾下會有什麼事發生。",
    buildStampTitle: "有祕密？",
  },
};

const ja: Translations = {
  skipToGame: "ゲーム画面へスキップ",
  arcadeControls: "アーケード操作",
  howToPlay: "遊び方",
  language: {
    label: "言語",
    menuLabel: "言語を選択",
    buttonAria: (current) => `言語: ${current}`,
  },
  theme: {
    switchLight: "ライトモードに切り替え",
    switchDark: "ダークモードに切り替え",
    titleDark: "ダークモード中。ライトモードに切り替えます。",
    titleLight: "ライトモード中。ダークモードに切り替えます。",
    darkMode: "ダーク",
    lightMode: "ライト",
    on: "ON",
    off: "OFF",
  },
  sound: {
    mute: "効果音をミュート",
    enable: "効果音を有効化",
    on: "効果音 ON",
    off: "効果音 OFF",
  },
  music: {
    mute: "BGMをミュート",
    enable: "BGMを有効化",
    on: "BGM ON",
    off: "BGM OFF",
  },
  rulesButton: {
    label: "ルール",
    aria: "ゲームルール",
    title: "ゲームルール (G)",
  },
  collection: {
    title: "アーケードコレクション",
    cartridgeNo: "No. 001",
    verifiedTitle: "ビルド整合性を確認済み",
    soloTitle: "シングルプレイ筐体",
    sealedBuild: "検証済みビルド",
    resetMode: "リセットモード",
    soloArcade: "ソロ筐体",
    cabinetReset: "筐体リセット",
    disabledSession: "このセッションではスコア保存が無効です。",
    savedNormally: "このセッションの新しい記録は通常通り保存されます。",
  },
  hud: {
    cabinetAria: "Snakebyte アーケード筐体",
    screenAria: "Snakebyte ゲーム画面",
    money: "コイン",
    best: "ベスト",
    survival: "生存",
    survivalAria: (seconds) => `生存ボーナス：このプレイで ${seconds} 秒生存`,
    resumeAria: "ゲーム再開",
    pauseAria: "一時停止",
    pauseTitle: "一時停止 / 再開 (Space)",
    enterFullscreenAria: "全画面表示",
    exitFullscreenAria: "全画面を終了",
    enterFullscreenTitle: "全画面",
    exitFullscreenTitle: "全画面を終了",
  },
  start: {
    forestAlt: "月夜の森で緑のピクセルスネークが赤いリンゴに向かうイラスト。",
    eyebrow: "アーケードオリジナル",
    secretTitleTooltip: "この筐体には秘密が隠されています。",
    tagline: "食べて、伸びて、自己ベストを超えろ。",
    startGame: "ゲーム開始",
    orPress: "または",
    press: "押す:",
    spaceKey: "Space",
    tapToPlay: "タップして開始",
  },
  paused: {
    eyebrow: "一時停止中",
    title: "ポーズ",
    body: "次の一口はいつでも再開できます。",
    resume: "再開する",
    restartAria: "最初からやり直す",
    restart: "リスタート",
    backToTitle: "タイトルへ戻る",
  },
  end: {
    newBest: "自己ベスト更新！",
    runComplete: "ラン終了",
    youWin: "クリア！",
    gameOver: "ゲームオーバー",
    coins: "コイン",
    applesCount: (count) => `リンゴ ${count}個`,
    survived: (clock) => `${clock} 生存`,
    survivalPay: (coins) => `+${coins} 生存コイン`,
    modeLabel: (modeName) => `${modeName}モード`,
    openBoardAria: "ローカルランキングを開く",
    topOfBoard: "ランキング1位！",
    rankOnBoard: (rank) => `ランキング #${rank} にランクイン`,
    playAgain: "もう一度プレイ",
    backToTitle: "タイトルへ戻る",
  },
  status: {
    recoveryGrace: "無敵グレース中",
    ready: "入力待ち",
    playing: "プレイ中",
    paused: "一時停止中",
    over: "ラン終了",
    won: "ステージ制覇",
    graceActive: "シールド有効",
    graceTitle: "グレース終了まで壁・胴体への接触ダメージなし",
  },
  touch: {
    aria: "タッチ操作ガイド",
    swipe: "スワイプで方向転換",
    directions: "上 · 下 · 左 · 右",
  },
  controls: {
    aria: "キーボードショートカット",
    heading: "操作キー",
    or: "/",
    move: "移動",
    pauseResumeAria: "一時停止または再開",
    pause: "一時停止",
    resume: "再開",
    restartAria: "リスタート",
    restart: "やり直し",
    colorAria: "スネークの色を変更",
    color: "カラー",
    boardAria: "ローカルランキングを開く",
    localLeaderboard: "ローカル順位表",
  },
  footer: {
    noCoins: "フリープレイ",
    firewall: "ファイアウォール",
    embedded: "埋め込み表示",
    devMode: "開発モード",
    firewallOff: "保護オフ",
  },
  srStatus: {
    ready: (modeName) => `準備完了。難易度${modeName}。Spaceキーで開始。`,
    active: (status, score, fragments) =>
      `${status}。スコア ${score}。残りフラグメント ${fragments}。`,
  },
  modes: {
    easy: {
      label: "イージー",
      description: "ゆったり安心のテンポ",
      track: "月光の草原",
    },
    medium: {
      label: "ミディアム",
      description: "軽快なシンセファンク",
      track: "ネオングルーヴ",
    },
    hard: {
      label: "ハード",
      description: "緊迫の超高速バトル",
      track: "ボスオーバードライブ",
    },
  },
  colors: {
    lime: "ライム",
    mint: "ミント",
    cyan: "シアン",
    blue: "ブルー",
    violet: "バイオレット",
    magenta: "マゼンタ",
    coral: "コーラル",
    gold: "ゴールド",
    custom: "カスタム",
  },
  side: {
    panelAria: "ゲーム設定とローカルランキング",
    difficultyTitle: "難易度・BGM",
    difficultyOptionAria: (modeName) => `${modeName} 難易度`,
    trackTitle: (trackName) => `BGM: ${trackName}`,
    snakeColorTitle: "スネークの色",
    presetsAria: "スネークカラープリセット",
    swatchAria: (colorName) => `${colorName}カラー`,
    customColorAria: "カスタムカラー",
    customColorTitle: "好きな色を選択",
    customLabel: "カスタム",
    resetAria: "ライム色にリセット",
    resetTitle: "ライムに戻す",
    resetLabel: "リセット",
    leaderboardTitle: "ランキング",
    localBadge: "ローカル",
    savedRunsCaption: (count) => `この端末に ${count} 件の記録を保存中`,
    emptyRunsCaption: "この端末のベストスコア",
    topFiveCaption: "この端末のトップ5スコア",
    colMode: "モード",
    colScore: "スコア",
    customRulesAria: "カスタムルール",
    customRulesPrefix: "カスタムルール",
    privateNote: "このブラウザのみに保存",
    viewAllAria: "すべてのスコアを表示",
    viewAll: "すべて見る",
    goldenBiteTitle: "金のリンゴ",
    nextOne: "次で出現",
    inCount: (count) => `あと ${count}`,
    progressAria: "次の金のリンゴまでの進捗",
    statApples: "リンゴ",
    statLength: "長さ",
    statPace: "速度",
    statMoney: "獲得値",
    statMoneyTitle: "通常リンゴ1個の獲得コイン",
    statFragments: "猶予節",
    statFragmentsTitle: "衝突時に消費できる予備セグメント",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} コイン/個 · ${rules.goldenEvery}個ごとに金 · ${rules.goldenMultiplier}× · 長さ ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/個 · 衝突コスト ${rules.wallCost} · 無敵 ${graceSeconds}秒`,
  },
  dialogs: {
    closeAria: "ダイアログを閉じる",
    kickerScores: "Snakebyte / ローカルスコアボード",
    kickerRules: "Snakebyte / ルールブック",
    kickerHelp: "Snakebyte / フィールドマニュアル",
    helpTitle: "遊び方",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `最初は ${startingLength} セグメントからスタート。リンゴを食べて成長します。壁や胴体にぶつかるとセグメントを ${wallCost} 失いますが短時間の無敵グレースが発生。最小安全長（${minimumLength}）未満での衝突でゲームオーバーになります。`,
    helpSteer: "方向転換",
    helpArrows: "矢印キー",
    helpPauseResume: "一時停止 / 再開",
    helpRestart: "即リスタート",
    helpLeaderboard: "ランキング",
    helpSnakeColor: "カラー切替",
    helpGameRules: "ルール設定",
    helpOnMobile: "モバイル操作",
    helpSwipeAny: "上下左右にスワイプ",
    helpBiteTitle: "一口ごとにスコア獲得。",
    helpBiteBody: (rules) =>
      `イージー: ${rules.moneyEasy}点 · ミディアム: ${rules.moneyMedium}点 · ハード: ${rules.moneyHard}点。`,
    helpGoldenBody: (rules) =>
      `${rules.goldenEvery}個ごとの金のリンゴは ${rules.goldenMultiplier}倍のボーナス！`,
    helpPrivacyTitle: "プライバシー重視。",
    helpPrivacyBody:
      "アカウント不要・通信なし。ランキングと設定はこのブラウザ内だけに保存されます。",
    helpGotIt: "OK",
    switchTitle: "モードを変更しますか？",
    switchIntro: (modeName) => ({
      before: "",
      mode: modeName,
      after: " で新しいランを開始します。現在のランは終了します。",
    }),
    switchStart: (modeName) => `${modeName}で開始`,
    switchKeep: "今のランを続ける",
  },
  chat: {
    button: "チャット",
    openAria: "ライブチャットを開く",
    collapseAria: "ライブチャットを閉じる",
    expandAria: "ライブチャットを開く",
    panelAria: "他のプレイヤーとのライブチャット",
    title: "ライブチャット",
    subtitle: "このロビー",
    statusLocal: "この端末",
    statusError: "チャットを利用できません",
    localTitle: "この端末",
    localBody: "チャットはこのブラウザに保存され、この端末のすべての Snakebyte タブに表示されます。サーバーには送信されません。",
    nicknameLabel: "ニックネーム",
    nicknamePlaceholder: "あなたの名前",
    nicknameSave: "保存",
    nicknameChange: "変更",
    nicknameInvalid: "先にニックネームを入力してください",
    messageAria: "チャットメッセージ",
    messagePlaceholder: "何か話しましょう…",
    send: "送信",
    shareScore: "スコアを共有",
    shareScoreHint: "1プレイ終えるとスコアを共有できます",
    sharedNotice: "スコアをチャットに共有しました",
    emptyTitle: "まだメッセージはありません",
    emptyBody: "あいさつするか、自己ベストを投稿しましょう。",
    scoreCardLabel: (modeName) => `${modeName}のスコアを共有しました`,
    scoreCardCoins: "コイン",
    scoreCardApples: (count) => `${count} 個のリンゴ`,
    scoreCardCustom: "カスタムルール",
    privacyNote: "このロビーの全員が見られます。個人情報は書かないでください。",
    rateLimited: "少し待ってから送信してください。",
    sendFailed: "送信に失敗しました。接続を確認してください。",
    newMessages: (count) => `新着 ${count} 件`,
    you: "あなた",
    lobbyDevice: "この端末",
    lobbyWorld: "ワールド",
    lobbyAria: "ロビーを選択",
    statusWorldLive: "接続中",
    statusConnecting: "接続中…",
    statusOffline: "再接続中",
    statusWorldSignedOut: "サインイン",
    signInToChat: "サインインして世界中のプレイヤーと話す",
    signInToChatBody:
      "ワールドロビーは世界中のプレイヤーとつながります。メールアカウントでサインインすると参加でき、ニックネームはアカウントのものが使われます。",
    signInToChatCta: "アカウント設定を開く",
    worldNick: "あなた",
    worldEmptyTitle: "ワールドロビーは静かです",
    worldEmptyBody: "あいさつしてみましょう。Snakebyte を遊んでいる人なら誰でも読めます。",
  },
  leaderboard: {
    title: "ランキング",
    subtitle: "このブラウザだけに保存される自己ベスト記録。",
    localBadge: "ローカル",
    summaryAria: "ランキング概要",
    personalBest: "自己ベスト",
    classicBest: "クラシック最高",
    savedRuns: "保存数",
    modesPlayed: "プレイ済み",
    filterDifficultyAria: "難易度で絞り込み",
    filterRuleSetAria: "ルール種別で絞り込み",
    all: "すべて",
    allRules: "全ルール",
    classic: "クラシック",
    custom: "カスタム",
    clear: "消去",
    confirmAria: "スコア消去の確認",
    confirmPrompt: (count) =>
      `保存された ${count} 件の記録をすべて消去しますか？元には戻せません。`,
    confirmYes: "消去する",
    confirmNo: "キャンセル",
    tableAria: "ローカルハイスコア",
    tableCaption: "スコア順のローカルベスト記録",
    colRank: "順位",
    colMode: "モード",
    colApples: "リンゴ",
    colWhen: "日時",
    colScore: "スコア",
    justNow: "たった今",
    minutesAgo: (m) => `${m}分前`,
    hoursAgo: (h) => `${h}時間前`,
    daysAgo: (d) => `${d}日前`,
    emptyFirst: "最初のランで記録を作ろう。",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `${ruleLabel}${modeLabel}の記録はまだありません。`,
    emptyFirstHint: "完了したランは自動的にここへ保存されます。",
    emptyFilteredHint: "別のフィルターを試すか新しくプレイしてください。",
    footnote:
      "このブラウザ内のみに保存され、外部通信は一切行いません。「カスタム」にカーソルを合わせるとルール詳細を確認できます。",
  },
  rulesDialog: {
    title: "ゲームルール",
    subtitle: "すべての挙動を自在に調整。変更すると新しいランが始まります。",
    customLabel: "カスタム",
    presetsAria: "ルールプリセット",
    presets: {
      classic: "クラシック",
      goldRush: "ゴールドラッシュ",
      highStakes: "ハイステークス",
    },
    groups: {
      speed: "スピード",
      money: "コイン報酬",
      length: "スネーク長",
      grace: "衝突とグレース",
    },
    fields: {
      speedEasyMs: {
        label: "イージー間隔",
        hint: "1ステップのミリ秒数。小さいほど高速。",
      },
      speedMediumMs: {
        label: "ミディアム間隔",
        hint: "ミディアムの1ステップ時間(ms)。",
      },
      speedHardMs: {
        label: "ハード間隔",
        hint: "ハードの1ステップ時間(ms)。",
      },
      speedRampPercent: {
        label: "加速率",
        hint: "リンゴ4個ごとの加速率(%)。0で一定速度。",
      },
      moneyEasy: {
        label: "イージー獲得値",
        hint: "イージーの通常リンゴ1個のコイン数。",
      },
      moneyMedium: {
        label: "ミディアム獲得値",
        hint: "ミディアムの通常リンゴ1個のコイン数。",
      },
      moneyHard: {
        label: "ハード獲得値",
        hint: "ハードの通常リンゴ1個のコイン数。",
      },
      goldenEvery: {
        label: "金のリンゴ周期",
        hint: "N個ごとに金のリンゴが出現します。",
      },
      goldenMultiplier: {
        label: "金のリンゴ倍率",
        hint: "金のリンゴで得られる倍率。",
      },
      startingLength: {
        label: "初期の長さ",
        hint: "開始時のセグメント数。",
      },
      maxLength: {
        label: "最大の長さ",
        hint: "この上限で成長が止まりますがスコアは加算されます。",
      },
      minimumLength: {
        label: "最小安全長",
        hint: "この長さを下回って衝突すると終了します。",
      },
      growthPerApple: {
        label: "成長量",
        hint: "リンゴ1個あたり増えるセグメント数。",
      },
      wallCost: {
        label: "衝突コスト",
        hint: "衝突回復時に失うセグメント数。",
      },
      wallGraceMs: {
        label: "無敵グレース時間",
        hint: "衝突後に追加ダメージを防ぐミリ秒数。",
      },
    },
    exactAria: (label) => `${label}の数値入力`,
    exactTitle: (label) => `${label}の正確な値を入力`,
    note: "スコアには使用ルールが記録されるため、カスタムルールの記録もランキングに保存されます。",
    resetClassic: "クラシックに戻す",
    done: "完了",
  },
  eggs: {
    secretFound: "シークレット発見",
    items: {
      rainbow: {
        title: "レインボーラン",
        message: "クロマチックコイル起動！全パレットが虹色に輝きます。",
      },
      pixelParty: {
        title: "ピクセルパーティー",
        message: "筐体の隠し紙吹雪スイッチを発見しました！",
      },
      chromaMaster: {
        title: "クロママスター",
        message: "全プリセットを順番通りに選択。見事です！",
      },
      goldRush: {
        title: "ゴールドラッシュ",
        message: "1回のランで金のリンゴを3個獲得。伝説の腕前！",
      },
      byteCabinet: {
        title: "BYTE 解放",
        message: "レトロ筐体から受け継がれた秘密の合言葉。",
      },
    },
  },
  menu: {
    aria: "ゲームメニュー",
    tabs: {
      levels: "レベル",
      shop: "ショップ",
      closet: "クローゼット",
      settings: "設定",
    },
    levelLabel: (level) => `レベル ${level}`,
    worldLabel: (world) => `ワールド ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `${coins} コイン`,
    nextUnlock: (level) => `レベル ${level} でワールド 2 解禁`,
    worldClear: "ワールド 1 クリア",
    worldTwoLocked: (level) => `レベル ${level} でワールド 2 解禁`,
    worldTwoUnlocked: "ワールド 2 解禁",
    worldOneName: "ネオンメドウ",
    worldTwoName: "紫外の深淵",
    levelTrackAria: "レベル進捗",
    milestoneEvery: (step) => `${step} レベルごとに新しい節目`,
    levelBadge: (level) => `Lv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "ショップ",
    shopSubtitle: "プレイで貯めたコインを使おう。",
    shopSkins: "スキン",
    shopBackgrounds: "背景",
    shopPowerUps: "パワーアップ",
    shopAuras: "オーラ",
    buy: "購入",
    buyAria: (name, price) => `${name} を ${price} コインで購入`,
    owned: "所持済み",
    equipped: "装備中",
    equip: "装備",
    equipAria: (name) => `${name} を装備`,
    needCoins: "コイン不足",
    purchased: (name) => `${name} を購入しました`,
    notEnoughCoins: "まだコインが足りません。プレイを続けよう！",
    colorLocked: "この色はスキンを買うと使えます。まずショップで購入してください。",
    headerSignIn: "ログイン",
    headerAccountHint: "ログインすると進行状況を端末間で共有できます",
    uploadBackgroundTitle: "自分の画像",
    uploadBackgroundBody: "写真をアップロードして背景にできます。この端末にのみ保存されます。",
    uploadBackgroundCta: "画像をアップロード",
    customBackgroundLabel: "マイ画像",
    removeBackground: "削除",
    uploadBackgroundTooBig: "画像が大きすぎます。小さい画像を使ってください。",
    uploadBackgroundBadType: "この形式には対応していません。JPEG、PNG、WebP をご利用ください。",
    uploadBackgroundFailed: "画像を読み込めませんでした。",
    uploadBackgroundSaved: "背景に設定しました。",
    alreadyOwned: "すでに持っています。",
    purchaseFailed: "購入できませんでした。",
    customColorLabel: "カスタムカラー",
    powerUpSlots: (used, total) => `${used} / ${total} スロット使用中`,
    closetTitle: "クローゼット",
    closetSubtitle: "アーケードに持ち込む見た目を選ぼう。",
    closetSkinLegend: "スネークスキン",
    closetBackgroundLegend: "背景",
    closetPowerLegend: "パワーアップ",
    backgroundForest: "森",
    backgroundMidnight: "真夜中",
    backgroundSunset: "夕焼け",
    backgroundCandy: "キャンディ",
    backgroundBorealis: "オーロラ",
    backgroundLava: "溶岩",
    backgroundCircuit: "回路",
    powerExtraGrace: "追加グレース",
    powerExtraGraceNote: "壁際の猶予が 0.6 秒増える。",
    powerHeadStart: "ヘッドスタート",
    powerHeadStartNote: "毎回 2 節長く始まる。",
    powerGoldenTouch: "ゴールドタッチ",
    powerGoldenTouchNote: "金のリンゴが早く出る。",
    lockedSkin: "ショップでこのスキンを購入",
    lockedBackground: "ショップでこの背景を購入",
    closetAuraLegend: "オーラ",
    auraNone: "オーラなし",
    auraAurora: "オーロラ",
    auraEmber: "エンバー",
    auraDream: "ドリーム",
    auraVoid: "ヴォイド",
    lockedAura: "ショップでこのオーラを購入",
    achievementsTitle: "実績",
    achievementsProgress: (unlocked, total) => `${unlocked} / ${total} 解除`,
    achievementNames: {
      firstBite: "ひとくち目",
      appleTen: "リンゴ集め",
      appleHundred: "100 個かじり",
      runFive: "常連",
      scoreThousand: "4 桁",
      levelTen: "いい調子",
      levelFifty: "折り返し",
      worldTwo: "門を越えて",
      goldenTen: "金鉱掘り",
      nightmareFirst: "よい夢を",
      nightmareAce: "夜の恐怖",
      victory: "チャンピオン",
      shopper: "初めての買い物",
      collector: "コンプリート",
      glowUp: "発光体",
      survivor: "まだ生きてる",
      endurance: "マラソン",
    },
    achievementNotes: {
      firstBite: "最初のリンゴを食べる。",
      appleTen: "合計 10 個のリンゴを食べる。",
      appleHundred: "合計 100 個のリンゴを食べる。",
      runFive: "5 回プレイを終える。",
      scoreThousand: "1 回で 1,000 点。",
      levelTen: "レベル 10 に到達。",
      levelFifty: "レベル 50 に到達。",
      worldTwo: "レベル 100 でワールド 2 を開く。",
      goldenTen: "金のリンゴを 10 個取る。",
      nightmareFirst: "ナイトメアで生き残る。",
      nightmareAce: "ナイトメアで 500 点。",
      victory: "1 回勝つ。",
      shopper: "ショップで 3 つ買う。",
      collector: "すべてのスキンと背景を所持する。",
      glowUp: "オーラを3つ所有する。",
      survivor: "1回のプレイで60秒生存する。",
      endurance: "合計10分生存する。",
    },
    achievementUnlocked: (name) => `「${name}」解除`,
    achievementReward: (coins) => `+${coins} コイン`,
    settingsTitle: "設定",
    settingsAudio: "サウンド",
    settingsSections: { play: "プレイ", audio: "音と見た目", account: "アカウント", admin: "管理" },
    settingsLook: "見た目",
    settingsLanguage: "言語",
    settingsNightmare: "ナイトメアモード",
    nightmareOn: "ナイトメア ON",
    nightmareOff: "ナイトメア OFF",
    nightmareSecret: "シークレットモード",
    nightmareLocked: "未発見",
    nightmareHint: "ページ下部のビルド表示に何かが隠れている。",
    nightmareSpeed: "2 倍速スネーク",
    nightmareTrail: "1 秒の光の軌跡",
    resetProgress: "進行をリセット",
    resetProgressAria: "レベル・コイン・購入をすべてリセット",
    resetConfirm: "すべてリセットしますか？",
    resetCancel: "キャンセル",
    progressSaved: "進行を保存しました",
    statsTitle: "通算記録",
    statRuns: "プレイ数",
    statApples: "リンゴ",
    statBest: "ベスト",
    statGolden: "金のリンゴ",
    statNightmare: "ナイトメア",
    nextLevel: (xp) => `次のレベルまで ${xp} XP`,
    maxLevel: "最高レベルに到達",
    worldTwoBanner: "ワールド 2 解禁",
    worldTwoBannerBody: "紫外の深淵が開いた。速度も色も厳しく、容赦はない。",
    coinEarn: (coins, xp) => `+${coins} コイン、+${xp} XP`,
    levelUp: (level) => `レベル ${level}！`,
    locked: "ロック中",
    skinNames: {
      lime: "ライム",
      mint: "ミント",
      cyan: "シアン",
      violet: "バイオレット",
      magenta: "マゼンタ",
      coral: "コーラル",
      gold: "ゴールド",
      midnight: "ミッドナイト",
    },
    skinNotes: {
      cute: "丸くてつやつや、ちょっと得意げ。",
      pixel: "角ばったレトロブロックとウインク。",
      royal: "小さな王冠に大きな自信。",
      shadow: "すらりと静かで、少しミステリアス。",
    },
    levelNames: {
      "1_9": "はじめての一歩",
      "10_24": "リズムをつかむ",
      "25_49": "急カーブ",
      "50_74": "黄金の季節",
      "75_99": "最後の上昇",
      "100": "ワールド 2 の門",
      "101_149": "紫外線",
      "150_200": "深い虚空",
    },
    buildStampAria: "ビルド表記。何度か押すと何かが起きるかも。",
    buildStampTitle: "秘密？",
  },
};

const ko: Translations = {
  skipToGame: "게임 화면으로 건너뛰기",
  arcadeControls: "아케이드 제어",
  howToPlay: "게임 방법",
  language: {
    label: "언어",
    menuLabel: "언어 선택",
    buttonAria: (current) => `언어: ${current}`,
  },
  theme: {
    switchLight: "라이트 모드로 전환",
    switchDark: "다크 모드로 전환",
    titleDark: "다크 모드 사용 중. 라이트 모드로 전환합니다.",
    titleLight: "라이트 모드 사용 중. 다크 모드로 전환합니다.",
    darkMode: "다크 모드",
    lightMode: "라이트 모드",
    on: "켜짐",
    off: "꺼짐",
  },
  sound: {
    mute: "효과음 끄기",
    enable: "효과음 켜기",
    on: "효과음 켜짐",
    off: "효과음 꺼짐",
  },
  music: {
    mute: "배경음악 끄기",
    enable: "배경음악 켜기",
    on: "음악 켜짐",
    off: "음악 꺼짐",
  },
  rulesButton: {
    label: "규칙",
    aria: "게임 규칙",
    title: "게임 규칙 (G)",
  },
  collection: {
    title: "아케이드 컬렉션",
    cartridgeNo: "No. 001",
    verifiedTitle: "빌드 무결성 검증됨",
    soloTitle: "싱글 플레이 아케이드",
    sealedBuild: "검증된 빌드",
    resetMode: "초기화 모드",
    soloArcade: "솔로 아케이드",
    cabinetReset: "캐비닛 초기화됨",
    disabledSession: "이번 세션에서는 로컬 점수 저장이 비활성화됩니다.",
    savedNormally: "이번 세션의 새 기록은 정상적으로 저장됩니다.",
  },
  hud: {
    cabinetAria: "Snakebyte 아케이드 캐비닛",
    screenAria: "Snakebyte 게임 화면",
    money: "코인",
    best: "최고점",
    survival: "생존",
    survivalAria: (seconds) => `생존 보너스: 이번 플레이에서 ${seconds}초 생존`,
    resumeAria: "게임 재개",
    pauseAria: "일시정지",
    pauseTitle: "일시정지 또는 재개 (Space)",
    enterFullscreenAria: "전체 화면 진입",
    exitFullscreenAria: "전체 화면 종료",
    enterFullscreenTitle: "전체 화면",
    exitFullscreenTitle: "전체 화면 종료",
  },
  start: {
    forestAlt: "달빛 어린 숲속에서 초록 픽셀 뱀이 빨간 사과를 향해 나아갑니다.",
    eyebrow: "아케이드 오리지널",
    secretTitleTooltip: "이 캐비닛에는 몇 가지 비밀이 숨겨져 있습니다.",
    tagline: "먹고, 자라고, 최고 기록을 깨세요.",
    startGame: "게임 시작",
    orPress: "또는",
    press: "누르기:",
    spaceKey: "Space",
    tapToPlay: "탭하여 시작",
  },
  paused: {
    eyebrow: "일시 대기 중",
    title: "일시정지",
    body: "다음 사과는 잠시 기다려 줍니다.",
    resume: "계속하기",
    restartAria: "현재 판 다시 시작",
    restart: "다시 시작",
    backToTitle: "타이틀로",
  },
  end: {
    newBest: "개인 최고 기록 달성!",
    runComplete: "플레이 완료",
    youWin: "승리했습니다!",
    gameOver: "게임 오버",
    coins: "코인",
    applesCount: (count) => `사과 ${count}개`,
    survived: (clock) => `${clock} 생존`,
    survivalPay: (coins) => `+${coins} 생존 코인`,
    modeLabel: (modeName) => `${modeName} 모드`,
    openBoardAria: "로컬 순위표 열기",
    topOfBoard: "순위표 1위 달성!",
    rankOnBoard: (rank) => `순위표 #${rank}위 기록`,
    playAgain: "다시 플레이",
    backToTitle: "타이틀로",
  },
  status: {
    recoveryGrace: "보호 시간 활성",
    ready: "입력 대기 중",
    playing: "진행 중",
    paused: "일시정지됨",
    over: "플레이 종료",
    won: "보드 클리어",
    graceActive: "보호막 활성",
    graceTitle: "보호 시간 동안 벽과 몸통 충돌이 무료입니다",
  },
  touch: {
    aria: "터치 조향 안내",
    swipe: "스와이프하여 방향 전환",
    directions: "위 · 아래 · 왼쪽 · 오른쪽",
  },
  controls: {
    aria: "키보드 단축키",
    heading: "조작법",
    or: "또는",
    move: "이동",
    pauseResumeAria: "일시정지 또는 재개",
    pause: "일시정지",
    resume: "재개",
    restartAria: "다시 시작",
    restart: "재시작",
    colorAria: "뱀 색상 변경",
    color: "색상",
    boardAria: "로컬 순위표 열기",
    localLeaderboard: "로컬 순위표",
  },
  footer: {
    noCoins: "무료 플레이",
    firewall: "방화벽",
    embedded: "임베디드",
    devMode: "개발 모드",
    firewallOff: "방화벽 꺼짐",
  },
  srStatus: {
    ready: (modeName) => `준비 완료. ${modeName} 난이도. Space 키를 눌러 시작하세요.`,
    active: (status, score, fragments) =>
      `${status}. 점수 ${score}. 남은 여유 마디 ${fragments}개.`,
  },
  modes: {
    easy: {
      label: "쉬움",
      description: "편안하고 여유로운 템포",
      track: "달빛 초원",
    },
    medium: {
      label: "보통",
      description: "경쾌한 신스 펑크 리듬",
      track: "네온 그루브",
    },
    hard: {
      label: "어려움",
      description: "숨 막히는 초고속 질주",
      track: "보스 오버드라이브",
    },
  },
  colors: {
    lime: "라임",
    mint: "민트",
    cyan: "시안",
    blue: "블루",
    violet: "바이올렛",
    magenta: "마젠타",
    coral: "코랄",
    gold: "골드",
    custom: "사용자 지정",
  },
  side: {
    panelAria: "게임 설정 및 로컬 순위표",
    difficultyTitle: "난이도 및 음악",
    difficultyOptionAria: (modeName) => `${modeName} 난이도`,
    trackTitle: (trackName) => `사운드트랙: ${trackName}`,
    snakeColorTitle: "뱀 색상",
    presetsAria: "뱀 색상 프리셋",
    swatchAria: (colorName) => `${colorName} 색상`,
    customColorAria: "사용자 지정 뱀 색상",
    customColorTitle: "원하는 뱀 색상 선택",
    customLabel: "직접 선택",
    resetAria: "라임 색상으로 초기화",
    resetTitle: "라임으로 초기화",
    resetLabel: "초기화",
    leaderboardTitle: "순위표",
    localBadge: "로컬",
    savedRunsCaption: (count) => `이 기기에 ${count}개의 기록 저장됨`,
    emptyRunsCaption: "이 기기의 최고 기록",
    topFiveCaption: "이 기기의 상위 5개 점수",
    colMode: "모드",
    colScore: "점수",
    customRulesAria: "사용자 규칙",
    customRulesPrefix: "사용자 규칙",
    privateNote: "이 브라우저에만 저장됨",
    viewAllAria: "모든 로컬 점수 보기",
    viewAll: "전체 보기",
    goldenBiteTitle: "황금 사과",
    nextOne: "다음 사과!",
    inCount: (count) => `${count}개 남음`,
    progressAria: "다음 황금 사과까지의 진행도",
    statApples: "사과",
    statLength: "길이",
    statPace: "속도",
    statMoney: "보상",
    statMoneyTitle: "현재 난이도에서 일반 사과당 얻는 코인",
    statFragments: "여유 마디",
    statFragmentsTitle: "충돌 시 소모 가능한 여유 마디 수",
    guideSummary: (money, rules, graceSeconds) =>
      `사과당 ${money} 코인 · ${rules.goldenEvery}번째마다 황금 · ${rules.goldenMultiplier}× · 길이 ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/사과 · 충돌 소모 ${rules.wallCost} · 보호 ${graceSeconds}초`,
  },
  dialogs: {
    closeAria: "창 닫기",
    kickerScores: "Snakebyte / 로컬 점수판",
    kickerRules: "Snakebyte / 규칙 설정",
    kickerHelp: "Snakebyte / 필드 매뉴얼",
    helpTitle: "게임 방법",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `${startingLength}마디로 시작해 사과를 먹으며 성장합니다. 벽이나 몸통에 부딪히면 ${wallCost}마디를 잃고 잠시 보호 시간을 얻습니다. 최소 안전 길이(${minimumLength}) 아래에서 충돌하면 게임이 종료됩니다.`,
    helpSteer: "방향 조작",
    helpArrows: "방향키",
    helpPauseResume: "일시정지 / 재개",
    helpRestart: "즉시 재시작",
    helpLeaderboard: "순위표",
    helpSnakeColor: "뱀 색상",
    helpGameRules: "게임 규칙",
    helpOnMobile: "모바일",
    helpSwipeAny: "원하는 방향으로 스와이프",
    helpBiteTitle: "한 입마다 점수가 쌓입니다.",
    helpBiteBody: (rules) =>
      `쉬움: ${rules.moneyEasy}점 · 보통: ${rules.moneyMedium}점 · 어려움: ${rules.moneyHard}점.`,
    helpGoldenBody: (rules) =>
      `매 ${rules.goldenEvery}번째 사과는 황금 사과로 ${rules.goldenMultiplier}배 점수를 줍니다.`,
    helpPrivacyTitle: "철저한 개인정보 보호.",
    helpPrivacyBody:
      "계정도 네트워크 요청도 없습니다. 순위표와 색상 설정은 이 브라우저에만 남습니다.",
    helpGotIt: "확인",
    switchTitle: "모드를 변경할까요?",
    switchIntro: (modeName) => ({
      before: "",
      mode: modeName,
      after: " 모드로 새 게임을 시작합니다. 현재 진행 중인 판은 종료됩니다.",
    }),
    switchStart: (modeName) => `${modeName} 시작`,
    switchKeep: "현재 판 계속하기",
  },
  chat: {
    button: "채팅",
    openAria: "실시간 채팅 열기",
    collapseAria: "실시간 채팅 접기",
    expandAria: "실시간 채팅 펼치기",
    panelAria: "다른 플레이어와의 실시간 채팅",
    title: "실시간 채팅",
    subtitle: "이 로비",
    statusLocal: "이 기기",
    statusError: "채팅을 사용할 수 없음",
    localTitle: "이 기기",
    localBody: "채팅은 이 브라우저에 저장되며 이 기기의 모든 Snakebyte 탭에 표시됩니다. 서버로 전송되지 않습니다.",
    nicknameLabel: "닉네임",
    nicknamePlaceholder: "이름",
    nicknameSave: "저장",
    nicknameChange: "변경",
    nicknameInvalid: "먼저 닉네임을 정하세요",
    messageAria: "채팅 메시지",
    messagePlaceholder: "무엇이든 말해 보세요…",
    send: "보내기",
    shareScore: "점수 공유",
    shareScoreHint: "한 판을 마치면 점수를 공유할 수 있어요",
    sharedNotice: "점수를 채팅에 공유했습니다",
    emptyTitle: "아직 메시지가 없습니다",
    emptyBody: "인사를 하거나 최고 기록을 올려 보세요.",
    scoreCardLabel: (modeName) => `${modeName} 기록을 공유했습니다`,
    scoreCardCoins: "코인",
    scoreCardApples: (count) => `사과 ${count}개`,
    scoreCardCustom: "커스텀 규칙",
    privacyNote: "이 로비의 모든 사람이 볼 수 있습니다. 개인정보는 남기지 마세요.",
    rateLimited: "잠시 후 다시 보내세요.",
    sendFailed: "전송 실패. 연결을 확인하세요.",
    newMessages: (count) => `새 메시지 ${count}개`,
    you: "나",
    lobbyDevice: "이 기기",
    lobbyWorld: "월드",
    lobbyAria: "로비 선택",
    statusWorldLive: "연결됨",
    statusConnecting: "연결 중…",
    statusOffline: "다시 연결 중",
    statusWorldSignedOut: "로그인",
    signInToChat: "로그인하고 전 세계 플레이어와 대화하기",
    signInToChatBody:
      "월드 로비는 전 세계 플레이어와 연결됩니다. 이메일 계정으로 로그인하면 참여할 수 있고, 닉네임은 계정의 이름을 사용합니다.",
    signInToChatCta: "계정 설정 열기",
    worldNick: "나",
    worldEmptyTitle: "월드 로비가 조용합니다",
    worldEmptyBody: "인사해 보세요. Snakebyte를 하는 누구나 볼 수 있습니다.",
  },
  leaderboard: {
    title: "순위표",
    subtitle: "오직 이 브라우저에만 저장되는 최고 기록입니다.",
    localBadge: "로컬",
    summaryAria: "순위표 요약",
    personalBest: "최고 기록",
    classicBest: "클래식 최고",
    savedRuns: "저장된 판",
    modesPlayed: "플레이한 모드",
    filterDifficultyAria: "난이도별 필터",
    filterRuleSetAria: "규칙 유형별 필터",
    all: "전체",
    allRules: "모든 규칙",
    classic: "클래식",
    custom: "커스텀",
    clear: "지우기",
    confirmAria: "기록 삭제 확인",
    confirmPrompt: (count) =>
      `저장된 ${count}개의 기록을 모두 지울까요? 되돌릴 수 없습니다.`,
    confirmYes: "기록 삭제",
    confirmNo: "취소",
    tableAria: "로컬 최고 점수",
    tableCaption: "점수순 로컬 상위 기록",
    colRank: "순위",
    colMode: "모드",
    colApples: "사과",
    colWhen: "시간",
    colScore: "점수",
    justNow: "방금 전",
    minutesAgo: (m) => `${m}분 전`,
    hoursAgo: (h) => `${h}시간 전`,
    daysAgo: (d) => `${d}일 전`,
    emptyFirst: "첫 판을 완료해 기록을 세워 보세요.",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `저장된 ${ruleLabel} ${modeLabel} 기록이 없습니다.`,
    emptyFirstHint: "완료한 모든 판이 여기에 자동 저장됩니다.",
    emptyFilteredHint: "다른 필터를 선택하거나 새 판을 플레이하세요.",
    footnote:
      "이 브라우저에만 저장되며 외부 연결을 하지 않습니다. '커스텀' 배지에 마우스를 올리면 규칙을 볼 수 있습니다.",
  },
  rulesDialog: {
    title: "게임 규칙",
    subtitle: "모든 규칙을 자유롭게 조정하세요. 변경 시 새 판이 시작됩니다.",
    customLabel: "커스텀",
    presetsAria: "규칙 프리셋",
    presets: {
      classic: "클래식",
      goldRush: "골드 러시",
      highStakes: "하이 스테이크",
    },
    groups: {
      speed: "속도",
      money: "코인 보상",
      length: "뱀 길이",
      grace: "충돌 및 보호",
    },
    fields: {
      speedEasyMs: {
        label: "쉬움 틱 간격",
        hint: "쉬움 모드의 이동 간격(ms). 낮을수록 빠릅니다.",
      },
      speedMediumMs: {
        label: "보통 틱 간격",
        hint: "보통 모드의 이동 간격(ms).",
      },
      speedHardMs: {
        label: "어려움 틱 간격",
        hint: "어려움 모드의 이동 간격(ms).",
      },
      speedRampPercent: {
        label: "가속 비율",
        hint: "사과 4개마다 빨라지는 비율(%). 0이면 고정 속도.",
      },
      moneyEasy: {
        label: "쉬움 사과 코인",
        hint: "쉬움에서 일반 사과당 얻는 코인.",
      },
      moneyMedium: {
        label: "보통 사과 코인",
        hint: "보통에서 일반 사과당 얻는 코인.",
      },
      moneyHard: {
        label: "어려움 사과 코인",
        hint: "어려움에서 일반 사과당 얻는 코인.",
      },
      goldenEvery: {
        label: "황금 사과 주기",
        hint: "매 N번째 사과가 황금 사과로 등장합니다.",
      },
      goldenMultiplier: {
        label: "황금 보너스 배율",
        hint: "황금 사과에 적용되는 점수 배율.",
      },
      startingLength: {
        label: "시작 길이",
        hint: "새 판 시작 시 마디 수.",
      },
      maxLength: {
        label: "최대 길이",
        hint: "이 길이에서 성장이 멈추지만 점수는 계속 오릅니다.",
      },
      minimumLength: {
        label: "최소 안전 길이",
        hint: "이 길이 아래에서 충돌하면 즉시 종료됩니다.",
      },
      growthPerApple: {
        label: "사과당 성장",
        hint: "사과를 먹을 때 늘어나는 마디 수.",
      },
      wallCost: {
        label: "충돌 소모량",
        hint: "충돌 회복 시 잃는 마디 수.",
      },
      wallGraceMs: {
        label: "충돌 보호 시간",
        hint: "충돌 후 추가 피해가 면제되는 시간(ms).",
      },
    },
    exactAria: (label) => `${label} 정확한 값`,
    exactTitle: (label) => `${label}의 정확한 수치를 입력하세요`,
    note: "점수마다 적용된 규칙이 함께 저장되므로 커스텀 기록도 순위표에 유효하게 남습니다.",
    resetClassic: "클래식으로 초기화",
    done: "완료",
  },
  eggs: {
    secretFound: "비밀 발견",
    items: {
      rainbow: {
        title: "레인보우 런",
        message: "크로마틱 코일 가동! 전체 아케이드 팔레트를 순환합니다.",
      },
      pixelParty: {
        title: "픽셀 파티",
        message: "캐비닛에 숨겨진 폭죽 스위치를 찾았습니다!",
      },
      chromaMaster: {
        title: "크로마 마스터",
        message: "모든 프리셋을 완벽한 순서로 선택했습니다!",
      },
      goldRush: {
        title: "골드 러시",
        message: "한 판에 황금 사과 3개 달성. 전설적인 실력!",
      },
      byteCabinet: {
        title: "BYTE 잠금 해제",
        message: "고전 아케이드 캐비닛의 숨겨진 암호입니다.",
      },
    },
  },
  menu: {
    aria: "게임 메뉴",
    tabs: {
      levels: "레벨",
      shop: "상점",
      closet: "옷장",
      settings: "설정",
    },
    levelLabel: (level) => `레벨 ${level}`,
    worldLabel: (world) => `월드 ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `코인 ${coins}개`,
    nextUnlock: (level) => `레벨 ${level}에서 월드 2 해금`,
    worldClear: "월드 1 클리어",
    worldTwoLocked: (level) => `레벨 ${level}에서 월드 2 해금`,
    worldTwoUnlocked: "월드 2 해금",
    worldOneName: "네온 초원",
    worldTwoName: "자외선 심연",
    levelTrackAria: "레벨 진행",
    milestoneEvery: (step) => `${step}레벨마다 새 이정표`,
    levelBadge: (level) => `Lv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "상점",
    shopSubtitle: "플레이로 모은 코인을 쓰세요.",
    shopSkins: "스킨",
    shopBackgrounds: "배경",
    shopPowerUps: "파워업",
    shopAuras: "오라",
    buy: "구매",
    buyAria: (name, price) => `${price} 코인으로 ${name} 구매`,
    owned: "보유 중",
    equipped: "장착됨",
    equip: "장착",
    equipAria: (name) => `${name} 장착`,
    needCoins: "코인 부족",
    purchased: (name) => `${name} 구매 완료`,
    notEnoughCoins: "코인이 부족합니다. 계속 플레이하세요!",
    colorLocked: "이 색은 스킨을 사야 쓸 수 있어요. 상점에서 먼저 구매하세요.",
    headerSignIn: "로그인",
    headerAccountHint: "로그인하면 기기 간 진행 상황이 동기화됩니다",
    uploadBackgroundTitle: "내 사진",
    uploadBackgroundBody: "사진을 업로드해 배경으로 사용하세요. 이 기기에만 저장됩니다.",
    uploadBackgroundCta: "사진 업로드",
    customBackgroundLabel: "내 사진",
    removeBackground: "삭제",
    uploadBackgroundTooBig: "사진이 너무 큽니다. 더 작은 사진을 사용하세요.",
    uploadBackgroundBadType: "지원하지 않는 파일 형식입니다. JPEG, PNG, WebP를 사용하세요.",
    uploadBackgroundFailed: "사진을 읽을 수 없습니다.",
    uploadBackgroundSaved: "배경으로 설정했습니다.",
    alreadyOwned: "이미 보유 중입니다.",
    purchaseFailed: "구매가 완료되지 않았습니다.",
    customColorLabel: "사용자 색상",
    powerUpSlots: (used, total) => `${total}칸 중 ${used}칸 사용`,
    closetTitle: "옷장",
    closetSubtitle: "아케이드에 들고 갈 모습을 고르세요.",
    closetSkinLegend: "뱀 스킨",
    closetBackgroundLegend: "배경",
    closetPowerLegend: "파워업",
    backgroundForest: "숲",
    backgroundMidnight: "자정",
    backgroundSunset: "노을",
    backgroundCandy: "캔디",
    backgroundBorealis: "오로라",
    backgroundLava: "용암",
    backgroundCircuit: "회로",
    powerExtraGrace: "추가 유예",
    powerExtraGraceNote: "벽 유예 시간이 0.6초 늘어납니다.",
    powerHeadStart: "헤드 스타트",
    powerHeadStartNote: "매 판 두 칸 길게 시작합니다.",
    powerGoldenTouch: "황금 손길",
    powerGoldenTouchNote: "황금 사과가 한 입 먼저 나옵니다.",
    lockedSkin: "상점에서 이 스킨 구매",
    lockedBackground: "상점에서 이 배경 구매",
    closetAuraLegend: "오라",
    auraNone: "오라 없음",
    auraAurora: "오로라",
    auraEmber: "엠버",
    auraDream: "드림",
    auraVoid: "보이드",
    lockedAura: "상점에서 이 오라 구매",
    achievementsTitle: "업적",
    achievementsProgress: (unlocked, total) => `${total}개 중 ${unlocked}개 달성`,
    achievementNames: {
      firstBite: "첫 한 입",
      appleTen: "사과 수집가",
      appleHundred: "백 개 깨물기",
      runFive: "단골",
      scoreThousand: "네 자리",
      levelTen: "감을 잡는 중",
      levelFifty: "절반 지점",
      worldTwo: "문을 지나",
      goldenTen: "금 캐는 사람",
      nightmareFirst: "좋은 꿈",
      nightmareAce: "밤의 공포",
      victory: "챔피언",
      shopper: "첫 구매",
      collector: "완전 수집",
      glowUp: "발광체",
      survivor: "아직 숨 쉬는 중",
      endurance: "마라톤",
    },
    achievementNotes: {
      firstBite: "첫 사과를 먹습니다.",
      appleTen: "사과를 총 10개 먹습니다.",
      appleHundred: "사과를 총 100개 먹습니다.",
      runFive: "다섯 판을 끝냅니다.",
      scoreThousand: "한 판에 1,000점.",
      levelTen: "레벨 10 달성.",
      levelFifty: "레벨 50 달성.",
      worldTwo: "레벨 100에서 월드 2를 엽니다.",
      goldenTen: "황금 사과 10개를 잡습니다.",
      nightmareFirst: "나이트메어에서 살아남습니다.",
      nightmareAce: "나이트메어에서 500점.",
      victory: "한 판을 이깁니다.",
      shopper: "상점에서 세 가지를 구매합니다.",
      collector: "모든 스킨과 배경을 보유합니다.",
      glowUp: "오라 3개 보유.",
      survivor: "한 판에서 60초 생존.",
      endurance: "총 10분 생존.",
    },
    achievementUnlocked: (name) => `${name} 달성`,
    achievementReward: (coins) => `+${coins} 코인`,
    settingsTitle: "설정",
    settingsAudio: "오디오",
    settingsSections: { play: "플레이", audio: "소리와 화면", account: "계정", admin: "관리" },
    settingsLook: "모양",
    settingsLanguage: "언어",
    settingsNightmare: "나이트메어 모드",
    nightmareOn: "나이트메어 켜짐",
    nightmareOff: "나이트메어 꺼짐",
    nightmareSecret: "비밀 모드",
    nightmareLocked: "발견되지 않음",
    nightmareHint: "페이지 아래 빌드 표시에 뭔가 숨어 있습니다.",
    nightmareSpeed: "두 배 속도 뱀",
    nightmareTrail: "1초 빛의 흔적",
    resetProgress: "진행 초기화",
    resetProgressAria: "모든 레벨, 코인, 구매 초기화",
    resetConfirm: "모두 초기화할까요?",
    resetCancel: "취소",
    progressSaved: "진행 저장됨",
    statsTitle: "누적 기록",
    statRuns: "판수",
    statApples: "사과",
    statBest: "최고",
    statGolden: "황금",
    statNightmare: "나이트메어",
    nextLevel: (xp) => `다음 레벨까지 ${xp} XP`,
    maxLevel: "최고 레벨 도달",
    worldTwoBanner: "월드 2 해금",
    worldTwoBannerBody: "자외선 심연이 열렸습니다. 더 빠르고, 더 날카롭고, 자비 없음.",
    coinEarn: (coins, xp) => `+${coins} 코인, +${xp} XP`,
    levelUp: (level) => `레벨 ${level}!`,
    locked: "잠김",
    skinNames: {
      lime: "라임",
      mint: "민트",
      cyan: "시안",
      violet: "바이올렛",
      magenta: "마젠타",
      coral: "코랄",
      gold: "골드",
      midnight: "미드나잇",
    },
    skinNotes: {
      cute: "동글고 반짝이며 아주 뿌듯해합니다.",
      pixel: "큼직한 레트로 블록과 윙크.",
      royal: "작은 왕관, 큰 자신감.",
      shadow: "매끈하고 조용하며 약간 신비롭습니다.",
    },
    levelNames: {
      "1_9": "첫 움직임",
      "10_24": "리듬 찾기",
      "25_49": "급회전",
      "50_74": "황금의 계절",
      "75_99": "마지막 상승",
      "100": "월드 2의 문",
      "101_149": "자외선",
      "150_200": "깊은 공허",
    },
    buildStampAria: "빌드 표시. 여러 번 누르면 뭔가 일어날지도.",
    buildStampTitle: "비밀?",
  },
};

const es: Translations = {
  skipToGame: "Saltar al juego",
  arcadeControls: "Controles del arcade",
  howToPlay: "Cómo jugar",
  language: {
    label: "Idioma",
    menuLabel: "Seleccionar idioma",
    buttonAria: (current) => `Idioma: ${current}`,
  },
  theme: {
    switchLight: "Cambiar a modo claro",
    switchDark: "Cambiar a modo oscuro",
    titleDark: "Modo oscuro activo. Cambiar a modo claro.",
    titleLight: "Modo claro activo. Cambiar a modo oscuro.",
    darkMode: "Modo oscuro",
    lightMode: "Modo claro",
    on: "Sí",
    off: "No",
  },
  sound: {
    mute: "Silenciar efectos",
    enable: "Activar efectos",
    on: "Sonido sí",
    off: "Sonido no",
  },
  music: {
    mute: "Silenciar música",
    enable: "Activar música",
    on: "Música sí",
    off: "Música no",
  },
  rulesButton: {
    label: "Reglas",
    aria: "Reglas del juego",
    title: "Reglas del juego (G)",
  },
  collection: {
    title: "Colección arcade",
    cartridgeNo: "N.º 001",
    verifiedTitle: "Integridad verificada",
    soloTitle: "Arcade individual",
    sealedBuild: "Compilación sellada",
    resetMode: "Modo reinicio",
    soloArcade: "Arcade solo",
    cabinetReset: "Cabina reiniciada",
    disabledSession: "Las puntuaciones locales están desactivadas en esta sesión.",
    savedNormally: "Las nuevas partidas se guardarán con normalidad.",
  },
  hud: {
    cabinetAria: "Cabina arcade Snakebyte",
    screenAria: "Pantalla de juego Snakebyte",
    money: "Monedas",
    best: "Récord",
    survival: "Supervivencia",
    survivalAria: (seconds) => `Pago por supervivencia: ${seconds} segundos vivo en esta partida`,
    resumeAria: "Reanudar partida",
    pauseAria: "Pausar partida",
    pauseTitle: "Pausar o reanudar (Space)",
    enterFullscreenAria: "Pantalla completa",
    exitFullscreenAria: "Salir de pantalla completa",
    enterFullscreenTitle: "Pantalla completa",
    exitFullscreenTitle: "Salir de pantalla completa",
  },
  start: {
    forestAlt:
      "Una serpiente píxel verde se acerca a una manzana roja en un bosque nocturno.",
    eyebrow: "Original de arcade",
    secretTitleTooltip: "La cabina guarda algunos secretos.",
    tagline: "Come. Crece. Supera tu récord.",
    startGame: "Jugar",
    orPress: "o pulsa",
    press: "pulsa",
    spaceKey: "Space",
    tapToPlay: "Toca para jugar",
  },
  paused: {
    eyebrow: "Partida en espera",
    title: "En pausa",
    body: "Tu próximo bocado puede esperar.",
    resume: "Continuar",
    restartAria: "Reiniciar partida en pausa",
    restart: "Reiniciar",
    backToTitle: "Volver al título",
  },
  end: {
    newBest: "Nuevo récord personal",
    runComplete: "Partida terminada",
    youWin: "¡Victoria!",
    gameOver: "Fin del juego",
    coins: "Monedas",
    applesCount: (count) => `${count} ${count === 1 ? "manzana" : "manzanas"}`,
    survived: (clock) => `Sobreviviste ${clock}`,
    survivalPay: (coins) => `+${coins} monedas por supervivencia`,
    modeLabel: (modeName) => `Modo ${modeName}`,
    openBoardAria: "Abrir marcador local",
    topOfBoard: "Número 1 del marcador",
    rankOnBoard: (rank) => `Puesto #${rank} en el marcador`,
    playAgain: "Jugar de nuevo",
    backToTitle: "Volver al título",
  },
  status: {
    recoveryGrace: "Escudo de gracia",
    ready: "Esperando orden",
    playing: "Partida en curso",
    paused: "Juego en pausa",
    over: "Partida terminada",
    won: "Tablero completado",
    graceActive: "Gracia activa",
    graceTitle: "Los roces contra muro o cuerpo no cuestan mientras dure la gracia",
  },
  touch: {
    aria: "Instrucciones táctiles",
    swipe: "Desliza para girar",
    directions: "Arriba · Abajo · Izq. · Der.",
  },
  controls: {
    aria: "Atajos de teclado",
    heading: "Controles",
    or: "o",
    move: "Mover",
    pauseResumeAria: "Pausar o reanudar",
    pause: "Pausa",
    resume: "Seguir",
    restartAria: "Reiniciar partida",
    restart: "Reiniciar",
    colorAria: "Cambiar color de serpiente",
    color: "Color",
    boardAria: "Abrir marcador local",
    localLeaderboard: "Marcador local",
  },
  footer: {
    noCoins: "Sin fichas",
    firewall: "Cortafuegos",
    embedded: "Integrado",
    devMode: "Modo dev",
    firewallOff: "Cortafuegos off",
  },
  srStatus: {
    ready: (modeName) => `Listo. Dificultad ${modeName}. Pulsa Space para empezar.`,
    active: (status, score, fragments) =>
      `${status}. Puntuación ${score}. ${fragments} fragmentos restantes.`,
  },
  modes: {
    easy: {
      label: "Fácil",
      description: "Estable y permisivo",
      track: "Paseo Lunar",
    },
    medium: {
      label: "Medio",
      description: "Giros ágiles y funk neón",
      track: "Ritmo Neón",
    },
    hard: {
      label: "Difícil",
      description: "Velocidad vertiginosa",
      track: "Furia Final",
    },
  },
  colors: {
    lime: "Lima",
    mint: "Menta",
    cyan: "Cian",
    blue: "Azul",
    violet: "Violeta",
    magenta: "Magenta",
    coral: "Coral",
    gold: "Oro",
    custom: "Propio",
  },
  side: {
    panelAria: "Ajustes y marcador local",
    difficultyTitle: "Dificultad",
    difficultyOptionAria: (modeName) => `Dificultad ${modeName}`,
    trackTitle: (trackName) => `Pista: ${trackName}`,
    snakeColorTitle: "Color de serpiente",
    presetsAria: "Colores predefinidos",
    swatchAria: (colorName) => `Color ${colorName}`,
    customColorAria: "Color personalizado",
    customColorTitle: "Elige un color personalizado",
    customLabel: "Propio",
    resetAria: "Restablecer color Lima",
    resetTitle: "Volver a Lima",
    resetLabel: "Reset",
    leaderboardTitle: "Marcador",
    localBadge: "Local",
    savedRunsCaption: (count) =>
      `${count} ${count === 1 ? "partida guardada" : "partidas guardadas"} aquí`,
    emptyRunsCaption: "Tus mejores partidas en este equipo",
    topFiveCaption: "Tus cinco mejores puntuaciones locales",
    colMode: "Modo",
    colScore: "Puntos",
    customRulesAria: "Reglas propias",
    customRulesPrefix: "Reglas propias",
    privateNote: "Privado en este navegador",
    viewAllAria: "Ver todas las puntuaciones",
    viewAll: "Ver todo",
    goldenBiteTitle: "Bocado dorado",
    nextOne: "¡La siguiente!",
    inCount: (count) => `En ${count}`,
    progressAria: "Progreso hacia la próxima manzana dorada",
    statApples: "Manzanas",
    statLength: "Largo",
    statPace: "Ritmo",
    statMoney: "Valor",
    statMoneyTitle: "Monedas por manzana normal en esta dificultad",
    statFragments: "Escudos",
    statFragmentsTitle: "Segmentos extra para absorber choques",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} monedas/manzana · dorada cada ${rules.goldenEvery} · ${rules.goldenMultiplier}× · largo ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/manzana · coste choque ${rules.wallCost} · gracia ${graceSeconds}s`,
  },
  dialogs: {
    closeAria: "Cerrar ventana",
    kickerScores: "Snakebyte / Marcador local",
    kickerRules: "Snakebyte / Reglamento",
    kickerHelp: "Snakebyte / Manual de juego",
    helpTitle: "Cómo jugar",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `Empiezas con ${startingLength} segmentos rumbo a la primera manzana. Come para crecer. Chocar con el muro o tu cuerpo cuesta ${wallCost === 1 ? "un fragmento" : `${wallCost} fragmentos`} y otorga breve inmunidad; en el largo mínimo (${minimumLength}), otro choque termina la partida.`,
    helpSteer: "Girar",
    helpArrows: "Flechas",
    helpPauseResume: "Pausa / seguir",
    helpRestart: "Reinicio rápido",
    helpLeaderboard: "Marcador",
    helpSnakeColor: "Color",
    helpGameRules: "Reglas",
    helpOnMobile: "En móvil",
    helpSwipeAny: "Desliza en cualquier dirección",
    helpBiteTitle: "Cada bocado suma.",
    helpBiteBody: (rules) =>
      `Fácil: ${rules.moneyEasy} pts. Medio: ${rules.moneyMedium}. Difícil: ${rules.moneyHard}.`,
    helpGoldenBody: (rules) =>
      `Cada ${rules.goldenEvery}.ª manzana es dorada y vale ${rules.goldenMultiplier}x puntos.`,
    helpPrivacyTitle: "Privado por diseño.",
    helpPrivacyBody:
      "Sin cuentas ni red. Tu marcador y color elegido se quedan únicamente en este navegador.",
    helpGotIt: "Entendido",
    switchTitle: "¿Cambiar de modo?",
    switchIntro: (modeName) => ({
      before: "Empezarás una partida nueva en ",
      mode: modeName,
      after: ". La partida actual terminará.",
    }),
    switchStart: (modeName) => `Empezar ${modeName}`,
    switchKeep: "Seguir jugando",
  },
  chat: {
    button: "Chat",
    openAria: "Abrir chat en vivo",
    collapseAria: "Contraer el chat en vivo",
    expandAria: "Expandir el chat en vivo",
    panelAria: "Chat en vivo con otros jugadores",
    title: "Chat en vivo",
    subtitle: "Esta sala",
    statusLocal: "En este dispositivo",
    statusError: "Chat no disponible",
    localTitle: "En este dispositivo",
    localBody: "El chat se guarda en este navegador y aparece en todas las pestañas de Snakebyte de este dispositivo. No se envía nada a un servidor.",
    nicknameLabel: "Apodo",
    nicknamePlaceholder: "Tu nombre",
    nicknameSave: "Guardar",
    nicknameChange: "Cambiar",
    nicknameInvalid: "Elige un apodo primero",
    messageAria: "Mensaje del chat",
    messagePlaceholder: "Di algo…",
    send: "Enviar",
    shareScore: "Compartir puntuación",
    shareScoreHint: "Termina una partida para compartir tu puntuación",
    sharedNotice: "Puntuación compartida en el chat",
    emptyTitle: "Todavía no hay mensajes",
    emptyBody: "Saluda o publica tu mejor partida.",
    scoreCardLabel: (modeName) => `compartió una partida en ${modeName}`,
    scoreCardCoins: "monedas",
    scoreCardApples: (count) => `${count} manzanas`,
    scoreCardCustom: "Reglas propias",
    privacyNote: "Visible para toda la sala. No compartas datos personales.",
    rateLimited: "Espera un momento antes de enviar.",
    sendFailed: "No se envió el mensaje. Revisa tu conexión.",
    newMessages: (count) => `${count} nuevos`,
    you: "Tú",
    lobbyDevice: "Este dispositivo",
    lobbyWorld: "Mundial",
    lobbyAria: "Elegir sala",
    statusWorldLive: "En vivo",
    statusConnecting: "Conectando…",
    statusOffline: "Reconectando",
    statusWorldSignedOut: "Iniciar sesión",
    signInToChat: "Inicia sesión para hablar con todo el mundo",
    signInToChatBody:
      "La sala mundial conecta jugadores de cualquier país. Inicia sesión con una cuenta de correo para entrar; tu apodo sale de la cuenta.",
    signInToChatCta: "Abrir ajustes de cuenta",
    worldNick: "Tú",
    worldEmptyTitle: "La sala mundial está tranquila",
    worldEmptyBody: "Saluda: cualquiera que juegue a Snakebyte puede leerlo.",
  },
  leaderboard: {
    title: "Marcador",
    subtitle: "Tus mejores partidas, guardadas solo en este navegador.",
    localBadge: "Local",
    summaryAria: "Resumen del marcador",
    personalBest: "Mejor marca",
    classicBest: "Mejor clásico",
    savedRuns: "Partidas",
    modesPlayed: "Modos jugados",
    filterDifficultyAria: "Filtrar por dificultad",
    filterRuleSetAria: "Filtrar por tipo de reglas",
    all: "Todos",
    allRules: "Todas",
    classic: "Clásico",
    custom: "Propio",
    clear: "Borrar",
    confirmAria: "Confirmar borrado",
    confirmPrompt: (count) =>
      `¿Borrar las ${count} partidas guardadas? Solo afecta a este navegador y no se puede deshacer.`,
    confirmYes: "Borrar puntos",
    confirmNo: "Cancelar",
    tableAria: "Puntuaciones locales",
    tableCaption: "Tus mejores partidas ordenadas por puntuación",
    colRank: "Pos.",
    colMode: "Modo",
    colApples: "Manzanas",
    colWhen: "Cuándo",
    colScore: "Puntos",
    justNow: "Ahora",
    minutesAgo: (m) => `hace ${m}m`,
    hoursAgo: (h) => `hace ${h}h`,
    daysAgo: (d) => `hace ${d}d`,
    emptyFirst: "Tu primera partida marca el ritmo.",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `Aún no hay partidas ${ruleLabel} ${modeLabel}.`.replace(/\s+/g, " "),
    emptyFirstHint: "Cada partida completada se guarda aquí automáticamente.",
    emptyFilteredHint: "Prueba otro filtro o completa una nueva partida.",
    footnote:
      "Guardado solo en este navegador. Pasa el cursor sobre «Propio» para ver sus reglas.",
  },
  rulesDialog: {
    title: "Reglas del juego",
    subtitle: "Control total. Los cambios inician una nueva partida.",
    customLabel: "Propio",
    presetsAria: "Ajustes predefinidos",
    presets: {
      classic: "Clásico",
      goldRush: "Fiebre del oro",
      highStakes: "Alto riesgo",
    },
    groups: {
      speed: "Velocidad",
      money: "Monedas",
      length: "Longitud",
      grace: "Gracia y choques",
    },
    fields: {
      speedEasyMs: {
        label: "Paso Fácil",
        hint: "Milisegundos por paso en Fácil. Menor es más rápido.",
      },
      speedMediumMs: {
        label: "Paso Medio",
        hint: "Milisegundos por paso en Medio.",
      },
      speedHardMs: {
        label: "Paso Difícil",
        hint: "Milisegundos por paso en Difícil.",
      },
      speedRampPercent: {
        label: "Aceleración",
        hint: "Porcentaje ganado cada 4 manzanas; 0 mantiene ritmo fijo.",
      },
      moneyEasy: {
        label: "Monedas Fácil",
        hint: "Monedas por manzana normal en Fácil.",
      },
      moneyMedium: {
        label: "Monedas Medio",
        hint: "Monedas por manzana normal en Medio.",
      },
      moneyHard: {
        label: "Monedas Difícil",
        hint: "Monedas por manzana normal en Difícil.",
      },
      goldenEvery: {
        label: "Frecuencia dorada",
        hint: "Cada N manzanas aparece una manzana dorada.",
      },
      goldenMultiplier: {
        label: "Bono dorado",
        hint: "Multiplicador aplicado a la manzana dorada.",
      },
      startingLength: {
        label: "Largo inicial",
        hint: "Segmentos al comenzar una partida.",
      },
      maxLength: {
        label: "Largo máximo",
        hint: "Deja de crecer en este tope, pero sigue sumando puntos.",
      },
      minimumLength: {
        label: "Largo mínimo",
        hint: "Un choque por debajo de este largo termina la partida.",
      },
      growthPerApple: {
        label: "Crecimiento",
        hint: "Segmentos añadidos por cada manzana.",
      },
      wallCost: {
        label: "Coste de choque",
        hint: "Fragmentos perdidos al recuperarse de un golpe.",
      },
      wallGraceMs: {
        label: "Tiempo de gracia",
        hint: "Milisegundos de inmunidad tras un choque.",
      },
    },
    exactAria: (label) => `Valor exacto de ${label}`,
    exactTitle: (label) => `Introduce un valor exacto para ${label.toLowerCase()}`,
    note: "Las puntuaciones guardan sus reglas exactas para convivir en el marcador local.",
    resetClassic: "Restablecer Clásico",
    done: "Listo",
  },
  eggs: {
    secretFound: "Secreto descubierto",
    items: {
      rainbow: {
        title: "Carrera arcoíris",
        message: "Bobinas cromáticas activadas. Recorriendo toda la paleta.",
      },
      pixelParty: {
        title: "Fiesta píxel",
        message: "Encontraste el interruptor oculto de confeti.",
      },
      chromaMaster: {
        title: "Maestro cromático",
        message: "Todos los colores en orden perfecto. La cabina te saluda.",
      },
      goldRush: {
        title: "Fiebre dorada",
        message: "Tres manzanas doradas en una partida. Legendario.",
      },
      byteCabinet: {
        title: "Byte desbloqueado",
        message: "Un guiño secreto de los salones recreativos clásicos.",
      },
    },
  },
  menu: {
    aria: "Menú del juego",
    tabs: {
      levels: "Niveles",
      shop: "Tienda",
      closet: "Vestuario",
      settings: "Ajustes",
    },
    levelLabel: (level) => `Nivel ${level}`,
    worldLabel: (world) => `Mundo ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `${coins} monedas`,
    nextUnlock: (level) => `El mundo 2 se abre en el nivel ${level}`,
    worldClear: "Mundo 1 superado",
    worldTwoLocked: (level) => `Nivel ${level} para abrir el mundo 2`,
    worldTwoUnlocked: "Mundo 2 desbloqueado",
    worldOneName: "Pradera de neón",
    worldTwoName: "Abismo ultravioleta",
    levelTrackAria: "Progreso de nivel",
    milestoneEvery: (step) => `Un hito nuevo cada ${step} niveles`,
    levelBadge: (level) => `Niv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "Tienda",
    shopSubtitle: "Gasta las monedas que ganas jugando.",
    shopSkins: "Aspectos",
    shopBackgrounds: "Fondos",
    shopPowerUps: "Mejoras",
    shopAuras: "Auras",
    buy: "Comprar",
    buyAria: (name, price) => `Comprar ${name} por ${price} monedas`,
    owned: "En posesión",
    equipped: "Equipado",
    equip: "Equipar",
    equipAria: (name) => `Equipar ${name}`,
    needCoins: "Faltan monedas",
    purchased: (name) => `${name} comprado`,
    notEnoughCoins: "Aún no tienes monedas suficientes. ¡Sigue jugando!",
    colorLocked: "Ese color viene con una piel. Cómprala en la tienda.",
    headerSignIn: "Entrar",
    headerAccountHint: "Inicia sesión para guardar el progreso en todos tus dispositivos",
    uploadBackgroundTitle: "Tu propia imagen",
    uploadBackgroundBody: "Sube una foto para jugar encima. Solo se guarda en este dispositivo.",
    uploadBackgroundCta: "Subir imagen",
    customBackgroundLabel: "Mi imagen",
    removeBackground: "Quitar",
    uploadBackgroundTooBig: "Esa imagen es demasiado grande; prueba con una más pequeña.",
    uploadBackgroundBadType: "Ese formato no es compatible; usa JPEG, PNG o WebP.",
    uploadBackgroundFailed: "No se pudo leer esa imagen.",
    uploadBackgroundSaved: "Imagen establecida como fondo.",
    alreadyOwned: "Ya es tuyo.",
    purchaseFailed: "La compra no se completó.",
    customColorLabel: "Color libre",
    powerUpSlots: (used, total) => `${used} de ${total} espacios usados`,
    closetTitle: "Vestuario",
    closetSubtitle: "Elige el aspecto con el que entras a la sala.",
    closetSkinLegend: "Aspecto de serpiente",
    closetBackgroundLegend: "Fondo",
    closetPowerLegend: "Mejoras",
    backgroundForest: "Bosque",
    backgroundMidnight: "Medianoche",
    backgroundSunset: "Atardecer",
    backgroundCandy: "Caramelo",
    backgroundBorealis: "Aurora",
    backgroundLava: "Lava",
    backgroundCircuit: "Circuito",
    powerExtraGrace: "Gracia extra",
    powerExtraGraceNote: "Añade 0,6 s de margen recuperable.",
    powerHeadStart: "Ventaja inicial",
    powerHeadStartNote: "Empiezas con dos segmentos más.",
    powerGoldenTouch: "Toque dorado",
    powerGoldenTouchNote: "Las manzanas doradas llegan antes.",
    lockedSkin: "Compra este aspecto en la tienda",
    lockedBackground: "Compra este fondo en la tienda",
    closetAuraLegend: "Aura",
    auraNone: "Sin aura",
    auraAurora: "Aurora",
    auraEmber: "Brasa",
    auraDream: "Ensueño",
    auraVoid: "Vacío",
    lockedAura: "Compra esta aura en la tienda",
    achievementsTitle: "Logros",
    achievementsProgress: (unlocked, total) => `${unlocked} de ${total} desbloqueados`,
    achievementNames: {
      firstBite: "Primer bocado",
      appleTen: "Recolector",
      appleHundred: "Centenar crujiente",
      runFive: "Habitual",
      scoreThousand: "Cuatro cifras",
      levelTen: "Vamos avanzando",
      levelFifty: "A mitad de camino",
      worldTwo: "Cruzando la puerta",
      goldenTen: "Buscador de oro",
      nightmareFirst: "Dulces sueños",
      nightmareAce: "Terror nocturno",
      victory: "Campeón",
      shopper: "Primera compra",
      collector: "Colección completa",
      glowUp: "Brillo",
      survivor: "Sigo vivo",
      endurance: "Maratón",
    },
    achievementNotes: {
      firstBite: "Cómete tu primera manzana.",
      appleTen: "Come 10 manzanas en total.",
      appleHundred: "Come 100 manzanas en total.",
      runFive: "Termina cinco partidas.",
      scoreThousand: "Consigue 1.000 en una partida.",
      levelTen: "Llega al nivel 10.",
      levelFifty: "Llega al nivel 50.",
      worldTwo: "Llega al nivel 100 y abre el mundo 2.",
      goldenTen: "Atrapa 10 manzanas doradas.",
      nightmareFirst: "Sobrevive a una partida de pesadilla.",
      nightmareAce: "Consigue 500 en modo pesadilla.",
      victory: "Gana una partida.",
      shopper: "Compra tres cosas en la tienda.",
      collector: "Ten todos los aspectos y fondos.",
      glowUp: "Ten tres auras.",
      survivor: "Sobrevive 60 segundos en una partida.",
      endurance: "Sobrevive diez minutos en total.",
    },
    achievementUnlocked: (name) => `${name} desbloqueado`,
    achievementReward: (coins) => `+${coins} monedas`,
    settingsTitle: "Ajustes",
    settingsAudio: "Audio",
    settingsSections: { play: "Jugar", audio: "Audio y vista", account: "Cuenta", admin: "Admin" },
    settingsLook: "Aspecto",
    settingsLanguage: "Idioma",
    settingsNightmare: "Modo pesadilla",
    nightmareOn: "Pesadilla activada",
    nightmareOff: "Pesadilla desactivada",
    nightmareSecret: "Modo secreto",
    nightmareLocked: "Sin descubrir",
    nightmareHint: "Algo se esconde en la marca de versión al pie de la página.",
    nightmareSpeed: "Serpiente a doble velocidad",
    nightmareTrail: "Estela de un segundo",
    resetProgress: "Reiniciar progreso",
    resetProgressAria: "Reiniciar niveles, monedas y compras",
    resetConfirm: "¿Reiniciar todo?",
    resetCancel: "Cancelar",
    progressSaved: "Progreso guardado",
    statsTitle: "Estadísticas",
    statRuns: "Partidas",
    statApples: "Manzanas",
    statBest: "Récord",
    statGolden: "Doradas",
    statNightmare: "Pesadilla",
    nextLevel: (xp) => `${xp} XP para el siguiente nivel`,
    maxLevel: "Nivel máximo",
    worldTwoBanner: "Mundo 2 desbloqueado",
    worldTwoBannerBody: "El abismo ultravioleta está abierto. Más velocidad, colores más duros, sin piedad.",
    coinEarn: (coins, xp) => `+${coins} monedas, +${xp} XP`,
    levelUp: (level) => `¡Nivel ${level}!`,
    locked: "Bloqueado",
    skinNames: {
      lime: "Lima",
      mint: "Menta",
      cyan: "Cian",
      violet: "Violeta",
      magenta: "Magenta",
      coral: "Coral",
      gold: "Oro",
      midnight: "Medianoche",
    },
    skinNotes: {
      cute: "Redonda, brillante y muy orgullosa de sí misma.",
      pixel: "Bloques retro macizos con un guiño.",
      royal: "Una coronita, mucha confianza.",
      shadow: "Elegante, silenciosa y algo misteriosa.",
    },
    levelNames: {
      "1_9": "Primeros movimientos",
      "10_24": "Encontrar el ritmo",
      "25_49": "Giros cerrados",
      "50_74": "Temporada dorada",
      "75_99": "Ascenso final",
      "100": "Puerta del mundo 2",
      "101_149": "Ultravioleta",
      "150_200": "Vacío profundo",
    },
    buildStampAria: "Versión de compilación. Quizá pase algo si la pulsas.",
    buildStampTitle: "¿Secreto?",
  },
};

const fr: Translations = {
  skipToGame: "Aller au jeu",
  arcadeControls: "Commandes de la borne",
  howToPlay: "Comment jouer",
  language: {
    label: "Langue",
    menuLabel: "Choisir la langue",
    buttonAria: (current) => `Langue : ${current}`,
  },
  theme: {
    switchLight: "Passer au thème clair",
    switchDark: "Passer au thème sombre",
    titleDark: "Thème sombre actif. Passer au thème clair.",
    titleLight: "Thème clair actif. Passer au thème sombre.",
    darkMode: "Mode sombre",
    lightMode: "Mode clair",
    on: "Oui",
    off: "Non",
  },
  sound: {
    mute: "Couper les sons",
    enable: "Activer les sons",
    on: "Son oui",
    off: "Son non",
  },
  music: {
    mute: "Couper la musique",
    enable: "Activer la musique",
    on: "Musique oui",
    off: "Musique non",
  },
  rulesButton: {
    label: "Règles",
    aria: "Règles du jeu",
    title: "Règles du jeu (G)",
  },
  collection: {
    title: "Collection arcade",
    cartridgeNo: "N° 001",
    verifiedTitle: "Intégrité vérifiée",
    soloTitle: "Borne solo",
    sealedBuild: "Version scellée",
    resetMode: "Mode réinit.",
    soloArcade: "Borne solo",
    cabinetReset: "Borne réinitialisée",
    disabledSession: "Les scores locaux sont désactivés pour cette session.",
    savedNormally: "Les nouvelles parties seront enregistrées normalement.",
  },
  hud: {
    cabinetAria: "Borne d'arcade Snakebyte",
    screenAria: "Écran de jeu Snakebyte",
    money: "Pièces",
    best: "Record",
    survival: "Survie",
    survivalAria: (seconds) => `Prime de survie : ${seconds} secondes en vie sur cette partie`,
    resumeAria: "Reprendre la partie",
    pauseAria: "Mettre en pause",
    pauseTitle: "Pause ou reprise (Space)",
    enterFullscreenAria: "Plein écran",
    exitFullscreenAria: "Quitter le plein écran",
    enterFullscreenTitle: "Plein écran",
    exitFullscreenTitle: "Quitter le plein écran",
  },
  start: {
    forestAlt:
      "Un serpent pixelisé vert rejoint une pomme rouge dans une forêt au clair de lune.",
    eyebrow: "Création arcade",
    secretTitleTooltip: "Cette borne cache quelques secrets.",
    tagline: "Mangez. Grandissez. Battez votre record.",
    startGame: "Jouer",
    orPress: "ou appuyez sur",
    press: "appuyez sur",
    spaceKey: "Space",
    tapToPlay: "Touchez pour jouer",
  },
  paused: {
    eyebrow: "Partie en attente",
    title: "Pause",
    body: "La prochaine pomme peut attendre.",
    resume: "Reprendre",
    restartAria: "Recommencer la partie",
    restart: "Recommencer",
    backToTitle: "Retour à l'écran titre",
  },
  end: {
    newBest: "Nouveau record personnel",
    runComplete: "Partie terminée",
    youWin: "Victoire !",
    gameOver: "Fin de partie",
    coins: "Pièces",
    applesCount: (count) => `${count} ${count === 1 ? "pomme" : "pommes"}`,
    survived: (clock) => `Survie : ${clock}`,
    survivalPay: (coins) => `+${coins} pièces de survie`,
    modeLabel: (modeName) => `Mode ${modeName}`,
    openBoardAria: "Ouvrir le classement local",
    topOfBoard: "En tête du classement",
    rankOnBoard: (rank) => `Classé #${rank} sur cette borne`,
    playAgain: "Rejouer",
    backToTitle: "Retour à l'écran titre",
  },
  status: {
    recoveryGrace: "Grâce active",
    ready: "Prêt à jouer",
    playing: "Partie en cours",
    paused: "Jeu en pause",
    over: "Partie terminée",
    won: "Grille complétée",
    graceActive: "Bouclier actif",
    graceTitle: "Les chocs supplémentaires sont gratuits pendant la grâce",
  },
  touch: {
    aria: "Instructions tactiles",
    swipe: "Glissez pour tourner",
    directions: "Haut · Bas · Gauche · Droite",
  },
  controls: {
    aria: "Raccourcis clavier",
    heading: "Commandes",
    or: "ou",
    move: "Diriger",
    pauseResumeAria: "Pause ou reprise",
    pause: "Pause",
    resume: "Suite",
    restartAria: "Recommencer",
    restart: "Rejouer",
    colorAria: "Changer la couleur du serpent",
    color: "Couleur",
    boardAria: "Ouvrir le classement local",
    localLeaderboard: "Classement local",
  },
  footer: {
    noCoins: "Partie gratuite",
    firewall: "Pare-feu",
    embedded: "Intégré",
    devMode: "Mode dév",
    firewallOff: "Pare-feu off",
  },
  srStatus: {
    ready: (modeName) => `Prêt. Difficulté ${modeName}. Appuyez sur Space pour jouer.`,
    active: (status, score, fragments) =>
      `${status}. Score ${score}. ${fragments} fragments restants.`,
  },
  modes: {
    easy: {
      label: "Facile",
      description: "Calme et indulgent",
      track: "Clairière Lunaire",
    },
    medium: {
      label: "Moyen",
      description: "Virages vifs et synth-funk",
      track: "Groove Néon",
    },
    hard: {
      label: "Difficile",
      description: "Cadence fulgurante",
      track: "Duel Cyber",
    },
  },
  colors: {
    lime: "Citron vert",
    mint: "Menthe",
    cyan: "Cyan",
    blue: "Bleu",
    violet: "Violet",
    magenta: "Magenta",
    coral: "Corail",
    gold: "Or",
    custom: "Perso",
  },
  side: {
    panelAria: "Réglages et classement local",
    difficultyTitle: "Difficulté",
    difficultyOptionAria: (modeName) => `Difficulté ${modeName}`,
    trackTitle: (trackName) => `Musique : ${trackName}`,
    snakeColorTitle: "Couleur du serpent",
    presetsAria: "Palettes du serpent",
    swatchAria: (colorName) => `Couleur ${colorName}`,
    customColorAria: "Couleur personnalisée",
    customColorTitle: "Choisir une couleur personnalisée",
    customLabel: "Perso",
    resetAria: "Réinitialiser en Citron vert",
    resetTitle: "Revenir au Citron vert",
    resetLabel: "Réinit.",
    leaderboardTitle: "Classement",
    localBadge: "Local",
    savedRunsCaption: (count) =>
      `${count} ${count === 1 ? "partie enregistrée" : "parties enregistrées"}`,
    emptyRunsCaption: "Vos meilleures parties sur cet appareil",
    topFiveCaption: "Vos cinq meilleurs scores locaux",
    colMode: "Mode",
    colScore: "Score",
    customRulesAria: "Règles perso",
    customRulesPrefix: "Règles perso",
    privateNote: "Privé sur ce navigateur",
    viewAllAria: "Voir tous les scores locaux",
    viewAll: "Tout voir",
    goldenBiteTitle: "Pomme dorée",
    nextOne: "La prochaine",
    inCount: (count) => `Dans ${count}`,
    progressAria: "Progression vers la prochaine pomme dorée",
    statApples: "Pommes",
    statLength: "Taille",
    statPace: "Allure",
    statMoney: "Gain",
    statMoneyTitle: "Pièces gagnées par pomme normale",
    statFragments: "Boucliers",
    statFragmentsTitle: "Segments de réserve en cas de choc",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} pièces/pomme · dorée toutes les ${rules.goldenEvery} · ${rules.goldenMultiplier}× · taille ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/pomme · choc -${rules.wallCost} · grâce ${graceSeconds}s`,
  },
  dialogs: {
    closeAria: "Fermer la fenêtre",
    kickerScores: "Snakebyte / Tableau local",
    kickerRules: "Snakebyte / Livre des règles",
    kickerHelp: "Snakebyte / Manuel de jeu",
    helpTitle: "Comment jouer",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `Vous débutez avec ${startingLength} segments face à la première pomme. Mangez pour grandir. Un choc contre un mur ou votre corps coûte ${wallCost === 1 ? "un fragment" : `${wallCost} fragments`} et offre un court répit ; sous la taille minimale (${minimumLength}), un autre choc met fin à la partie.`,
    helpSteer: "Diriger",
    helpArrows: "Flèches",
    helpPauseResume: "Pause / reprise",
    helpRestart: "Relance rapide",
    helpLeaderboard: "Classement",
    helpSnakeColor: "Couleur",
    helpGameRules: "Règles",
    helpOnMobile: "Sur mobile",
    helpSwipeAny: "Glissez dans n'importe quelle direction",
    helpBiteTitle: "Chaque bouchée compte.",
    helpBiteBody: (rules) =>
      `Facile : ${rules.moneyEasy} pts. Moyen : ${rules.moneyMedium}. Difficile : ${rules.moneyHard}.`,
    helpGoldenBody: (rules) =>
      `Chaque ${rules.goldenEvery}e pomme est dorée et vaut ${rules.goldenMultiplier}x points.`,
    helpPrivacyTitle: "Confidentialité totale.",
    helpPrivacyBody:
      "Aucun compte, aucune requête réseau. Vos scores et réglages restent dans ce navigateur.",
    helpGotIt: "Compris",
    switchTitle: "Changer de mode ?",
    switchIntro: (modeName) => ({
      before: "Lancer une nouvelle partie en ",
      mode: modeName,
      after: ". Votre partie en cours prendra fin.",
    }),
    switchStart: (modeName) => `Lancer ${modeName}`,
    switchKeep: "Garder cette partie",
  },
  chat: {
    button: "Chat",
    openAria: "Ouvrir le chat en direct",
    collapseAria: "Réduire le chat en direct",
    expandAria: "Déployer le chat en direct",
    panelAria: "Chat en direct avec les autres joueurs",
    title: "Chat en direct",
    subtitle: "Ce salon",
    statusLocal: "Sur cet appareil",
    statusError: "Chat indisponible",
    localTitle: "Sur cet appareil",
    localBody: "Le chat est enregistré dans ce navigateur et apparaît dans tous les onglets Snakebyte de cet appareil. Rien n'est envoyé à un serveur.",
    nicknameLabel: "Pseudo",
    nicknamePlaceholder: "Votre nom",
    nicknameSave: "Enregistrer",
    nicknameChange: "Changer",
    nicknameInvalid: "Choisissez d'abord un pseudo",
    messageAria: "Message du chat",
    messagePlaceholder: "Dites quelque chose…",
    send: "Envoyer",
    shareScore: "Partager le score",
    shareScoreHint: "Terminez une partie pour partager un score",
    sharedNotice: "Score partagé dans le chat",
    emptyTitle: "Aucun message pour l'instant",
    emptyBody: "Dites bonjour ou publiez votre meilleure partie.",
    scoreCardLabel: (modeName) => `a partagé une partie en ${modeName}`,
    scoreCardCoins: "pièces",
    scoreCardApples: (count) => `${count} pommes`,
    scoreCardCustom: "Règles perso",
    privacyNote: "Visible par tout le salon. Ne partagez pas de données personnelles.",
    rateLimited: "Patientez un instant avant d'envoyer.",
    sendFailed: "Message non envoyé. Vérifiez votre connexion.",
    newMessages: (count) => `${count} nouveaux`,
    you: "Vous",
    lobbyDevice: "Cet appareil",
    lobbyWorld: "Mondial",
    lobbyAria: "Choisir un salon",
    statusWorldLive: "En direct",
    statusConnecting: "Connexion…",
    statusOffline: "Reconnexion",
    statusWorldSignedOut: "Se connecter",
    signInToChat: "Connectez-vous pour parler au monde entier",
    signInToChatBody:
      "Le salon mondial relie des joueurs du monde entier. Connectez-vous avec un compte e-mail pour le rejoindre ; votre pseudo vient du compte.",
    signInToChatCta: "Ouvrir les réglages du compte",
    worldNick: "Vous",
    worldEmptyTitle: "Le salon mondial est calme",
    worldEmptyBody: "Dites bonjour — tous les joueurs de Snakebyte peuvent le lire.",
  },
  leaderboard: {
    title: "Classement",
    subtitle: "Vos meilleures parties, stockées uniquement dans ce navigateur.",
    localBadge: "Local",
    summaryAria: "Résumé du classement",
    personalBest: "Record perso",
    classicBest: "Record classique",
    savedRuns: "Parties",
    modesPlayed: "Modes joués",
    filterDifficultyAria: "Filtrer par difficulté",
    filterRuleSetAria: "Filtrer par type de règles",
    all: "Tous",
    allRules: "Toutes règles",
    classic: "Classique",
    custom: "Perso",
    clear: "Effacer",
    confirmAria: "Confirmer la suppression",
    confirmPrompt: (count) =>
      `Effacer les ${count} parties enregistrées ? Action irréversible sur ce navigateur.`,
    confirmYes: "Effacer les scores",
    confirmNo: "Annuler",
    tableAria: "Meilleurs scores locaux",
    tableCaption: "Vos meilleures parties classées par score",
    colRank: "Rang",
    colMode: "Mode",
    colApples: "Pommes",
    colWhen: "Quand",
    colScore: "Score",
    justNow: "À l'instant",
    minutesAgo: (m) => `il y a ${m} min`,
    hoursAgo: (h) => `il y a ${h} h`,
    daysAgo: (d) => `il y a ${d} j`,
    emptyFirst: "Votre première partie donnera le ton.",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `Aucune partie ${ruleLabel} ${modeLabel} pour l'instant.`.replace(/\s+/g, " "),
    emptyFirstHint: "Chaque partie terminée est enregistrée ici automatiquement.",
    emptyFilteredHint: "Essayez un autre filtre ou terminez une nouvelle partie.",
    footnote:
      "Enregistré localement sans connexion réseau. Survolez un badge « Perso » pour voir ses règles.",
  },
  rulesDialog: {
    title: "Règles du jeu",
    subtitle: "Contrôle complet. Toute modification relance une partie.",
    customLabel: "Perso",
    presetsAria: "Préréglages de règles",
    presets: {
      classic: "Classique",
      goldRush: "Ruée vers l'or",
      highStakes: "Haut risque",
    },
    groups: {
      speed: "Vitesse",
      money: "Pièces",
      length: "Longueur",
      grace: "Grâce et collisions",
    },
    fields: {
      speedEasyMs: {
        label: "Pas Facile",
        hint: "Millisecondes par pas en Facile. Plus bas = plus rapide.",
      },
      speedMediumMs: {
        label: "Pas Moyen",
        hint: "Millisecondes par pas en Moyen.",
      },
      speedHardMs: {
        label: "Pas Difficile",
        hint: "Millisecondes par pas en Difficile.",
      },
      speedRampPercent: {
        label: "Accélération",
        hint: "Pourcentage gagné toutes les 4 pommes ; 0 pour vitesse fixe.",
      },
      moneyEasy: {
        label: "Gain Facile",
        hint: "Pièces par pomme ordinaire en Facile.",
      },
      moneyMedium: {
        label: "Gain Moyen",
        hint: "Pièces par pomme ordinaire en Moyen.",
      },
      moneyHard: {
        label: "Gain Difficile",
        hint: "Pièces par pomme ordinaire en Difficile.",
      },
      goldenEvery: {
        label: "Fréquence dorée",
        hint: "Chaque Nième pomme déclenche un bonus doré.",
      },
      goldenMultiplier: {
        label: "Multiplicateur doré",
        hint: "Multiplicateur de pièces d'une pomme dorée.",
      },
      startingLength: {
        label: "Taille initiale",
        hint: "Nombre de segments au départ.",
      },
      maxLength: {
        label: "Taille maximale",
        hint: "Le serpent cesse de grandir à cette limite mais marque toujours.",
      },
      minimumLength: {
        label: "Taille minimale",
        hint: "Un choc sous cette limite met fin à la partie.",
      },
      growthPerApple: {
        label: "Croissance par pomme",
        hint: "Segments ajoutés progressivement après chaque pomme.",
      },
      wallCost: {
        label: "Coût de collision",
        hint: "Fragments perdus lors d'un choc récupéré.",
      },
      wallGraceMs: {
        label: "Durée de grâce",
        hint: "Millisecondes d'immunité après une collision.",
      },
    },
    exactAria: (label) => `Valeur exacte pour ${label}`,
    exactTitle: (label) => `Saisir une valeur exacte (${label.toLowerCase()})`,
    note: "Chaque score conserve ses règles exactes pour rester valide au classement local.",
    resetClassic: "Revenir au Classique",
    done: "Terminé",
  },
  eggs: {
    secretFound: "Secret trouvé",
    items: {
      rainbow: {
        title: "Course arc-en-ciel",
        message: "Bobines chromatiques activées ! Toute la palette défile.",
      },
      pixelParty: {
        title: "Fête pixel",
        message: "Vous avez trouvé le bouton caché à confettis !",
      },
      chromaMaster: {
        title: "Maître chromatique",
        message: "Chaque teinte dans l'ordre parfait. La borne vous salue.",
      },
      goldRush: {
        title: "Ruée d'or",
        message: "Trois pommes dorées en une seule partie. Légendaire.",
      },
      byteCabinet: {
        title: "Byte débloqué",
        message: "Un code secret venu des salles d'arcade d'antan.",
      },
    },
  },
  menu: {
    aria: "Menu du jeu",
    tabs: {
      levels: "Niveaux",
      shop: "Boutique",
      closet: "Garde-robe",
      settings: "Réglages",
    },
    levelLabel: (level) => `Niveau ${level}`,
    worldLabel: (world) => `Monde ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `${coins} pièces`,
    nextUnlock: (level) => `Monde 2 au niveau ${level}`,
    worldClear: "Monde 1 terminé",
    worldTwoLocked: (level) => `Niveau ${level} pour le monde 2`,
    worldTwoUnlocked: "Monde 2 débloqué",
    worldOneName: "Prairie néon",
    worldTwoName: "Abysses ultraviolets",
    levelTrackAria: "Progression de niveau",
    milestoneEvery: (step) => `Un palier tous les ${step} niveaux`,
    levelBadge: (level) => `Niv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "Boutique",
    shopSubtitle: "Dépensez les pièces gagnées en jouant.",
    shopSkins: "Apparences",
    shopBackgrounds: "Fonds",
    shopPowerUps: "Bonus",
    shopAuras: "Auras",
    buy: "Acheter",
    buyAria: (name, price) => `Acheter ${name} pour ${price} pièces`,
    owned: "Possédé",
    equipped: "Équipé",
    equip: "Équiper",
    equipAria: (name) => `Équiper ${name}`,
    needCoins: "Pièces insuffisantes",
    purchased: (name) => `${name} acheté`,
    notEnoughCoins: "Pas encore assez de pièces. Continuez à jouer !",
    colorLocked: "Cette couleur vient avec une peau. Achetez-la dans la boutique.",
    headerSignIn: "Connexion",
    headerAccountHint: "Connectez-vous pour synchroniser votre progression",
    uploadBackgroundTitle: "Votre propre image",
    uploadBackgroundBody: "Importez une photo pour jouer dessus. Elle reste sur cet appareil.",
    uploadBackgroundCta: "Importer une image",
    customBackgroundLabel: "Mon image",
    removeBackground: "Retirer",
    uploadBackgroundTooBig: "Cette image est trop lourde ; essayez-en une plus petite.",
    uploadBackgroundBadType: "Ce format n'est pas pris en charge ; utilisez JPEG, PNG ou WebP.",
    uploadBackgroundFailed: "Impossible de lire cette image.",
    uploadBackgroundSaved: "Image définie comme fond.",
    alreadyOwned: "Déjà à vous.",
    purchaseFailed: "L'achat n'a pas abouti.",
    customColorLabel: "Couleur libre",
    powerUpSlots: (used, total) => `${used} emplacements sur ${total} utilisés`,
    closetTitle: "Garde-robe",
    closetSubtitle: "Choisissez le look qui entre dans la salle.",
    closetSkinLegend: "Apparence du serpent",
    closetBackgroundLegend: "Fond",
    closetPowerLegend: "Bonus",
    backgroundForest: "Forêt",
    backgroundMidnight: "Minuit",
    backgroundSunset: "Coucher de soleil",
    backgroundCandy: "Bonbon",
    backgroundBorealis: "Aurore",
    backgroundLava: "Lave",
    backgroundCircuit: "Circuit",
    powerExtraGrace: "Grâce supplémentaire",
    powerExtraGraceNote: "Ajoute 0,6 s de marge récupérable.",
    powerHeadStart: "Départ avancé",
    powerHeadStartNote: "Commence chaque partie avec deux segments de plus.",
    powerGoldenTouch: "Touche dorée",
    powerGoldenTouchNote: "Les pommes dorées arrivent plus tôt.",
    lockedSkin: "Achetez cette apparence dans la boutique",
    lockedBackground: "Achetez ce fond dans la boutique",
    closetAuraLegend: "Aura",
    auraNone: "Sans aura",
    auraAurora: "Aurore",
    auraEmber: "Braise",
    auraDream: "Rêve",
    auraVoid: "Vide",
    lockedAura: "Achetez cette aura dans la boutique",
    achievementsTitle: "Succès",
    achievementsProgress: (unlocked, total) => `${unlocked} sur ${total} débloqués`,
    achievementNames: {
      firstBite: "Première bouchée",
      appleTen: "Cueilleur",
      appleHundred: "Cent croqués",
      runFive: "Habitué",
      scoreThousand: "Quatre chiffres",
      levelTen: "Sur la bonne voie",
      levelFifty: "À mi-chemin",
      worldTwo: "Passé la porte",
      goldenTen: "Chercheur d'or",
      nightmareFirst: "Doux rêves",
      nightmareAce: "Terreur nocturne",
      victory: "Champion",
      shopper: "Premier achat",
      collector: "Collection complète",
      glowUp: "Halo",
      survivor: "Toujours en vie",
      endurance: "Marathon",
    },
    achievementNotes: {
      firstBite: "Mangez votre première pomme.",
      appleTen: "Mangez 10 pommes au total.",
      appleHundred: "Mangez 100 pommes au total.",
      runFive: "Terminez cinq parties.",
      scoreThousand: "Marquez 1 000 en une partie.",
      levelTen: "Atteignez le niveau 10.",
      levelFifty: "Atteignez le niveau 50.",
      worldTwo: "Atteignez le niveau 100 et ouvrez le monde 2.",
      goldenTen: "Attrapez 10 pommes dorées.",
      nightmareFirst: "Survivez à une partie cauchemar.",
      nightmareAce: "Marquez 500 en mode cauchemar.",
      victory: "Gagnez une partie.",
      shopper: "Achetez trois choses dans la boutique.",
      collector: "Possédez toutes les apparences et tous les fonds.",
      glowUp: "Possédez trois auras.",
      survivor: "Survivez 60 secondes en une partie.",
      endurance: "Survivez dix minutes au total.",
    },
    achievementUnlocked: (name) => `${name} débloqué`,
    achievementReward: (coins) => `+${coins} pièces`,
    settingsTitle: "Réglages",
    settingsAudio: "Audio",
    settingsSections: { play: "Jouer", audio: "Son et look", account: "Compte", admin: "Admin" },
    settingsLook: "Apparence",
    settingsLanguage: "Langue",
    settingsNightmare: "Mode cauchemar",
    nightmareOn: "Cauchemar activé",
    nightmareOff: "Cauchemar désactivé",
    nightmareSecret: "Mode secret",
    nightmareLocked: "Non découvert",
    nightmareHint: "Quelque chose se cache dans la mention de version en bas de page.",
    nightmareSpeed: "Serpent à double vitesse",
    nightmareTrail: "Sillage d'une seconde",
    resetProgress: "Réinitialiser",
    resetProgressAria: "Réinitialiser niveaux, pièces et achats",
    resetConfirm: "Tout réinitialiser ?",
    resetCancel: "Annuler",
    progressSaved: "Progression enregistrée",
    statsTitle: "Statistiques",
    statRuns: "Parties",
    statApples: "Pommes",
    statBest: "Record",
    statGolden: "Dorées",
    statNightmare: "Cauchemar",
    nextLevel: (xp) => `${xp} XP avant le niveau suivant`,
    maxLevel: "Niveau maximal",
    worldTwoBanner: "Monde 2 débloqué",
    worldTwoBannerBody: "Les abysses ultraviolets sont ouverts. Plus vite, plus net, sans pitié.",
    coinEarn: (coins, xp) => `+${coins} pièces, +${xp} XP`,
    levelUp: (level) => `Niveau ${level} !`,
    locked: "Verrouillé",
    skinNames: {
      lime: "Citron vert",
      mint: "Menthe",
      cyan: "Cyan",
      violet: "Violet",
      magenta: "Magenta",
      coral: "Corail",
      gold: "Or",
      midnight: "Minuit",
    },
    skinNotes: {
      cute: "Ronde, brillante et très fière d'elle.",
      pixel: "Gros blocs rétro et un clin d'œil.",
      royal: "Une petite couronne, beaucoup d'assurance.",
      shadow: "Élégant, silencieux et un peu mystérieux.",
    },
    levelNames: {
      "1_9": "Premiers frétillements",
      "10_24": "Trouver le rythme",
      "25_49": "Virages serrés",
      "50_74": "Saison dorée",
      "75_99": "Ascension finale",
      "100": "Porte du monde 2",
      "101_149": "Ultraviolet",
      "150_200": "Vide profond",
    },
    buildStampAria: "Version de compilation. Il pourrait se passer quelque chose.",
    buildStampTitle: "Secret ?",
  },
};

const de: Translations = {
  skipToGame: "Zum Spiel springen",
  arcadeControls: "Arcade-Steuerung",
  howToPlay: "Spielanleitung",
  language: {
    label: "Sprache",
    menuLabel: "Sprache wählen",
    buttonAria: (current) => `Sprache: ${current}`,
  },
  theme: {
    switchLight: "Zum hellen Modus wechseln",
    switchDark: "Zum dunklen Modus wechseln",
    titleDark: "Dunkler Modus aktiv. Zum hellen Modus wechseln.",
    titleLight: "Heller Modus aktiv. Zum dunklen Modus wechseln.",
    darkMode: "Dunkelmodus",
    lightMode: "Hellmodus",
    on: "An",
    off: "Aus",
  },
  sound: {
    mute: "Ton stummschalten",
    enable: "Ton einschalten",
    on: "Ton an",
    off: "Ton aus",
  },
  music: {
    mute: "Musik stummschalten",
    enable: "Musik einschalten",
    on: "Musik an",
    off: "Musik aus",
  },
  rulesButton: {
    label: "Regeln",
    aria: "Spielregeln",
    title: "Spielregeln (G)",
  },
  collection: {
    title: "Arcade-Sammlung",
    cartridgeNo: "Nr. 001",
    verifiedTitle: "Build-Integrität geprüft",
    soloTitle: "Einzelspieler-Automat",
    sealedBuild: "Versiegelter Build",
    resetMode: "Reset-Modus",
    soloArcade: "Solo-Arcade",
    cabinetReset: "Automat zurückgesetzt",
    disabledSession: "Lokale Highscores sind für diese Sitzung deaktiviert.",
    savedNormally: "Neue Läufe werden normal gespeichert.",
  },
  hud: {
    cabinetAria: "Snakebyte Arcade-Automat",
    screenAria: "Snakebyte Spielfeld",
    money: "Münzen",
    best: "Rekord",
    survival: "Überleben",
    survivalAria: (seconds) => `Überlebensbonus: ${seconds} Sekunden in diesem Lauf`,
    resumeAria: "Spiel fortsetzen",
    pauseAria: "Spiel pausieren",
    pauseTitle: "Pause oder weiter (Space)",
    enterFullscreenAria: "Vollbild starten",
    exitFullscreenAria: "Vollbild beenden",
    enterFullscreenTitle: "Vollbild",
    exitFullscreenTitle: "Vollbild beenden",
  },
  start: {
    forestAlt:
      "Eine grüne Pixelschlange trifft im Mondscheinwald auf einen roten Apfel.",
    eyebrow: "Arcade-Original",
    secretTitleTooltip: "Dieser Automat hütet ein paar Geheimnisse.",
    tagline: "Futtern. Wachsen. Rekord knacken.",
    startGame: "Spiel starten",
    orPress: "oder drücke",
    press: "drücke",
    spaceKey: "Space",
    tapToPlay: "Tippen zum Spielen",
  },
  paused: {
    eyebrow: "Lauf pausiert",
    title: "Pause",
    body: "Der nächste Apfel läuft nicht weg.",
    resume: "Weiter",
    restartAria: "Pausierten Lauf neu starten",
    restart: "Neu starten",
    backToTitle: "Zum Titelbild",
  },
  end: {
    newBest: "Neuer persönlicher Rekord",
    runComplete: "Lauf beendet",
    youWin: "Gewonnen!",
    gameOver: "Spiel vorbei",
    coins: "Münzen",
    applesCount: (count) => `${count} ${count === 1 ? "Apfel" : "Äpfel"}`,
    survived: (clock) => `Überlebt: ${clock}`,
    survivalPay: (coins) => `+${coins} Überlebensmünzen`,
    modeLabel: (modeName) => `Modus ${modeName}`,
    openBoardAria: "Lokale Bestenliste öffnen",
    topOfBoard: "Platz 1 der Bestenliste",
    rankOnBoard: (rank) => `Platz #${rank} auf der Liste`,
    playAgain: "Nochmal spielen",
    backToTitle: "Zum Titelbild",
  },
  status: {
    recoveryGrace: "Schutzzeit aktiv",
    ready: "Bereit für Eingabe",
    playing: "Lauf aktiv",
    paused: "Pausiert",
    over: "Lauf beendet",
    won: "Feld geräumt",
    graceActive: "Schutz aktiv",
    graceTitle: "Weitere Treffer kosten nichts, solange die Schutzzeit läuft",
  },
  touch: {
    aria: "Touch-Steuerung",
    swipe: "Wischen zum Lenken",
    directions: "Hoch · Runter · Links · Rechts",
  },
  controls: {
    aria: "Tastenkürzel",
    heading: "Steuerung",
    or: "oder",
    move: "Lenken",
    pauseResumeAria: "Pausieren oder fortsetzen",
    pause: "Pause",
    resume: "Weiter",
    restartAria: "Lauf neu starten",
    restart: "Neustart",
    colorAria: "Schlangenfarbe wechseln",
    color: "Farbe",
    boardAria: "Lokale Bestenliste öffnen",
    localLeaderboard: "Lokale Bestenliste",
  },
  footer: {
    noCoins: "Freispiel ohne Münzen",
    firewall: "Firewall",
    embedded: "Eingebettet",
    devMode: "Dev-Modus",
    firewallOff: "Firewall aus",
  },
  srStatus: {
    ready: (modeName) => `Bereit. Schwierigkeit ${modeName}. Space zum Starten.`,
    active: (status, score, fragments) =>
      `${status}. Punkte ${score}. Noch ${fragments} Schutzsegmente.`,
  },
  modes: {
    easy: {
      label: "Leicht",
      description: "Ruhig und verzeihend",
      track: "Mondlichtwiese",
    },
    medium: {
      label: "Mittel",
      description: "Flotte Kurven & Synth-Funk",
      track: "Neon-Groove",
    },
    hard: {
      label: "Schwer",
      description: "Rasantes Boss-Tempo",
      track: "Boss-Overdrive",
    },
  },
  colors: {
    lime: "Limette",
    mint: "Minze",
    cyan: "Cyan",
    blue: "Blau",
    violet: "Violett",
    magenta: "Magenta",
    coral: "Koralle",
    gold: "Gold",
    custom: "Eigene",
  },
  side: {
    panelAria: "Einstellungen und lokale Bestenliste",
    difficultyTitle: "Schwierigkeit",
    difficultyOptionAria: (modeName) => `Schwierigkeit ${modeName}`,
    trackTitle: (trackName) => `Musik: ${trackName}`,
    snakeColorTitle: "Schlangenfarbe",
    presetsAria: "Farbvorlagen",
    swatchAria: (colorName) => `Farbe ${colorName}`,
    customColorAria: "Eigene Schlangenfarbe",
    customColorTitle: "Eigene Farbe wählen",
    customLabel: "Eigene",
    resetAria: "Farbe auf Limette zurücksetzen",
    resetTitle: "Auf Limette zurücksetzen",
    resetLabel: "Reset",
    leaderboardTitle: "Bestenliste",
    localBadge: "Lokal",
    savedRunsCaption: (count) =>
      `${count} ${count === 1 ? "Lauf" : "Läufe"} auf diesem Gerät`,
    emptyRunsCaption: "Deine besten Läufe auf diesem Gerät",
    topFiveCaption: "Deine Top 5 auf diesem Gerät",
    colMode: "Modus",
    colScore: "Punkte",
    customRulesAria: "Eigene Regeln",
    customRulesPrefix: "Eigene Regeln",
    privateNote: "Nur in diesem Browser",
    viewAllAria: "Alle lokalen Punkte anzeigen",
    viewAll: "Alle zeigen",
    goldenBiteTitle: "Goldapfel",
    nextOne: "Der nächste!",
    inCount: (count) => `In ${count}`,
    progressAria: "Fortschritt bis zum nächsten Goldapfel",
    statApples: "Äpfel",
    statLength: "Länge",
    statPace: "Tempo",
    statMoney: "Wert",
    statMoneyTitle: "Münzen pro normalem Apfel",
    statFragments: "Reserve",
    statFragmentsTitle: "Verbleibende Puffersegmente bei Kollisionen",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} Münzen/Apfel · Gold alle ${rules.goldenEvery} · ${rules.goldenMultiplier}× · Länge ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/Apfel · Treffer -${rules.wallCost} · Schutz ${graceSeconds}s`,
  },
  dialogs: {
    closeAria: "Dialog schließen",
    kickerScores: "Snakebyte / Lokale Bestenliste",
    kickerRules: "Snakebyte / Regelwerk",
    kickerHelp: "Snakebyte / Handbuch",
    helpTitle: "Spielanleitung",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `Du startest mit ${startingLength} Segmenten. Friss Äpfel, um zu wachsen. Ein Wand- oder Körpertreffer kostet ${wallCost === 1 ? "ein Segment" : `${wallCost} Segmente`} und gewährt kurzen Schutz; unter der Mindestlänge (${minimumLength}) beendet ein weiterer Treffer den Lauf.`,
    helpSteer: "Lenken",
    helpArrows: "Pfeile",
    helpPauseResume: "Pause / weiter",
    helpRestart: "Sofort-Neustart",
    helpLeaderboard: "Bestenliste",
    helpSnakeColor: "Farbe",
    helpGameRules: "Regeln",
    helpOnMobile: "Mobil",
    helpSwipeAny: "In beliebige Richtung wischen",
    helpBiteTitle: "Jeder Bissen zählt.",
    helpBiteBody: (rules) =>
      `Leicht: ${rules.moneyEasy} Pkt. Mittel: ${rules.moneyMedium}. Schwer: ${rules.moneyHard}.`,
    helpGoldenBody: (rules) =>
      `Jeder ${rules.goldenEvery}. Apfel ist golden und bringt ${rules.goldenMultiplier}x Punkte.`,
    helpPrivacyTitle: "Privat von Grund auf.",
    helpPrivacyBody:
      "Kein Konto, keine Netzwerkverbindung. Bestenliste und Farben bleiben lokal im Browser.",
    helpGotIt: "Alles klar",
    switchTitle: "Modus wechseln?",
    switchIntro: (modeName) => ({
      before: "Neuen Lauf auf ",
      mode: modeName,
      after: " starten. Dein aktueller Lauf endet.",
    }),
    switchStart: (modeName) => `${modeName} starten`,
    switchKeep: "Weiterspielen",
  },
  chat: {
    button: "Chat",
    openAria: "Live-Chat öffnen",
    collapseAria: "Live-Chat einklappen",
    expandAria: "Live-Chat ausklappen",
    panelAria: "Live-Chat mit anderen Spielern",
    title: "Live-Chat",
    subtitle: "Diese Lobby",
    statusLocal: "Auf diesem Gerät",
    statusError: "Chat nicht verfügbar",
    localTitle: "Auf diesem Gerät",
    localBody: "Der Chat wird in diesem Browser gespeichert und erscheint in allen Snakebyte-Tabs auf diesem Gerät. Es wird nichts an einen Server gesendet.",
    nicknameLabel: "Nickname",
    nicknamePlaceholder: "Dein Name",
    nicknameSave: "Speichern",
    nicknameChange: "Ändern",
    nicknameInvalid: "Wähle zuerst einen Nicknamen",
    messageAria: "Chat-Nachricht",
    messagePlaceholder: "Sag etwas…",
    send: "Senden",
    shareScore: "Punktzahl teilen",
    shareScoreHint: "Beende eine Runde, um eine Punktzahl zu teilen",
    sharedNotice: "Punktzahl im Chat geteilt",
    emptyTitle: "Noch keine Nachrichten",
    emptyBody: "Sag Hallo oder poste deine beste Runde.",
    scoreCardLabel: (modeName) => `hat eine ${modeName}-Runde geteilt`,
    scoreCardCoins: "Münzen",
    scoreCardApples: (count) => `${count} Äpfel`,
    scoreCardCustom: "Eigene Regeln",
    privacyNote: "Für alle in dieser Lobby sichtbar. Keine persönlichen Daten posten.",
    rateLimited: "Bitte einen Moment warten.",
    sendFailed: "Nachricht fehlgeschlagen. Prüfe deine Verbindung.",
    newMessages: (count) => `${count} neue`,
    you: "Du",
    lobbyDevice: "Dieses Gerät",
    lobbyWorld: "Welt",
    lobbyAria: "Lobby wählen",
    statusWorldLive: "Live",
    statusConnecting: "Verbinden…",
    statusOffline: "Neu verbinden",
    statusWorldSignedOut: "Anmelden",
    signInToChat: "Melde dich an und chatte mit der ganzen Welt",
    signInToChatBody:
      "Die Welt-Lobby verbindet Spieler überall auf der Welt. Melde dich mit einem E-Mail-Konto an, um mitzumachen — der Nickname kommt aus dem Konto.",
    signInToChatCta: "Kontoeinstellungen öffnen",
    worldNick: "Du",
    worldEmptyTitle: "In der Welt-Lobby ist es still",
    worldEmptyBody: "Sag Hallo — jede Snakebyte-Spielerin und jeder Spieler kann es lesen.",
  },
  leaderboard: {
    title: "Bestenliste",
    subtitle: "Deine besten Läufe, nur in diesem Browser gespeichert.",
    localBadge: "Lokal",
    summaryAria: "Bestenlisten-Übersicht",
    personalBest: "Rekord",
    classicBest: "Klassik-Bestwert",
    savedRuns: "Läufe",
    modesPlayed: "Gespielte Modi",
    filterDifficultyAria: "Nach Schwierigkeit filtern",
    filterRuleSetAria: "Nach Regeltyp filtern",
    all: "Alle",
    allRules: "Alle Regeln",
    classic: "Klassik",
    custom: "Eigene",
    clear: "Löschen",
    confirmAria: "Löschen bestätigen",
    confirmPrompt: (count) =>
      `Alle ${count} gespeicherten Läufe löschen? Dies betrifft nur diesen Browser.`,
    confirmYes: "Punkte löschen",
    confirmNo: "Abbrechen",
    tableAria: "Lokale Highscores",
    tableCaption: "Deine besten Läufe nach Punktzahl",
    colRank: "Rang",
    colMode: "Modus",
    colApples: "Äpfel",
    colWhen: "Wann",
    colScore: "Punkte",
    justNow: "Gerade eben",
    minutesAgo: (m) => `vor ${m} Min.`,
    hoursAgo: (h) => `vor ${h} Std.`,
    daysAgo: (d) => `vor ${d} T.`,
    emptyFirst: "Dein erster Lauf gibt das Tempo vor.",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `Noch keine ${ruleLabel} ${modeLabel} Läufe.`.replace(/\s+/g, " "),
    emptyFirstHint: "Jeder abgeschlossene Lauf wird automatisch gespeichert.",
    emptyFilteredHint: "Wähle einen anderen Filter oder spiele eine Runde.",
    footnote:
      "Nur lokal gespeichert, ohne Netzwerk. Fahre über „Eigene“, um die Regeln zu prüfen.",
  },
  rulesDialog: {
    title: "Spielregeln",
    subtitle: "Volle Kontrolle. Änderungen starten einen frischen Lauf.",
    customLabel: "Eigene",
    presetsAria: "Regelvorlagen",
    presets: {
      classic: "Klassik",
      goldRush: "Goldrausch",
      highStakes: "Hoher Einsatz",
    },
    groups: {
      speed: "Tempo",
      money: "Münzen",
      length: "Länge",
      grace: "Schutz & Treffer",
    },
    fields: {
      speedEasyMs: {
        label: "Takt Leicht",
        hint: "Millisekunden pro Schritt auf Leicht. Kleiner = schneller.",
      },
      speedMediumMs: {
        label: "Takt Mittel",
        hint: "Millisekunden pro Schritt auf Mittel.",
      },
      speedHardMs: {
        label: "Takt Schwer",
        hint: "Millisekunden pro Schritt auf Schwer.",
      },
      speedRampPercent: {
        label: "Tempokurve",
        hint: "Prozentzuwachs alle 4 Äpfel; 0 für konstantes Tempo.",
      },
      moneyEasy: {
        label: "Münzen Leicht",
        hint: "Münzen pro normalem Apfel auf Leicht.",
      },
      moneyMedium: {
        label: "Münzen Mittel",
        hint: "Münzen pro normalem Apfel auf Mittel.",
      },
      moneyHard: {
        label: "Münzen Schwer",
        hint: "Münzen pro normalem Apfel auf Schwer.",
      },
      goldenEvery: {
        label: "Goldapfel-Rate",
        hint: "Jeder N-te Apfel wird zum Goldapfel.",
      },
      goldenMultiplier: {
        label: "Gold-Multiplikator",
        hint: "Münz-Faktor für Goldäpfel.",
      },
      startingLength: {
        label: "Startlänge",
        hint: "Segmente zu Beginn eines Laufs.",
      },
      maxLength: {
        label: "Maximallänge",
        hint: "Ab hier wächst die Schlange nicht weiter, punktet aber normal.",
      },
      minimumLength: {
        label: "Mindestlänge",
        hint: "Ein Treffer unterhalb dieser Länge beendet das Spiel.",
      },
      growthPerApple: {
        label: "Wachstum pro Apfel",
        hint: "Zusätzliche Segmente pro gefressenem Apfel.",
      },
      wallCost: {
        label: "Kollisionskosten",
        hint: "Verlorene Segmente bei einem abgefangenem Treffer.",
      },
      wallGraceMs: {
        label: "Schutzzeit",
        hint: "Millisekunden Unverwundbarkeit nach einem Treffer.",
      },
    },
    exactAria: (label) => `Exakter Wert für ${label}`,
    exactTitle: (label) => `Exakten Wert für ${label} eingeben`,
    note: "Jeder Lauf speichert sein exaktes Regelset und bleibt in der lokalen Bestenliste gültig.",
    resetClassic: "Auf Klassik zurücksetzen",
    done: "Fertig",
  },
  eggs: {
    secretFound: "Geheimnis entdeckt",
    items: {
      rainbow: {
        title: "Regenbogenlauf",
        message: "Chromatische Spulen aktiv! Alle Arcade-Farben rotieren.",
      },
      pixelParty: {
        title: "Pixel-Party",
        message: "Du hast den versteckten Konfetti-Schalter gefunden!",
      },
      chromaMaster: {
        title: "Chroma-Meister",
        message: "Jede Farbe in perfekter Reihenfolge. Der Automat salutiert.",
      },
      goldRush: {
        title: "Goldrausch",
        message: "Drei Goldäpfel in einem Lauf. Legendär!",
      },
      byteCabinet: {
        title: "Byte entsperrt",
        message: "Ein Geheimcode aus den alten Spielhallen.",
      },
    },
  },
  menu: {
    aria: "Spielmenü",
    tabs: {
      levels: "Level",
      shop: "Shop",
      closet: "Garderobe",
      settings: "Einstellungen",
    },
    levelLabel: (level) => `Level ${level}`,
    worldLabel: (world) => `Welt ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `${coins} Münzen`,
    nextUnlock: (level) => `Welt 2 ab Level ${level}`,
    worldClear: "Welt 1 geschafft",
    worldTwoLocked: (level) => `Level ${level} für Welt 2`,
    worldTwoUnlocked: "Welt 2 freigeschaltet",
    worldOneName: "Neonwiese",
    worldTwoName: "Ultravioletter Abgrund",
    levelTrackAria: "Levelfortschritt",
    milestoneEvery: (step) => `Alle ${step} Level ein neuer Meilenstein`,
    levelBadge: (level) => `Lv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "Shop",
    shopSubtitle: "Gib die Münzen aus, die du beim Spielen verdienst.",
    shopSkins: "Skins",
    shopBackgrounds: "Hintergründe",
    shopPowerUps: "Power-ups",
    shopAuras: "Auren",
    buy: "Kaufen",
    buyAria: (name, price) => `${name} für ${price} Münzen kaufen`,
    owned: "Vorhanden",
    equipped: "Ausgerüstet",
    equip: "Ausrüsten",
    equipAria: (name) => `${name} ausrüsten`,
    needCoins: "Zu wenig Münzen",
    purchased: (name) => `${name} gekauft`,
    notEnoughCoins: "Noch nicht genug Münzen. Weiterspielen!",
    colorLocked: "Diese Farbe gehört zu einem Skin. Kaufe ihn zuerst im Shop.",
    headerSignIn: "Anmelden",
    headerAccountHint: "Melde dich an, um deinen Fortschritt zu synchronisieren",
    uploadBackgroundTitle: "Dein eigenes Bild",
    uploadBackgroundBody: "Lade ein Foto als Spielfeld hoch. Es bleibt auf diesem Gerät.",
    uploadBackgroundCta: "Bild hochladen",
    customBackgroundLabel: "Mein Bild",
    removeBackground: "Entfernen",
    uploadBackgroundTooBig: "Dieses Bild ist zu groß – nimm ein kleineres.",
    uploadBackgroundBadType: "Dieses Format wird nicht unterstützt – nutze JPEG, PNG oder WebP.",
    uploadBackgroundFailed: "Das Bild konnte nicht gelesen werden.",
    uploadBackgroundSaved: "Bild als Hintergrund festgelegt.",
    alreadyOwned: "Gehört dir schon.",
    purchaseFailed: "Der Kauf ging nicht durch.",
    customColorLabel: "Freie Farbe",
    powerUpSlots: (used, total) => `${used} von ${total} Plätzen belegt`,
    closetTitle: "Garderobe",
    closetSubtitle: "Wähle den Look, mit dem du in die Halle gehst.",
    closetSkinLegend: "Schlangen-Skin",
    closetBackgroundLegend: "Hintergrund",
    closetPowerLegend: "Power-ups",
    backgroundForest: "Wald",
    backgroundMidnight: "Mitternacht",
    backgroundSunset: "Sonnenuntergang",
    backgroundCandy: "Bonbon",
    backgroundBorealis: "Polarlicht",
    backgroundLava: "Lava",
    backgroundCircuit: "Schaltkreis",
    powerExtraGrace: "Extra Gnade",
    powerExtraGraceNote: "Gibt 0,6 s zusätzliche Wandgnade.",
    powerHeadStart: "Vorsprung",
    powerHeadStartNote: "Startet jeden Lauf zwei Segmente länger.",
    powerGoldenTouch: "Goldene Berührung",
    powerGoldenTouchNote: "Goldene Äpfel kommen einen Bissen früher.",
    lockedSkin: "Diesen Skin im Shop kaufen",
    lockedBackground: "Diesen Hintergrund im Shop kaufen",
    closetAuraLegend: "Aura",
    auraNone: "Keine Aura",
    auraAurora: "Polarlicht",
    auraEmber: "Glut",
    auraDream: "Traum",
    auraVoid: "Leere",
    lockedAura: "Diese Aura im Shop kaufen",
    achievementsTitle: "Erfolge",
    achievementsProgress: (unlocked, total) => `${unlocked} von ${total} freigeschaltet`,
    achievementNames: {
      firstBite: "Erster Bissen",
      appleTen: "Apfelsammler",
      appleHundred: "Hundert Knack",
      runFive: "Stammgast",
      scoreThousand: "Vierstellig",
      levelTen: "Auf dem Weg",
      levelFifty: "Halbzeit",
      worldTwo: "Durchs Tor",
      goldenTen: "Goldgräber",
      nightmareFirst: "Süße Träume",
      nightmareAce: "Nachtangst",
      victory: "Champion",
      shopper: "Erster Kauf",
      collector: "Komplettset",
      glowUp: "Leuchten",
      survivor: "Noch am Leben",
      endurance: "Marathon",
    },
    achievementNotes: {
      firstBite: "Iss deinen ersten Apfel.",
      appleTen: "Iss insgesamt 10 Äpfel.",
      appleHundred: "Iss insgesamt 100 Äpfel.",
      runFive: "Beende fünf Läufe.",
      scoreThousand: "Erreiche 1.000 in einem Lauf.",
      levelTen: "Erreiche Level 10.",
      levelFifty: "Erreiche Level 50.",
      worldTwo: "Erreiche Level 100 und öffne Welt 2.",
      goldenTen: "Fange 10 goldene Äpfel.",
      nightmareFirst: "Überlebe einen Albtraum-Lauf.",
      nightmareAce: "Erreiche 500 im Albtraum-Modus.",
      victory: "Gewinne einen Lauf.",
      shopper: "Kaufe drei Dinge im Shop.",
      collector: "Besitze alle Skins und Hintergründe.",
      glowUp: "Besitze drei Auren.",
      survivor: "Überlebe 60 Sekunden in einem Lauf.",
      endurance: "Überlebe insgesamt zehn Minuten.",
    },
    achievementUnlocked: (name) => `${name} freigeschaltet`,
    achievementReward: (coins) => `+${coins} Münzen`,
    settingsTitle: "Einstellungen",
    settingsAudio: "Audio",
    settingsSections: { play: "Spielen", audio: "Ton & Look", account: "Konto", admin: "Admin" },
    settingsLook: "Aussehen",
    settingsLanguage: "Sprache",
    settingsNightmare: "Albtraum-Modus",
    nightmareOn: "Albtraum an",
    nightmareOff: "Albtraum aus",
    nightmareSecret: "Geheimmodus",
    nightmareLocked: "Nicht entdeckt",
    nightmareHint: "Im Versionsstempel unten auf der Seite versteckt sich etwas.",
    nightmareSpeed: "Schlange mit doppelter Geschwindigkeit",
    nightmareTrail: "Eine Sekunde Lichtspur",
    resetProgress: "Fortschritt zurücksetzen",
    resetProgressAria: "Alle Level, Münzen und Käufe zurücksetzen",
    resetConfirm: "Alles zurücksetzen?",
    resetCancel: "Abbrechen",
    progressSaved: "Fortschritt gespeichert",
    statsTitle: "Gesamtstatistik",
    statRuns: "Läufe",
    statApples: "Äpfel",
    statBest: "Bestwert",
    statGolden: "Golden",
    statNightmare: "Albtraum",
    nextLevel: (xp) => `${xp} XP bis zum nächsten Level`,
    maxLevel: "Maximallevel erreicht",
    worldTwoBanner: "Welt 2 freigeschaltet",
    worldTwoBannerBody: "Der ultraviolette Abgrund ist offen. Schneller, härter, gnadenlos.",
    coinEarn: (coins, xp) => `+${coins} Münzen, +${xp} XP`,
    levelUp: (level) => `Level ${level}!`,
    locked: "Gesperrt",
    skinNames: {
      lime: "Limette",
      mint: "Minze",
      cyan: "Cyan",
      violet: "Violett",
      magenta: "Magenta",
      coral: "Koralle",
      gold: "Gold",
      midnight: "Mitternacht",
    },
    skinNotes: {
      cute: "Rund, glänzend und sehr zufrieden mit sich.",
      pixel: "Klobige Retro-Blöcke mit einem Zwinkern.",
      royal: "Kleine Krone, großes Selbstvertrauen.",
      shadow: "Elegant, leise und ein wenig geheimnisvoll.",
    },
    levelNames: {
      "1_9": "Erste Windungen",
      "10_24": "Rhythmus finden",
      "25_49": "Scharfe Kurven",
      "50_74": "Goldene Saison",
      "75_99": "Letzter Aufstieg",
      "100": "Tor zu Welt 2",
      "101_149": "Ultraviolett",
      "150_200": "Tiefe Leere",
    },
    buildStampAria: "Build-Version. Vielleicht passiert etwas beim Antippen.",
    buildStampTitle: "Geheimnis?",
  },
};

const pt: Translations = {
  skipToGame: "Ir para o jogo",
  arcadeControls: "Controles do fliperama",
  howToPlay: "Como jogar",
  language: {
    label: "Idioma",
    menuLabel: "Selecionar idioma",
    buttonAria: (current) => `Idioma: ${current}`,
  },
  theme: {
    switchLight: "Mudar para modo claro",
    switchDark: "Mudar para modo escuro",
    titleDark: "Modo escuro ativo. Mudar para modo claro.",
    titleLight: "Modo claro ativo. Mudar para modo escuro.",
    darkMode: "Modo escuro",
    lightMode: "Modo claro",
    on: "On",
    off: "Off",
  },
  sound: {
    mute: "Silenciar efeitos",
    enable: "Ativar efeitos",
    on: "Som on",
    off: "Som off",
  },
  music: {
    mute: "Silenciar música",
    enable: "Ativar música",
    on: "Música on",
    off: "Música off",
  },
  rulesButton: {
    label: "Regras",
    aria: "Regras do jogo",
    title: "Regras do jogo (G)",
  },
  collection: {
    title: "Coleção arcade",
    cartridgeNo: "Nº 001",
    verifiedTitle: "Integridade verificada",
    soloTitle: "Arcade individual",
    sealedBuild: "Versão selada",
    resetMode: "Modo reset",
    soloArcade: "Arcade solo",
    cabinetReset: "Gabinete reiniciado",
    disabledSession: "Os placares locais estão desativados nesta sessão.",
    savedNormally: "Novas partidas serão salvas normalmente.",
  },
  hud: {
    cabinetAria: "Gabinete arcade Snakebyte",
    screenAria: "Tela do jogo Snakebyte",
    money: "Moedas",
    best: "Recorde",
    survival: "Sobrevivência",
    survivalAria: (seconds) => `Pagamento por sobrevivência: ${seconds} segundos vivo nesta partida`,
    resumeAria: "Retomar jogo",
    pauseAria: "Pausar jogo",
    pauseTitle: "Pausar ou retomar (Space)",
    enterFullscreenAria: "Tela cheia",
    exitFullscreenAria: "Sair da tela cheia",
    enterFullscreenTitle: "Tela cheia",
    exitFullscreenTitle: "Sair da tela cheia",
  },
  start: {
    forestAlt:
      "Uma cobra pixelada verde encontra uma maçã vermelha em uma floresta iluminada pela lua.",
    eyebrow: "Original de arcade",
    secretTitleTooltip: "Este gabinete guarda alguns segredos.",
    tagline: "Coma. Cresça. Supere seu recorde.",
    startGame: "Iniciar jogo",
    orPress: "ou aperte",
    press: "aperte",
    spaceKey: "Space",
    tapToPlay: "Toque para jogar",
  },
  paused: {
    eyebrow: "Partida aguardando",
    title: "Pausado",
    body: "Sua próxima mordida pode esperar.",
    resume: "Continuar",
    restartAria: "Reiniciar partida pausada",
    restart: "Reiniciar",
    backToTitle: "Voltar ao título",
  },
  end: {
    newBest: "Novo recorde pessoal",
    runComplete: "Partida concluída",
    youWin: "Você venceu!",
    gameOver: "Fim de jogo",
    coins: "Moedas",
    applesCount: (count) => `${count} ${count === 1 ? "maçã" : "maçãs"}`,
    survived: (clock) => `Sobreviveu ${clock}`,
    survivalPay: (coins) => `+${coins} moedas de sobrevivência`,
    modeLabel: (modeName) => `Modo ${modeName}`,
    openBoardAria: "Abrir placar local",
    topOfBoard: "Topo do placar",
    rankOnBoard: (rank) => `No placar em #${rank}`,
    playAgain: "Jogar novamente",
    backToTitle: "Voltar ao título",
  },
  status: {
    recoveryGrace: "Escudo ativo",
    ready: "Aguardando comando",
    playing: "Partida em andamento",
    paused: "Jogo pausado",
    over: "Partida concluída",
    won: "Tabuleiro completo",
    graceActive: "Proteção ativa",
    graceTitle: "Batidas extras não custam segmentos enquanto a proteção durar",
  },
  touch: {
    aria: "Instruções de toque",
    swipe: "Deslize para virar",
    directions: "Cima · Baixo · Esq. · Dir.",
  },
  controls: {
    aria: "Atalhos do teclado",
    heading: "Controles",
    or: "ou",
    move: "Mover",
    pauseResumeAria: "Pausar ou retomar",
    pause: "Pausar",
    resume: "Seguir",
    restartAria: "Reiniciar partida",
    restart: "Reiniciar",
    colorAria: "Alternar cor da cobra",
    color: "Cor",
    boardAria: "Abrir placar local",
    localLeaderboard: "Placar local",
  },
  footer: {
    noCoins: "Sem fichas",
    firewall: "Firewall",
    embedded: "Incorporado",
    devMode: "Modo dev",
    firewallOff: "Firewall off",
  },
  srStatus: {
    ready: (modeName) => `Pronto. Dificuldade ${modeName}. Aperte Space para jogar.`,
    active: (status, score, fragments) =>
      `${status}. Pontuação ${score}. ${fragments} fragmentos restantes.`,
  },
  modes: {
    easy: {
      label: "Fácil",
      description: "Estável e generoso",
      track: "Trilha Luar",
    },
    medium: {
      label: "Médio",
      description: "Curvas ágeis e synth-funk",
      track: "Groove Neon",
    },
    hard: {
      label: "Difícil",
      description: "Ritmo alucinante",
      track: "Fúria Cyber",
    },
  },
  colors: {
    lime: "Lima",
    mint: "Menta",
    cyan: "Ciano",
    blue: "Azul",
    violet: "Violeta",
    magenta: "Magenta",
    coral: "Coral",
    gold: "Ouro",
    custom: "Própria",
  },
  side: {
    panelAria: "Configurações e placar local",
    difficultyTitle: "Dificuldade",
    difficultyOptionAria: (modeName) => `Dificuldade ${modeName}`,
    trackTitle: (trackName) => `Trilha: ${trackName}`,
    snakeColorTitle: "Cor da cobra",
    presetsAria: "Paletas da cobra",
    swatchAria: (colorName) => `Cor ${colorName}`,
    customColorAria: "Cor personalizada",
    customColorTitle: "Escolha uma cor personalizada",
    customLabel: "Própria",
    resetAria: "Restaurar cor Lima",
    resetTitle: "Voltar para Lima",
    resetLabel: "Reset",
    leaderboardTitle: "Placar",
    localBadge: "Local",
    savedRunsCaption: (count) =>
      `${count} ${count === 1 ? "partida salva" : "partidas salvas"} neste aparelho`,
    emptyRunsCaption: "Suas melhores partidas neste aparelho",
    topFiveCaption: "Suas cinco maiores pontuações locais",
    colMode: "Modo",
    colScore: "Pontos",
    customRulesAria: "Regras próprias",
    customRulesPrefix: "Regras próprias",
    privateNote: "Privado neste navegador",
    viewAllAria: "Ver todas as pontuações",
    viewAll: "Ver tudo",
    goldenBiteTitle: "Mordida dourada",
    nextOne: "A próxima!",
    inCount: (count) => `Faltam ${count}`,
    progressAria: "Progresso até a próxima maçã dourada",
    statApples: "Maçãs",
    statLength: "Tamanho",
    statPace: "Ritmo",
    statMoney: "Valor",
    statMoneyTitle: "Moedas por maçã comum nesta dificuldade",
    statFragments: "Escudos",
    statFragmentsTitle: "Segmentos extras para recuperar colisões",
    guideSummary: (money, rules, graceSeconds) =>
      `${money} moedas/maçã · dourada a cada ${rules.goldenEvery} · ${rules.goldenMultiplier}× · tam. ${rules.startingLength}–${rules.maxLength} · +${rules.growthPerApple}/maçã · colisão -${rules.wallCost} · proteção ${graceSeconds}s`,
  },
  dialogs: {
    closeAria: "Fechar janela",
    kickerScores: "Snakebyte / Placar local",
    kickerRules: "Snakebyte / Livro de regras",
    kickerHelp: "Snakebyte / Manual do jogo",
    helpTitle: "Como jogar",
    helpIntro: (startingLength, wallCost, minimumLength) =>
      `Você começa com ${startingLength} segmentos rumo à primeira maçã. Coma para crescer. Bater na parede ou no corpo custa ${wallCost === 1 ? "um fragmento" : `${wallCost} fragmentos`} e dá breve proteção; no tamanho mínimo (${minimumLength}), outra batida encerra a partida.`,
    helpSteer: "Virar",
    helpArrows: "Setas",
    helpPauseResume: "Pausar / seguir",
    helpRestart: "Reinício imediato",
    helpLeaderboard: "Placar",
    helpSnakeColor: "Cor da cobra",
    helpGameRules: "Regras",
    helpOnMobile: "No celular",
    helpSwipeAny: "Deslize em qualquer direção",
    helpBiteTitle: "Cada mordida conta.",
    helpBiteBody: (rules) =>
      `Fácil: ${rules.moneyEasy} pts. Médio: ${rules.moneyMedium}. Difícil: ${rules.moneyHard}.`,
    helpGoldenBody: (rules) =>
      `Cada ${rules.goldenEvery}ª maçã é dourada e vale ${rules.goldenMultiplier}x pontos.`,
    helpPrivacyTitle: "Privado por natureza.",
    helpPrivacyBody:
      "Sem conta, sem rede. Seu placar local e sua cor ficam apenas neste navegador.",
    helpGotIt: "Entendi",
    switchTitle: "Trocar de modo?",
    switchIntro: (modeName) => ({
      before: "Iniciar uma nova partida no ",
      mode: modeName,
      after: ". Sua partida atual será encerrada.",
    }),
    switchStart: (modeName) => `Iniciar ${modeName}`,
    switchKeep: "Manter partida",
  },
  chat: {
    button: "Chat",
    openAria: "Abrir chat ao vivo",
    collapseAria: "Recolher o chat ao vivo",
    expandAria: "Expandir o chat ao vivo",
    panelAria: "Chat ao vivo com outros jogadores",
    title: "Chat ao vivo",
    subtitle: "Este lobby",
    statusLocal: "En este dispositivo",
    statusError: "Chat no disponible",
    localTitle: "En este dispositivo",
    localBody: "El chat se guarda en este navegador y aparece en todas las pestañas de Snakebyte de este dispositivo. No se envía nada a un servidor.",
    nicknameLabel: "Apelido",
    nicknamePlaceholder: "Seu nome",
    nicknameSave: "Salvar",
    nicknameChange: "Alterar",
    nicknameInvalid: "Escolha um apelido primeiro",
    messageAria: "Mensagem do chat",
    messagePlaceholder: "Diga algo…",
    send: "Enviar",
    shareScore: "Compartilhar pontuação",
    shareScoreHint: "Termine uma partida para compartilhar a pontuação",
    sharedNotice: "Pontuação compartilhada no chat",
    emptyTitle: "Nenhuma mensagem ainda",
    emptyBody: "Diga olá ou publique sua melhor partida.",
    scoreCardLabel: (modeName) => `compartilhou uma partida no ${modeName}`,
    scoreCardCoins: "moedas",
    scoreCardApples: (count) => `${count} maçãs`,
    scoreCardCustom: "Regras próprias",
    privacyNote: "Visível para todo o lobby. Não compartilhe dados pessoais.",
    rateLimited: "Aguarde um instante para enviar.",
    sendFailed: "Mensagem não enviada. Verifique sua conexão.",
    newMessages: (count) => `${count} novas`,
    you: "Você",
    lobbyDevice: "Este dispositivo",
    lobbyWorld: "Mundial",
    lobbyAria: "Escolher sala",
    statusWorldLive: "Ao vivo",
    statusConnecting: "Conectando…",
    statusOffline: "Reconectando",
    statusWorldSignedOut: "Entrar",
    signInToChat: "Entre para conversar com o mundo todo",
    signInToChatBody:
      "A sala mundial conecta jogadores de qualquer lugar. Entre com uma conta de e-mail para participar; seu apelido vem da conta.",
    signInToChatCta: "Abrir ajustes da conta",
    worldNick: "Você",
    worldEmptyTitle: "A sala mundial está quieta",
    worldEmptyBody: "Diga olá — qualquer pessoa que jogue Snakebyte pode ler.",
  },
  leaderboard: {
    title: "Placar",
    subtitle: "Suas melhores partidas, salvas somente neste navegador.",
    localBadge: "Local",
    summaryAria: "Resumo do placar",
    personalBest: "Recorde pessoal",
    classicBest: "Melhor clássico",
    savedRuns: "Partidas",
    modesPlayed: "Modos jogados",
    filterDifficultyAria: "Filtrar por dificuldade",
    filterRuleSetAria: "Filtrar por conjunto de regras",
    all: "Todos",
    allRules: "Todas regras",
    classic: "Clássico",
    custom: "Próprio",
    clear: "Limpar",
    confirmAria: "Confirmar limpeza",
    confirmPrompt: (count) =>
      `Apagar todas as ${count} partidas salvas? Isso afeta apenas este navegador.`,
    confirmYes: "Apagar placar",
    confirmNo: "Cancelar",
    tableAria: "Recordes locais",
    tableCaption: "Suas melhores partidas ordenadas por pontuação",
    colRank: "Pos.",
    colMode: "Modo",
    colApples: "Maçãs",
    colWhen: "Quando",
    colScore: "Pontos",
    justNow: "Agora",
    minutesAgo: (m) => `há ${m}m`,
    hoursAgo: (h) => `há ${h}h`,
    daysAgo: (d) => `há ${d}d`,
    emptyFirst: "Sua primeira partida dita o ritmo.",
    emptyFiltered: (ruleLabel, modeLabel) =>
      `Nenhuma partida ${ruleLabel} ${modeLabel} ainda.`.replace(/\s+/g, " "),
    emptyFirstHint: "Toda partida concluída é salva aqui automaticamente.",
    emptyFilteredHint: "Tente outro filtro ou conclua uma nova partida.",
    footnote:
      "Salvo apenas neste navegador, sem rede. Passe o mouse sobre «Próprio» para ver as regras.",
  },
  rulesDialog: {
    title: "Regras do jogo",
    subtitle: "Controle total. Alterações iniciam uma nova partida.",
    customLabel: "Próprio",
    presetsAria: "Predefinições de regras",
    presets: {
      classic: "Clássico",
      goldRush: "Corrida do ouro",
      highStakes: "Tudo ou nada",
    },
    groups: {
      speed: "Velocidade",
      money: "Moedas",
      length: "Tamanho",
      grace: "Proteção e colisões",
    },
    fields: {
      speedEasyMs: {
        label: "Passo Fácil",
        hint: "Milissegundos por passo no Fácil. Menor é mais rápido.",
      },
      speedMediumMs: {
        label: "Passo Médio",
        hint: "Milissegundos por passo no Médio.",
      },
      speedHardMs: {
        label: "Passo Difícil",
        hint: "Milissegundos por passo no Difícil.",
      },
      speedRampPercent: {
        label: "Aceleração",
        hint: "Percentual ganho a cada 4 maçãs; 0 mantém ritmo fixo.",
      },
      moneyEasy: {
        label: "Moedas Fácil",
        hint: "Moedas por maçã normal no Fácil.",
      },
      moneyMedium: {
        label: "Moedas Médio",
        hint: "Moedas por maçã normal no Médio.",
      },
      moneyHard: {
        label: "Moedas Difícil",
        hint: "Moedas por maçã normal no Difícil.",
      },
      goldenEvery: {
        label: "Taxa dourada",
        hint: "Cada N-ésima maçã ativa o bônus dourado.",
      },
      goldenMultiplier: {
        label: "Bônus dourado",
        hint: "Multiplicador de moedas da maçã dourada.",
      },
      startingLength: {
        label: "Tamanho inicial",
        hint: "Segmentos no início da partida.",
      },
      maxLength: {
        label: "Tamanho máximo",
        hint: "Para de crescer neste limite, mas continua pontuando.",
      },
      minimumLength: {
        label: "Tamanho mínimo",
        hint: "Uma colisão abaixo deste limite encerra a partida.",
      },
      growthPerApple: {
        label: "Crescimento por maçã",
        hint: "Segmentos adicionados após cada maçã.",
      },
      wallCost: {
        label: "Custo de colisão",
        hint: "Fragmentos perdidos ao recuperar uma batida.",
      },
      wallGraceMs: {
        label: "Tempo de proteção",
        hint: "Milissegundos de imunidade após uma batida.",
      },
    },
    exactAria: (label) => `Valor exato de ${label}`,
    exactTitle: (label) => `Digite um valor exato para ${label.toLowerCase()}`,
    note: "As pontuações registram as regras exatas usadas para permanecerem válidas no placar local.",
    resetClassic: "Restaurar Clássico",
    done: "Concluir",
  },
  eggs: {
    secretFound: "Segredo encontrado",
    items: {
      rainbow: {
        title: "Corrida arco-íris",
        message: "Bobinas cromáticas ativadas! Percorrendo toda a paleta.",
      },
      pixelParty: {
        title: "Festa pixel",
        message: "Você achou o botão secreto de confete do gabinete!",
      },
      chromaMaster: {
        title: "Mestre cromático",
        message: "Todas as cores na ordem perfeita. O gabinete saúda você.",
      },
      goldRush: {
        title: "Corrida dourada",
        message: "Três maçãs douradas em uma partida. Lendário!",
      },
      byteCabinet: {
        title: "Byte desbloqueado",
        message: "Um segredo clássico dos antigos fliperamas.",
      },
    },
  },
  menu: {
    aria: "Menu do jogo",
    tabs: {
      levels: "Níveis",
      shop: "Loja",
      closet: "Guarda-roupa",
      settings: "Ajustes",
    },
    levelLabel: (level) => `Nível ${level}`,
    worldLabel: (world) => `Mundo ${world}`,
    xpLabel: (into, need) => `${into} / ${need} XP`,
    coinsLabel: (coins) => `${coins} moedas`,
    nextUnlock: (level) => `Mundo 2 no nível ${level}`,
    worldClear: "Mundo 1 concluído",
    worldTwoLocked: (level) => `Nível ${level} para o mundo 2`,
    worldTwoUnlocked: "Mundo 2 desbloqueado",
    worldOneName: "Prado neon",
    worldTwoName: "Abismo ultravioleta",
    levelTrackAria: "Progresso de nível",
    milestoneEvery: (step) => `Um marco novo a cada ${step} níveis`,
    levelBadge: (level) => `Nv ${level}`,
    xpShort: (xp) => `${xp} XP`,
    coinShort: (coins) => `${coins}`,
    shopTitle: "Loja",
    shopSubtitle: "Gaste as moedas que ganha jogando.",
    shopSkins: "Aparências",
    shopBackgrounds: "Fundos",
    shopPowerUps: "Melhorias",
    shopAuras: "Auras",
    buy: "Comprar",
    buyAria: (name, price) => `Comprar ${name} por ${price} moedas`,
    owned: "Adquirido",
    equipped: "Equipado",
    equip: "Equipar",
    equipAria: (name) => `Equipar ${name}`,
    needCoins: "Moedas insuficientes",
    purchased: (name) => `${name} comprado`,
    notEnoughCoins: "Ainda não há moedas suficientes. Continue jogando!",
    colorLocked: "Essa cor vem com uma pele. Compre na loja primeiro.",
    headerSignIn: "Entrar",
    headerAccountHint: "Entre para sincronizar o progresso entre dispositivos",
    uploadBackgroundTitle: "Sua própria imagem",
    uploadBackgroundBody: "Envie uma foto para jogar sobre ela. Ela fica só neste dispositivo.",
    uploadBackgroundCta: "Enviar imagem",
    customBackgroundLabel: "Minha imagem",
    removeBackground: "Remover",
    uploadBackgroundTooBig: "Essa imagem é grande demais; tente uma menor.",
    uploadBackgroundBadType: "Esse formato não é compatível; use JPEG, PNG ou WebP.",
    uploadBackgroundFailed: "Não foi possível ler essa imagem.",
    uploadBackgroundSaved: "Imagem definida como fundo.",
    alreadyOwned: "Já é seu.",
    purchaseFailed: "A compra não concluiu.",
    customColorLabel: "Cor livre",
    powerUpSlots: (used, total) => `${used} de ${total} espaços usados`,
    closetTitle: "Guarda-roupa",
    closetSubtitle: "Escolha o visual que entra no fliperama.",
    closetSkinLegend: "Aparência da cobra",
    closetBackgroundLegend: "Fundo",
    closetPowerLegend: "Melhorias",
    backgroundForest: "Floresta",
    backgroundMidnight: "Meia-noite",
    backgroundSunset: "Pôr do sol",
    backgroundCandy: "Doce",
    backgroundBorealis: "Aurora",
    backgroundLava: "Lava",
    backgroundCircuit: "Circuito",
    powerExtraGrace: "Graça extra",
    powerExtraGraceNote: "Adiciona 0,6 s de margem recuperável.",
    powerHeadStart: "Largada",
    powerHeadStartNote: "Começa cada partida com dois segmentos a mais.",
    powerGoldenTouch: "Toque dourado",
    powerGoldenTouchNote: "As maçãs douradas chegam mais cedo.",
    lockedSkin: "Compre esta aparência na loja",
    lockedBackground: "Compre este fundo na loja",
    closetAuraLegend: "Aura",
    auraNone: "Sem aura",
    auraAurora: "Aurora",
    auraEmber: "Brasa",
    auraDream: "Sonho",
    auraVoid: "Vazio",
    lockedAura: "Compre esta aura na loja",
    achievementsTitle: "Conquistas",
    achievementsProgress: (unlocked, total) => `${unlocked} de ${total} desbloqueadas`,
    achievementNames: {
      firstBite: "Primeira mordida",
      appleTen: "Colhedor",
      appleHundred: "Centena crocante",
      runFive: "Frequentador",
      scoreThousand: "Quatro dígitos",
      levelTen: "No caminho",
      levelFifty: "Metade do caminho",
      worldTwo: "Através do portão",
      goldenTen: "Garimpeiro",
      nightmareFirst: "Bons sonhos",
      nightmareAce: "Terror noturno",
      victory: "Campeão",
      shopper: "Primeira compra",
      collector: "Coleção completa",
      glowUp: "Brilho",
      survivor: "Ainda vivo",
      endurance: "Maratona",
    },
    achievementNotes: {
      firstBite: "Coma a primeira maçã.",
      appleTen: "Coma 10 maçãs no total.",
      appleHundred: "Coma 100 maçãs no total.",
      runFive: "Termine cinco partidas.",
      scoreThousand: "Marque 1.000 em uma partida.",
      levelTen: "Chegue ao nível 10.",
      levelFifty: "Chegue ao nível 50.",
      worldTwo: "Chegue ao nível 100 e abra o mundo 2.",
      goldenTen: "Pegue 10 maçãs douradas.",
      nightmareFirst: "Sobreviva a uma partida pesadelo.",
      nightmareAce: "Marque 500 no modo pesadelo.",
      victory: "Vença uma partida.",
      shopper: "Compre três coisas na loja.",
      collector: "Tenha todas as aparências e fundos.",
      glowUp: "Tenha três auras.",
      survivor: "Sobreviva 60 segundos em uma partida.",
      endurance: "Sobreviva dez minutos no total.",
    },
    achievementUnlocked: (name) => `${name} desbloqueada`,
    achievementReward: (coins) => `+${coins} moedas`,
    settingsTitle: "Ajustes",
    settingsAudio: "Áudio",
    settingsSections: { play: "Jogar", audio: "Áudio e visual", account: "Conta", admin: "Admin" },
    settingsLook: "Visual",
    settingsLanguage: "Idioma",
    settingsNightmare: "Modo pesadelo",
    nightmareOn: "Pesadelo ligado",
    nightmareOff: "Pesadelo desligado",
    nightmareSecret: "Modo secreto",
    nightmareLocked: "Não descoberto",
    nightmareHint: "Há algo escondido na marca de versão no rodapé.",
    nightmareSpeed: "Cobra em dobro de velocidade",
    nightmareTrail: "Rastro de um segundo",
    resetProgress: "Reiniciar progresso",
    resetProgressAria: "Reiniciar níveis, moedas e compras",
    resetConfirm: "Reiniciar tudo?",
    resetCancel: "Cancelar",
    progressSaved: "Progresso salvo",
    statsTitle: "Estatísticas",
    statRuns: "Partidas",
    statApples: "Maçãs",
    statBest: "Recorde",
    statGolden: "Douradas",
    statNightmare: "Pesadelo",
    nextLevel: (xp) => `${xp} XP para o próximo nível`,
    maxLevel: "Nível máximo",
    worldTwoBanner: "Mundo 2 desbloqueado",
    worldTwoBannerBody: "O abismo ultravioleta está aberto. Mais velocidade, cores mais duras, sem piedade.",
    coinEarn: (coins, xp) => `+${coins} moedas, +${xp} XP`,
    levelUp: (level) => `Nível ${level}!`,
    locked: "Bloqueado",
    skinNames: {
      lime: "Lima",
      mint: "Menta",
      cyan: "Ciano",
      violet: "Violeta",
      magenta: "Magenta",
      coral: "Coral",
      gold: "Ouro",
      midnight: "Meia-noite",
    },
    skinNotes: {
      cute: "Redonda, brilhante e muito satisfeita consigo.",
      pixel: "Blocos retrô robustos com uma piscadela.",
      royal: "Uma coroa pequena e muita confiança.",
      shadow: "Elegante, silenciosa e um pouco misteriosa.",
    },
    levelNames: {
      "1_9": "Primeiros movimentos",
      "10_24": "Achar o ritmo",
      "25_49": "Curvas fechadas",
      "50_74": "Temporada dourada",
      "75_99": "Subida final",
      "100": "Portão do mundo 2",
      "101_149": "Ultravioleta",
      "150_200": "Vazio profundo",
    },
    buildStampAria: "Versão de compilação. Talvez aconteça algo se tocar nela.",
    buildStampTitle: "Segredo?",
  },
};

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en,
  "zh-TW": zhTW,
  ja,
  ko,
  es,
  fr,
  de,
  pt,
};

export type I18nValue = {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: Translations;
};

const defaultContext: I18nValue = {
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  t: TRANSLATIONS.en,
};

const I18nContext = createContext<I18nValue>(defaultContext);

export function I18nProvider({
  language,
  onLanguageChange,
  children,
}: {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  children: ReactNode;
}) {
  const normalized = normalizeLanguage(language);
  return createElement(
    I18nContext.Provider,
    {
      value: {
        language: normalized,
        setLanguage: onLanguageChange,
        t: TRANSLATIONS[normalized],
      },
    },
    children,
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
