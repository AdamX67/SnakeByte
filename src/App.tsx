import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Icon } from "./components/Icon";
import { GameCanvas } from "./components/GameCanvas";
import {
  SidePanel,
  type MenuHandlers,
  type SettingsSection,
} from "./components/SidePanel";
import { LanguageSelector } from "./components/LanguageSelector";
import {
  COLS,
  ROWS,
  SnakeEngine,
  type Direction,
  type Mode,
} from "./game/engine";
import { ArcadeAudio } from "./game/audio";
import {
  DEFAULT_LANGUAGE,
  I18nProvider,
  normalizeLanguage,
  TRANSLATIONS,
  type ColorNameKey,
  type LanguageCode,
} from "./game/i18n";
import type { CustomBackground } from "./game/customBackground";
import {
  evaluateChallenge,
  levelChallenge,
  settleLevel,
  type LevelChallenge,
} from "./game/challenges";
import {
  appleRadiusFor,
  charmEffect,
  extraClockMs,
  revivesFor,
  speedRampFor,
} from "./game/accessories";
import {
  ChallengeHud,
  ChallengeResultCard,
} from "./components/ChallengeHud";
import { LeaderboardPanel } from "./components/LeaderboardPanel";
import {
  enemiesEnabled,
  hunterCount,
  startingLives,
} from "./game/enemies";
import { buildEntry, publishEntry } from "./game/leaderboard";
import {
  CUSTOM_BACKGROUND_ID,
  prepareCustomBackground,
} from "./game/customBackground";
import {
  clearScores,
  cleanupLegacyRemoteData,
  readChatNickname,
  readChatOpen,
  saveChatNickname,
  saveChatOpen,
  formatClock,
  formatScore,
  newScoreEntry,
  readGameRules,
  readLanguage,
  readMode,
  readScores,
  readSetting,
  readPanelTab,
  readCustomBackground,
  readBackgroundChoice,
  saveCustomBackground,
  saveBackgroundChoice,
  type BackgroundChoice,
  readProgress,
  readSnakeColor,
  readTheme,
  savePanelTab,
  saveProgress,
  saveGameRules,
  saveLanguage,
  saveScores,
  saveSetting,
  saveSnakeColor,
  saveTheme,
  selectLeaderboardRuns,
  type HighScore,
  type PanelTab,
} from "./game/storage";
import { prefersReducedMotion } from "./game/motion";
import {
  currentAccount,
  reconcile,
  signInOrSignUp,
  signOut,
  type Account,
} from "./game/account";
import type { RemotePayload } from "./game/syncPayload";
import type { AccountStatus } from "./components/AccountPanel";
import { LocalLeaderboardDialog } from "./components/LocalLeaderboardDialog";
import { GameRulesDialog } from "./components/GameRulesDialog";
import { ThemeToggle } from "./components/ThemeToggle";
import { ChatPanel, type ShareTarget } from "./components/ChatPanel";
import { EasterEggToast } from "./components/EasterEggToast";
import {
  DEFAULT_SNAKE_COLOR,
  normalizeSnakeColor,
  SNAKE_COLOR_PRESETS,
} from "./game/snakeColor";
import {
  advanceGoldenStreak,
  advanceSequence,
  EGG_DETAILS,
  KONAMI_SEQUENCE,
  normalizeEggKey,
  SECRET_WORD,
  TITLE_TAP_TARGET,
  TITLE_TAP_WINDOW_MS,
  type ActiveEasterEgg,
  type EggKind,
} from "./game/easterEggs";
import { getFirewallStatus } from "./game/firewall";
import { isCustomRules, normalizeGameRules, rulesEqual, type GameRules } from "./game/rules";
import {
  getIntegrityResult,
  recheckCodeIntegrity,
  type IntegrityResult,
} from "./game/integrity";
import {
  isArrowDirectionEvent,
  resolveDirectionKey,
  resolveHotkey,
} from "./game/controls";
import { normalizeNickname, selectChatWindow, type ChatMessage, type ScoreCard } from "./game/chat";
import { watchChatRoom, type ChatStatus } from "./game/localChat";
import { getAccountClient } from "./game/account";
import {
  DEFAULT_GOD_MODE,
  deleteRoomMessage,
  describeRuleChange,
  loadAdminState,
  loadGlobalRules,
  saveGlobalRules,
  type GodMode,
} from "./game/admin";
import { AdminPanel } from "./components/AdminPanel";
import {
  sendRoomMessage,
  watchRoom,
  type RoomStatus,
} from "./game/roomChat";
import type { ChatRoom } from "./components/ChatPanel";
import {
  NIGHTMARE_UNLOCK_TAPS,
  applyLoadout,
  applyLevelResult,
  applyRun,
  equipAccessory,
  equipCharm,
  grantSeasonalBackgrounds,
  defaultProgress,
  equipAura,
  equipBackground,
  equipSkin,
  ownsSkinColor,
  levelState,
  normalizeAvatarDataUrl,
  normalizePlayerName,
  purchase,
  resolveSkin,
  registerNightmareTap,
  setNightmareEnabled,
  settleAchievements,
  survivalCoins,
  togglePowerUp,
  NIGHTMARE_SPEED_FACTOR,
  type AuraId,
  type PurchaseKind,
  WORLD_TWO_LEVEL,
  type BackgroundId,
  type PowerUpId,
} from "./game/progress";

type Dialog =
  | { type: "help" }
  | { type: "mode"; mode: Mode }
  | { type: "scores" }
  | { type: "world" }
  | { type: "rules" }
  | null;

function Hotkey({ children }: { children: React.ReactNode }) {
  return <kbd>{children}</kbd>;
}

/** A short name for the header: the local part of the address, capped. */
function accountHandle(email: string): string {
  const local = email.split("@")[0] ?? email;
  return local.length > 12 ? `${local.slice(0, 11)}…` : local;
}

/** How often a signed-in player re-reads the shared rules. */
const RULES_POLL_MS = 20_000;

export default function App() {
  const [rules, setRules] = useState<GameRules>(readGameRules);
  const [game] = useState(() => new SnakeEngine(readMode(), rules));
  const rulesRef = useRef(rules);
  const [audio] = useState(() => new ArcadeAudio());
  const [view, setView] = useState(() => game.snapshot());
  const [theme, setTheme] = useState<"dark" | "light">(readTheme);
  const [language, setLanguage] = useState<LanguageCode>(readLanguage);
  const [sound, setSound] = useState(() => readSetting("sound", true) === true);
  const [musicOn, setMusicOn] = useState(
    () => readSetting("music", true) === true,
  );
  const [snakeColor, setSnakeColor] = useState(readSnakeColor);
  const [scores, setScores] = useState<HighScore[]>(readScores);
  const scoresRef = useRef(scores);
  const sessionBestRef = useRef(scores[0]?.score ?? 0);
  const [latestId, setLatestId] = useState<string | null>(null);
  const [savedRank, setSavedRank] = useState<number | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  // Read by the shared-rules poll, which must not adopt a new rule set while a
  // dialog (notably the rules editor) is open.
  const dialogOpenRef = useRef<Dialog>(null);
  // The exact shared rule set this session has already adopted. Used to tell a
  // genuine admin change apart from a repeat of what we already know, so a
  // player's own local edits are not undone by every poll.
  const adoptedSharedRef = useRef<GameRules | null>(null);
  // A newer shared rule set exists but could not be applied yet (mid-run or the
  // editor is open). Surfaced so the change is never silently invisible.
  const [pendingRules, setPendingRules] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [integrity, setIntegrity] =
    useState<IntegrityResult>(getIntegrityResult);
  const [egg, setEgg] = useState<ActiveEasterEgg | null>(null);
  const [chatOpen, setChatOpen] = useState(readChatOpen);
  const [chatNick, setChatNick] = useState(readChatNickname);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatStatus, setChatStatus] = useState<ChatStatus>({ state: "local" });
  const [chatRoom, setChatRoom] = useState<ChatRoom>("device");
  const [worldMessages, setWorldMessages] = useState<ChatMessage[]>([]);
  const [worldStatus, setWorldStatus] = useState<RoomStatus>({ state: "signed-out" });
  // Admin status comes from the database, never from this bundle.
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminMessage, setAdminMessage] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [god, setGod] = useState<GodMode>(DEFAULT_GOD_MODE);
  const [globalRules, setGlobalRules] = useState<GameRules | null>(null);
  const [chatShare, setChatShare] = useState<ShareTarget>(null);
  const [progress, setProgress] = useState(() =>
    // A seasonal board arrives on load, so the player never has to hunt for it.
    grantSeasonalBackgrounds(readProgress(), new Date().getMonth()),
  );
  const [account, setAccount] = useState<Account | null>(null);
  /** Mirrors `account` so effects can read it without re-subscribing. */
  const accountRef = useRef<Account | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>("signed-out");
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const progressRef = useRef(progress);
  const [tab, setTab] = useState<PanelTab>(readPanelTab);
  /*
   * The board's background is deliberately separate from `progress`. Presets are
   * earned and sync with the account; an uploaded picture is device-local and up
   * to 80 000 characters, so folding it into the save record would bloat every
   * sync push and let another device overwrite it.
   */
  const [customBackground, setCustomBackground] =
    useState<CustomBackground | null>(readCustomBackground);
  const [backgroundChoice, setBackgroundChoice] =
    useState<BackgroundChoice>(readBackgroundChoice);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  /**
   * The level being played, or null for free play. A level is an ordinary run
   * with a clock and a target bolted on, so there is one engine, not two.
   */
  const [activeLevel, setActiveLevel] = useState<LevelChallenge | null>(null);
  /** Bumped when a score is published, so an open board reloads. */
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [levelResult, setLevelResult] = useState<{
    won: boolean;
    coins: number;
    level: LevelChallenge;
  } | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("play");
  const [menuNotice, setMenuNotice] = useState<string | null>(null);
  // A refusal must not look like a success: the same banner carries both.
  const [menuNoticeTone, setMenuNoticeTone] = useState<"ok" | "warn">("ok");
  const [worldTwoCelebration, setWorldTwoCelebration] = useState(false);
  const nightmareActiveRef = useRef(false);
  const finishRunProgressRef = useRef(() => {});
  const konamiBuffer = useRef<string[]>([]);
  const wordBuffer = useRef<string[]>([]);
  const chromaIndex = useRef(0);
  const goldenStreak = useRef(0);
  const goldRushAwarded = useRef(false);
  const titleTaps = useRef(0);
  const lastTitleTap = useRef(0);
  const buildTaps = useRef(0);
  const lastBuildTap = useRef(0);
  const runGolden = useRef(0);
  const [hitStamp, setHitStamp] = useState(0);
  const [hitJolt, setHitJolt] = useState(false);
  const hitTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(hitTimer.current);
    },
    [],
  );
  const screen = useRef<HTMLDivElement>(null);
  const cabinet = useRef<HTMLElement>(null);
  const dialogEl = useRef<HTMLDialogElement>(null);
  const resumeAfterDialog = useRef(false);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const touchGesture = useRef<{ x: number; y: number; id: number } | null>(
    null,
  );

  const t = TRANSLATIONS[language];

  // Survival pay accrues while the snake is alive: the clock keeps ticking in
  // every live phase, and the earned coins are folded into the run reward.
  const runSurvivedMs =
    view.phase === "ready" ? 0 : Math.max(0, view.survivedMs ?? 0);
  const survivedSeconds = Math.floor(runSurvivedMs / 1000);
  const survivalPay = survivalCoins(runSurvivedMs, view.mode);

  const triggerEgg = useCallback(
    (kind: EggKind) => {
      const details = EGG_DETAILS[kind];
      audio.unlock();
      audio.play("gold");
      setEgg({
        kind,
        id: Date.now() + Math.random(),
        expiresAt: Date.now() + details.duration,
      });
      if (game.phase === "playing" && !prefersReducedMotion()) {
        game.shake = Math.max(game.shake, 3.5);
        game.burst(
          game.snake[0] ?? {
            x: Math.floor(COLS / 2),
            y: Math.floor(ROWS / 2),
          },
          [...details.colors],
          36,
          6.5,
        );
      }
    },
    [audio, game],
  );

  useEffect(() => {
    if (!egg) return;
    const timeout = window.setTimeout(
      () => setEgg(null),
      Math.max(0, egg.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [egg]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.lang = language;
    saveLanguage(language);
  }, [language]);

  useEffect(() => {
    audio.setSfxEnabled(sound);
    saveSetting("sound", sound);
  }, [audio, sound]);

  useEffect(() => {
    audio.setMusicEnabled(musicOn);
    saveSetting("music", musicOn);
  }, [audio, musicOn]);

  useEffect(() => {
    audio.setMode(view.mode);
    audio.setPhase(view.phase);
  }, [audio, view.mode, view.phase]);

  // `rules` is always the saved base rule set; the engine gets the boosted
  // variant so power-ups never leak into what the rules dialog edits.
  useEffect(() => {
    rulesRef.current = rules;
    game.setRules(applyLoadout(rules, progress.equippedPowerUps));
    saveGameRules(rules);
  }, [game, rules, progress.equippedPowerUps]);

  // Browsers require a gesture before Web Audio can start. This is idempotent.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [audio]);

  useEffect(() => {
    saveSnakeColor(snakeColor);
  }, [snakeColor]);

  useEffect(() => {
    cleanupLegacyRemoteData();
  }, []);

  useEffect(() => {
    saveChatNickname(chatNick);
  }, [chatNick]);

  // The live chat stream is opened once and torn down on unmount. Messages are
  // re-validated on every snapshot, so a hostile peer cannot inject markup.
  useEffect(() => {
    const stop = watchChatRoom({
      onStatus: (next) => setChatStatus(next),
      onMessages: (next) => setChatMessages(selectChatWindow(next)),
    });
    return () => {
      stop();
      setChatStatus({ state: "local" });
    };
  }, []);

  /* ------------------------------------------------------------ admin */

  /**
   * Resolves admin status and the shared rules whenever the account changes.
   * Both are asked of the database; the answer is not stored in the bundle.
   */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!account) {
        setIsAdmin(false);
        setShowAdmin(false);
        setGlobalRules(null);
        adoptedSharedRef.current = null;
        setPendingRules(false);
        return;
      }
      const client = await getAccountClient();
      const admin = await loadAdminState(client);
      if (cancelled) return;
      setIsAdmin(admin.state === "admin");
      const shared = await loadGlobalRules(client);
      if (cancelled || !shared) return;
      setGlobalRules(shared);
      // Every player plays the shared rule set. A local copy is kept as a
      // fallback so the game still works if the row is ever missing.
      adoptedSharedRef.current = shared;
      setRules(shared);
      saveGameRules(shared);
    })();
    return () => {
      cancelled = true;
    };
  }, [account]);

  /**
   * Picks up rule changes an admin makes while this player is already signed in.
   * Without this, "for everyone" would only mean "on the next reload". Polling
   * is paused while the tab is hidden so a background tab costs nothing.
   */
  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    let client: Awaited<ReturnType<typeof getAccountClient>> = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      if (cancelled) return;
      if (document.visibilityState === "visible") {
        client ??= await getAccountClient();
        const shared = await loadGlobalRules(client);
        if (cancelled) return;
        if (shared) {
          setGlobalRules(shared);
          // Only act on a *change* made by an admin. A poll that returns the
          // same version we already adopted must not touch anything, or it
          // would undo a player's own local edits every twenty seconds.
          const adopted = adoptedSharedRef.current;
          const changed = !adopted || !rulesEqual(adopted, shared);
          // A change is safe to adopt only at a natural boundary: never mid-run
          // (applying rules resets the board) and never while the rules editor
          // is open (the next keystroke would land on values nobody chose).
          // Skipping here is fine: the next poll retries until it is safe.
          const settled =
            game.phase !== "playing" &&
            game.phase !== "paused" &&
            dialogOpenRef.current === null;
          if (changed && settled) {
            adoptedSharedRef.current = shared;
            setRules(shared);
            setPendingRules(false);
          } else {
            setPendingRules(changed);
          }
        }
      }
      timer = setTimeout(() => void tick(), RULES_POLL_MS);
    };

    timer = setTimeout(() => void tick(), RULES_POLL_MS);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [account]);

  // God mode is a local engine flag; it never leaves this device.
  useEffect(() => {
    game.invincible = god.invincible;
    game.forceGolden = god.golden;
  }, [god.invincible, god.golden, game]);

  /** Removes a message from the shared lobby. The server refuses non-admins. */
  const removeWorldMessage = useCallback(
    (id: string) => {
      void (async () => {
        const client = await getAccountClient();
        const removed = await deleteRoomMessage(client, id);
        if (removed)
          setWorldMessages((current) => current.filter((m) => m.id !== id));
        else setAdminMessage("The server refused to delete that message.");
      })();
    },
    [],
  );

  const saveRulesForEveryone = useCallback(
    (next: GameRules) => {
      setAdminBusy(true);
      setAdminMessage(null);
      void (async () => {
        const client = await getAccountClient();
        const before = globalRules ?? rules;
        const result = await saveGlobalRules(
          client,
          next,
          describeRuleChange(before, next),
        );
        setAdminBusy(false);
        if (!result.ok) {
          // This is the expected answer for a non-admin, and the honest one:
          // the server, not the UI, decides.
          setAdminMessage(result.error);
          return;
        }
        setGlobalRules(next);
        adoptedSharedRef.current = next;
        setRules(next);
        saveGameRules(next);
        setAdminMessage("Saved for everyone.");
      })();
    },
    [globalRules, rules, setRules],
  );

  /**
   * The shared lobby. It only connects while the dock is open *and* an account
   * exists, so a guest (or a collapsed dock) costs nothing: no timer, no
   * requests, no socket.
   */
  useEffect(() => {
    if (chatRoom !== "world" || chatOpen === false) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const client = account ? await getAccountClient() : null;
      if (cancelled) return;
      stop = watchRoom(client, {
        onStatus: setWorldStatus,
        onMessages: setWorldMessages,
      });
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [chatRoom, chatOpen, account]);

  const sendWorldMessage = useCallback(
    (input: { kind: "text" | "score"; text?: string; card?: ScoreCard }) => {
      void (async () => {
        const client = await getAccountClient();
        const result = await sendRoomMessage(client, {
          kind: input.kind,
          nick: chatNick.trim() || account?.email?.split("@")[0] || t.chat.worldNick,
          text: input.text,
          card: input.card,
        });
        if (!result.ok) {
          setWorldStatus({
            state: result.reason === "signed-out" ? "signed-out" : "offline",
            message: "Reconnecting to the shared lobby…",
          } as RoomStatus);
        }
      })();
    },
    [chatNick, account, t.chat.worldNick],
  );

  // Offer a share card as soon as a run is finished (and keep it current).
  useEffect(() => {
    if (view.phase !== "over" && view.phase !== "won") return;
    if (view.score <= 0) {
      setChatShare(null);
      return;
    }
    const preset = SNAKE_COLOR_PRESETS.find((item) => item.hex === snakeColor);
    const card: ScoreCard = {
      score: view.score,
      mode: view.mode,
      apples: view.apples,
      snakeColor,
      colorId: preset?.id ?? "custom",
      colorName: preset ? t.colors[preset.id as ColorNameKey] : t.colors.custom,
      customRules: isCustomRules(rules),
    };
    setChatShare(card);
  }, [view.phase, view.score, view.mode, view.apples, snakeColor, rules]);

  useEffect(() => {
    if (integrity.status !== "verified") return;
    let active = true;
    const verify = async () => {
      const next = await recheckCodeIntegrity();
      if (!active || next.status === "verified") return;
      setIntegrity(next);
      setScores([]);
      scoresRef.current = [];
      sessionBestRef.current = 0;
      setLatestId(null);
      setSavedRank(null);
      setNewBest(false);
      setSnakeColor(DEFAULT_SNAKE_COLOR);
      setLanguage(DEFAULT_LANGUAGE);
      game.ready();
    };
    const interval = window.setInterval(() => void verify(), 30_000);
    const onVisibility = () => {
      if (!document.hidden) void verify();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [game, integrity.status]);

  useEffect(() => {
    scoresRef.current = scores;
    sessionBestRef.current = Math.max(
      sessionBestRef.current,
      scores[0]?.score ?? 0,
    );
  }, [scores]);

  useEffect(() => {
    return () => {
      audio.dispose();
    };
  }, [audio]);

  useEffect(() => {
    game.onEvent = (event) => {
      setView(game.snapshot());
      if (
        event === "start" ||
        event === "ready" ||
        event === "over" ||
        event === "won"
      ) {
        swipe.current = null;
        touchGesture.current = null;
      }
      if (event !== "ready" && event !== "mode") audio.play(event);
      if (event === "start") {
        setNewBest(false);
        setSavedRank(null);
        goldenStreak.current = 0;
        goldRushAwarded.current = false;
      }
      if (event === "gold") {
        runGolden.current += 1;
        const streak = advanceGoldenStreak(
          goldenStreak.current,
          goldRushAwarded.current,
        );
        goldenStreak.current = streak.streak;
        if (streak.award) {
          goldRushAwarded.current = true;
          triggerEgg("goldRush");
        }
      }
      if (event === "wall") {
        // A unique stamp plus a brief flag: removing the class and re-adding it
        // on the next frame restarts the jolt animation on every collision,
        // not just the first one.
        setHitStamp(Date.now());
        setHitJolt(false);
        window.clearTimeout(hitTimer.current);
        hitTimer.current = window.setTimeout(() => {
          setHitJolt(true);
          hitTimer.current = window.setTimeout(() => setHitJolt(false), 360);
        }, 16);
      }
      if (
        (event === "eat" ||
          event === "gold" ||
          event === "wall" ||
          event === "over") &&
        !prefersReducedMotion()
      ) {
        navigator.vibrate?.(
          event === "over"
            ? 38
            : event === "wall"
              ? 24
              : event === "gold"
                ? 16
                : 7,
        );
      }
      if (event === "over" || event === "won") {
        finishRunProgressRef.current();
        const previous = scoresRef.current;
        const entry =
          game.score > 0
            ? newScoreEntry(game.score, game.mode, game.apples, game.rules)
            : null;
        if (entry) {
          const next = selectLeaderboardRuns([...previous, entry]);
          const rankIndex = next.findIndex((item) => item.id === entry.id);
          const rank = rankIndex >= 0 ? rankIndex + 1 : null;
          const priorBest = Math.max(
            previous[0]?.score ?? 0,
            sessionBestRef.current,
          );
          const isBest = game.score > priorBest;
          sessionBestRef.current = Math.max(sessionBestRef.current, game.score);
          if (saveScores(next)) {
            setNewBest(game.score > (previous[0]?.score ?? 0));
            setLatestId(entry.id);
            setSavedRank(rank);
            scoresRef.current = next;
            setScores(next);
          } else {
            setNewBest(isBest);
            setSavedRank(null);
          }
        } else {
          const isSessionBest =
            game.score > 0 && game.score > sessionBestRef.current;
          sessionBestRef.current = Math.max(sessionBestRef.current, game.score);
          setNewBest(isSessionBest);
          setSavedRank(null);
        }
      }
    };
    const onHidden = () => {
      audio.setSuspended(document.hidden);
      if (document.hidden) game.pause();
    };
    const onBlur = () => game.pause();
    const onStorage = (event: StorageEvent) => {
      if (event.key?.endsWith("snakebyte.v1.scores")) {
        const next = readScores();
        scoresRef.current = next;
        sessionBestRef.current = next[0]?.score ?? 0;
        setScores(next);
      } else if (event.key?.endsWith("snakebyte.v1.language")) {
        setLanguage(readLanguage());
      }
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("blur", onBlur);
    window.addEventListener("storage", onStorage);
    return () => {
      game.onEvent = () => {};
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("storage", onStorage);
    };
  }, [game, audio, triggerEgg]);

  const focusScreen = useCallback(
    () => screen.current?.focus({ preventScroll: true }),
    [],
  );

  const focusScreenIfIdle = useCallback(() => {
    if (
      !document.activeElement ||
      document.activeElement === document.body ||
      document.activeElement === document.documentElement
    )
      focusScreen();
  }, [focusScreen]);

  useEffect(() => {
    focusScreenIfIdle();
  }, [focusScreenIfIdle]);

  // Collapsing the chat returns steering keys to the cabinet, not the input.
  useEffect(() => {
    saveChatOpen(chatOpen);
    if (!chatOpen) focusScreen();
  }, [chatOpen, focusScreen]);

  const changeLanguage = useCallback(
    (next: LanguageCode) => {
      const normalized = normalizeLanguage(next);
      audio.unlock();
      audio.play("select");
      setLanguage(normalized);
      focusScreen();
    },
    [audio, focusScreen],
  );

  const start = useCallback(
    (mode?: Mode) => {
      audio.unlock();
      setSavedRank(null);
      // Hunters are a property of the run, so they are configured before it
      // starts rather than added to a board already in motion.
      const nextMode = mode ?? game.mode;
      const nightmare = nightmareActiveRef.current;
      // Hearts in every mode; hunters only where the difficulty has them.
      game.setEnemies({
        lives: startingLives(nextMode, nightmare),
        hunters: enemiesEnabled(nextMode, nightmare)
          ? hunterCount(nextMode, nightmare)
          : 0,
      });
      game.start(mode);
      focusScreen();
    },
    [audio, game, focusScreen],
  );

  /**
   * Starts a level: same engine, plus a clock and the equipped charm's effects.
   *
   * The charm is read from `progressRef` rather than the level so a charm bought
   * after a level was opened still applies — the slot is the player's, not the
   * level's.
   */
  const playLevel = useCallback(
    (level: LevelChallenge) => {
      const progress = progressRef.current;
      const effect = charmEffect(progress.equippedCharm);
      const rules = applyLoadout(
        rulesRef.current,
        progress.equippedPowerUps,
      );
      // The ramp is a rule value, so the charm has to bend it before it reaches
      // the engine; everything else is passed to the engine directly.
      rules.speedRampPercent = speedRampFor(
        rules.speedRampPercent,
        effect,
      );
      game.setRules(rules);
      game.setMode(level.mode);
      game.setChallenge({
        clockMs: level.seconds * 1000 + extraClockMs(level.seconds * 1000, effect),
        appleTarget: level.kind === "apples" ? level.target : 0,
        appleCredits: effect === "applesCount" ? 2 : 1,
        appleRadius: appleRadiusFor(effect),
        revives: revivesFor(effect),
      });
      setActiveLevel(level);
      setLevelResult(null);
      audio.unlock();
      setSavedRank(null);
      game.start(level.mode);
      focusScreen();
    },
    [audio, focusScreen, game],
  );

  const leaveLevel = useCallback(() => {
    setActiveLevel(null);
    setLevelResult(null);
    game.clearChallenge();
    game.setRules(applyLoadout(rulesRef.current, progressRef.current.equippedPowerUps));
    game.setMode((readMode() as Mode) ?? game.mode);
    game.ready();
  }, [game]);

  const togglePause = useCallback(() => {
    audio.unlock();
    if (game.phase === "playing") game.pause();
    else if (game.phase === "paused") game.resume();
    focusScreen();
  }, [audio, game, focusScreen]);

  const steer = useCallback(
    (direction: Direction) => {
      if (game.phase === "ready") start();
      game.turn(direction);
    },
    [game, start],
  );

  const openDialog = useCallback(
    (next: Exclude<Dialog, null>) => {
      resumeAfterDialog.current = game.phase === "playing";
      if (game.phase === "playing") game.pause();
      setDialog(next);
    },
    [game],
  );

  const dismissDialog = useCallback(() => {
    setDialog(null);
    if (resumeAfterDialog.current && !document.hidden) game.resume();
    resumeAfterDialog.current = false;
  }, [game]);

  useEffect(() => {
    dialogOpenRef.current = dialog;
  }, [dialog]);

  useEffect(() => {
    const el = dialogEl.current;
    if (dialog && el && !el.open) el.showModal();
    else if (!dialog && el?.open) {
      el.close();
      // Move keyboard focus out of any dialog input so WASD keeps steering.
      focusScreen();
    }
  }, [dialog, focusScreen]);

  function chooseMode(mode: Mode) {
    if (mode === game.mode) {
      if (game.phase === "ready") {
        audio.selectMode(mode);
      }
      focusScreen();
      return;
    }
    if (game.phase === "playing" || game.phase === "paused") {
      audio.unlock();
      audio.play("select");
      openDialog({ type: "mode", mode });
      return;
    }
    if (game.phase === "over" || game.phase === "won") game.ready();
    game.setMode(mode);
    audio.selectMode(mode);
    saveSetting("mode", mode);
    focusScreen();
  }

  const openScores = useCallback(() => {
    openDialog({ type: "scores" });
  }, [openDialog]);

  const applyRules = useCallback(
    (value: GameRules) => {
      const normalized = normalizeGameRules(value);
      rulesRef.current = normalized;
      setRules(normalized);
      game.setRules(applyLoadout(normalized, progressRef.current.equippedPowerUps));
      saveGameRules(normalized);
      if (game.phase !== "ready") {
        resumeAfterDialog.current = false;
        game.ready();
      }
      setView(game.snapshot());
    },
    [game],
  );

  const changeRule = useCallback(
    (key: keyof GameRules, value: number) => {
      applyRules({ ...rulesRef.current, [key]: value });
    },
    [applyRules],
  );

  const applySnakeColor = useCallback(
    (value: string) => {
      const normalized = normalizeSnakeColor(value);
      if (!normalized) return;
      // Skin colours are earned, and the colour well is a purchase. Without this
      // the paid cosmetic catalog could be reproduced for free from the swatch
      // strip, which is what made buying anything pointless.
      const owned =
        ownsSkinColor(progressRef.current, normalized) ||
        normalized === DEFAULT_SNAKE_COLOR;
      if (!owned) {
        audio.play("wall");
        showMenuNotice(t.menu.colorLocked);
        return;
      }
      const expected = SNAKE_COLOR_PRESETS[chromaIndex.current];
      if (expected && normalized === expected.hex) {
        chromaIndex.current += 1;
        if (chromaIndex.current === SNAKE_COLOR_PRESETS.length) {
          chromaIndex.current = 0;
          triggerEgg("chromaMaster");
        }
      } else {
        chromaIndex.current = normalized === SNAKE_COLOR_PRESETS[0].hex ? 1 : 0;
      }
      setSnakeColor(normalized);
    },
    [triggerEgg],
  );

  // Cycles only through colours the player owns, so the shortcut cannot be
  // used to reach a locked one.
  const cycleSnakeColor = useCallback(() => {
    const owned = SNAKE_COLOR_PRESETS.filter((preset) =>
      ownsSkinColor(progressRef.current, preset.hex),
    );
    if (owned.length === 0) return;
    const index = owned.findIndex((preset) => preset.hex === snakeColor);
    applySnakeColor(owned[(index + 1) % owned.length].hex);
  }, [snakeColor, applySnakeColor]);

  const registerTitleTap = useCallback(() => {
    if (game.phase !== "ready") return;
    const now = Date.now();
    if (now - lastTitleTap.current > TITLE_TAP_WINDOW_MS) titleTaps.current = 0;
    lastTitleTap.current = now;
    titleTaps.current += 1;
    if (titleTaps.current >= TITLE_TAP_TARGET) {
      titleTaps.current = 0;
      triggerEgg("pixelParty");
    }
  }, [game, triggerEgg]);

  /* ---------------------------------------------------- progression wiring */

  useEffect(() => {
    const active = progress.nightmareUnlocked && progress.nightmareEnabled;
    nightmareActiveRef.current = active;
    game.setSpeedScale(active ? NIGHTMARE_SPEED_FACTOR : 1);
    // A live run keeps its hunters; only the next run picks up the new mode.
    if (game.phase === "ready" || game.phase === "over" || game.phase === "won") {
      game.setEnemies({
        lives: startingLives(game.mode, active),
        hunters: enemiesEnabled(game.mode, active)
          ? hunterCount(game.mode, active)
          : 0,
      });
    }
    setView(game.snapshot());
  }, [game, progress.nightmareUnlocked, progress.nightmareEnabled]);

  useEffect(() => {
    if (!worldTwoCelebration) return;
    const timer = window.setTimeout(() => setWorldTwoCelebration(false), 9000);
    return () => window.clearTimeout(timer);
  }, [worldTwoCelebration]);

  const commitProgress = useCallback(
    (updater: (current: typeof progressRef.current) => typeof progressRef.current) => {
      const next = updater(progressRef.current);
      progressRef.current = next;
      setProgress(next);
      saveProgress(next);
      return next;
    },
    [],
  );

  /* ---------------------------------------------------------- accounts */

  const scoresRefMirror = useRef(scores);
  scoresRefMirror.current = scores;

  /** Everything the account stores, assembled from the current device state. */
  const snapshotAccount = useCallback((): RemotePayload => ({
    progress: progressRef.current,
    scores: scoresRefMirror.current,
    v: 1,
  }), []);

  /**
   * Applies a merged save to this device. Persisted through the storage
   * adapter as well as state, so a reload sees it before the next render.
   */
  const adoptRemotePayload = useCallback(
    (payload: RemotePayload) => {
      progressRef.current = payload.progress;
      setProgress(payload.progress);
      saveProgress(payload.progress);
      scoresRef.current = payload.scores;
      setScores(payload.scores);
      saveScores(payload.scores);
    },
    [],
  );

  /** Signs in (or creates the account), then reconciles both saves. */
  const handleSignIn = useCallback(
    (email: string, password: string) => {
      if (!email.trim() || !password) {
        setAccountMessage("Enter your email and password.");
        return;
      }
      setAccountStatus("signing-in");
      setAccountMessage(null);
      void (async () => {
        const result = await signInOrSignUp(email, password);
        if (!result.ok) {
          setAccountStatus("error");
          setAccountMessage(result.error);
          return;
        }
        setAccount(result.account);
        setAccountStatus("syncing");
        const merged = await reconcile(snapshotAccount());
        if (!merged.ok) {
          // Signing in succeeded but syncing did not: stay signed in, keep
          // playing locally, and say so plainly instead of losing the session.
          setAccountStatus("error");
          setAccountMessage(
            `${merged.error} Your progress is safe on this device.`,
          );
          return;
        }
        if (merged.changedLocally) adoptRemotePayload(merged.payload);
        // The push effect may only run after a reconcile, so a fresh page load
        // can never overwrite a cloud save before it has been read.
        syncReadyFor.current = result.account.id;
        lastPushed.current = JSON.stringify({
          progress: merged.payload.progress,
          scores: merged.payload.scores,
        });
        setAccountStatus("synced");
        setAccountMessage(
          merged.changedLocally
            ? "Signed in. Progress from your other device was loaded."
            : "Signed in. This device's progress was saved to your account.",
        );
      })();
    },
    [adoptRemotePayload, snapshotAccount],
  );

  const handleSignOut = useCallback(() => {
    setAccountStatus("syncing");
    void (async () => {
      await signOut();
      syncReadyFor.current = null;
      lastPushed.current = "";
      setAccount(null);
      setAccountStatus("signed-out");
      setAccountMessage(null);
      // Progress stays exactly as it is on this device: signing out must never
      // take the player's save away.
    })();
  }, []);

  // Restores an existing session on load and reconciles in the background. Any
  // failure is silent: a guest must be able to play with the network down.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const existing = await currentAccount();
      if (!existing || cancelled) return;
      setAccount(existing);
      setAccountStatus("syncing");
      const merged = await reconcile(snapshotAccount());
      if (cancelled) return;
      if (!merged.ok) {
        setAccountStatus("error");
        setAccountMessage(`${merged.error} Playing from this device's save.`);
        return;
      }
      if (merged.changedLocally) adoptRemotePayload(merged.payload);
      syncReadyFor.current = existing.id;
      lastPushed.current = JSON.stringify({
        progress: merged.payload.progress,
        scores: merged.payload.scores,
      });
      setAccountStatus("synced");
      setAccountMessage(null);
    })();
    return () => {
      cancelled = true;
    };
  }, [adoptRemotePayload, snapshotAccount]);

  /**
   * Uploads after progress changes, debounced so a fast session does not spam
   * the backend. Two guards matter:
   *
   * - It only runs once this account has completed one reconcile, so a fresh
   *   page load cannot push the empty local save over a real cloud save before
   *   the merge has read it.
   * - It compares a serialized snapshot first, so re-renders with identical
   *   progress do not cost a request.
   */
  const syncReadyFor = useRef<string | null>(null);
  const lastPushed = useRef("");
  const pushTimer = useRef<number | null>(null);
  useEffect(() => {
    if (!account || syncReadyFor.current !== account.id) return;
    const serialized = JSON.stringify({ progress, scores });
    if (serialized === lastPushed.current) return;
    if (pushTimer.current !== null) window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => {
      void (async () => {
        setAccountStatus("syncing");
        const merged = await reconcile(snapshotAccount());
        if (!merged.ok) {
          setAccountStatus("error");
          setAccountMessage(`${merged.error} Progress is kept on this device.`);
          return;
        }
        lastPushed.current = serialized;
        if (merged.changedLocally) adoptRemotePayload(merged.payload);
        setAccountStatus("synced");
        setAccountMessage(null);
      })();
    }, 2500);
    return () => {
      if (pushTimer.current !== null) window.clearTimeout(pushTimer.current);
    };
  }, [progress, scores, account, adoptRemotePayload, snapshotAccount]);

  const startMenuNoticeTimer = useRef<number | null>(null);
  const showMenuNotice = useCallback(
    (message: string, tone: "ok" | "warn" = "ok") => {
    setMenuNoticeTone(tone);
    setMenuNotice(message);
    if (startMenuNoticeTimer.current !== null)
      window.clearTimeout(startMenuNoticeTimer.current);
    startMenuNoticeTimer.current = window.setTimeout(
      () => setMenuNotice(null),
      2600,
    );
    },
    [],
  );
  const openRules = useCallback(() => {
    if (game.phase === "playing" || game.phase === "paused") {
      showMenuNotice("Finish this run before changing game rules.", "warn");
      return;
    }
    openDialog({ type: "rules" });
  }, [game, openDialog, showMenuNotice]);

  useEffect(
    () => () => {
      if (startMenuNoticeTimer.current !== null)
        window.clearTimeout(startMenuNoticeTimer.current);
    },
    [],
  );

  /** Sends the player to the account section when chat asks them to sign in. */
  const openAccountSettings = useCallback(() => {
    setTab("settings");
    savePanelTab("settings");
    // Account is its own section now, so selecting it *is* the handoff. The
    // old scrollIntoView targeted a block that is no longer rendered on the
    // default section, so it silently did nothing.
    setSettingsSection("account");
  }, []);

  const changeTab = useCallback(
    (next: PanelTab) => {
      audio.unlock();
      audio.play("select");
      setTab(next);
      savePanelTab(next);
    },
    [audio],
  );

  const themeAuraName = (id: string) =>
    id === "aurora"
      ? t.menu.auraAurora
      : id === "ember"
        ? t.menu.auraEmber
        : id === "dream"
          ? t.menu.auraDream
          : id === "void"
            ? t.menu.auraVoid
            : t.menu.auraNone;

  const buyItem = useCallback(
    (kind: PurchaseKind, id: string) => {
      const current = progressRef.current;
      const result = purchase(current, kind, id);
      if (!result.ok) {
        // Every refusal used to be silent: a purchase that could not be
        // afforded merely did nothing, which reads exactly like a broken
        // button. Say why, whatever the reason.
        audio.play("wall");
        showMenuNotice(
          result.reason === "coins"
            ? t.menu.notEnoughCoins
            : result.reason === "owned"
              ? t.menu.alreadyOwned
              : t.menu.purchaseFailed,
          "warn",
        );
        return;
      }
      audio.unlock();
      audio.coin();
      const label =
        kind === "skin"
          ? t.menu.skinNames[id]
          : kind === "background"
            ? id === "midnight"
              ? t.menu.backgroundMidnight
              : id === "sunset"
                ? t.menu.backgroundSunset
                : id === "candy"
                  ? t.menu.backgroundCandy
                  : id === "borealis"
                    ? t.menu.backgroundBorealis
                    : id === "lava"
                      ? t.menu.backgroundLava
                      : id === "circuit"
                        ? t.menu.backgroundCircuit
                        : t.menu.backgroundForest
            : kind === "aura"
              ? themeAuraName(id)
              : id === "extraGrace"
                ? t.menu.powerExtraGrace
                : id === "headStart"
                  ? t.menu.powerHeadStart
                  : t.menu.powerGoldenTouch;
      commitProgress(() => result.next);
      showMenuNotice(t.menu.purchased(label ?? id));
    },
    [audio, commitProgress, showMenuNotice, t],
  );

  const equipSkinAndColor = useCallback(
    (skinId: string, color: string) => {
      audio.unlock();
      audio.play("select");
      commitProgress((current) => equipSkin(current, skinId));
      applySnakeColor(color);
    },
    [audio, commitProgress, applySnakeColor],
  );

  const equipBackgroundChoice = useCallback(
    (id: BackgroundId) => {
      audio.unlock();
      audio.play("select");
      commitProgress((current) => equipBackground(current, id));
    },
    [audio, commitProgress],
  );

  const equipAuraChoice = useCallback(
    (id: AuraId) => {
      audio.unlock();
      audio.play("select");
      commitProgress((current) => equipAura(current, id));
    },
    [audio, commitProgress],
  );

  const togglePower = useCallback(
    (id: PowerUpId) => {
      audio.unlock();
      audio.play("select");
      commitProgress((current) => togglePowerUp(current, id));
    },
    [audio, commitProgress],
  );

  const toggleNightmare = useCallback(
    (enabled: boolean) => {
      audio.unlock();
      audio.play(enabled ? "gold" : "select");
      commitProgress((current) => setNightmareEnabled(current, enabled));
    },
    [audio, commitProgress],
  );

  const resetProgress = useCallback(() => {
    audio.play("select");
    const fresh = defaultProgress();
    commitProgress(() => fresh);
    applySnakeColor(DEFAULT_SNAKE_COLOR);
    if (game.phase !== "ready") game.ready();
    showMenuNotice(t.menu.progressSaved);
    focusScreen();
  }, [audio, commitProgress, applySnakeColor, game, showMenuNotice, focusScreen, t]);

  /**
   * Equipping a preset also clears the picture choice, so the two can never
   * disagree about what the board is showing.
   */
  const equipPresetBackground = useCallback(
    (id: BackgroundId) => {
      equipBackgroundChoice(id);
      setBackgroundChoice(id);
      saveBackgroundChoice(id);
    },
    [equipBackgroundChoice],
  );

  const equipCustomBackground = useCallback(() => {
    if (!customBackground) return;
    // A picture is not a purchase, so it does not grant a preset. Marking the
    // choice is enough; the closet keeps the earned presets untouched.
    setBackgroundChoice(CUSTOM_BACKGROUND_ID);
    saveBackgroundChoice(CUSTOM_BACKGROUND_ID);
  }, [customBackground]);

  const uploadBackground = useCallback(
    async (file: File) => {
      const result = await prepareCustomBackground(file);
      if (!result.ok) {
        setUploadNotice(
          result.reason === "type"
            ? t.menu.uploadBackgroundBadType
            : result.reason === "size"
              ? t.menu.uploadBackgroundTooBig
              : t.menu.uploadBackgroundFailed,
        );
        return;
      }
      setCustomBackground(result.value);
      const saved = saveCustomBackground(result.value);
      setUploadNotice(saved ? null : t.menu.uploadBackgroundFailed);
      setBackgroundChoice(CUSTOM_BACKGROUND_ID);
      saveBackgroundChoice(CUSTOM_BACKGROUND_ID);
    },
    [t],
  );

  const removeCustomBackground = useCallback(() => {
    setCustomBackground(null);
    saveCustomBackground(null);
    setUploadNotice(null);
    // Removing the picture must not leave the board pointing at nothing.
    if (backgroundChoice === CUSTOM_BACKGROUND_ID) {
      setBackgroundChoice(progressRef.current.equippedBackground);
      saveBackgroundChoice(progressRef.current.equippedBackground);
    }
  }, [backgroundChoice]);


  const finishRunProgress = useCallback(() => {
    const skin = resolveSkin(progressRef.current.equippedSkin);
    void skin;
    const leveled = applyRun(progressRef.current, {
      score: game.score,
      apples: game.apples,
      mode: game.mode,
      goldenApples: runGolden.current,
      nightmare: nightmareActiveRef.current,
      won: game.phase === "won",
      rules: game.rules,
      survivedMs: game.clock * 1000,
    });
    runGolden.current = 0;
    const settled = settleAchievements(leveled.next);
    commitProgress(() => settled.next);
    const levelsGained =
      leveled.reward.levelAfter.level - leveled.reward.levelBefore.level;
    if (settled.unlocked.length) {
      audio.fanfare();
      const names = settled.unlocked
        .map((item) => t.menu.achievementNames[item.id] ?? item.id)
        .join(" · ");
      showMenuNotice(
        levelsGained > 0
          ? `${t.menu.levelUp(leveled.reward.levelAfter.level)} · ${t.menu.achievementUnlocked(names)}`
          : t.menu.achievementUnlocked(names),
      );
    } else if (levelsGained > 0) {
      audio.fanfare();
      showMenuNotice(
        levelsGained > 1
          ? `${t.menu.levelUp(leveled.reward.levelAfter.level)} · +${levelsGained}`
          : t.menu.levelUp(leveled.reward.levelAfter.level),
      );
    } else {
      showMenuNotice(
        t.menu.coinEarn(leveled.reward.coins, leveled.reward.xp),
      );
    }
    if (
      leveled.reward.levelBefore.level < WORLD_TWO_LEVEL &&
      leveled.reward.levelAfter.level >= WORLD_TWO_LEVEL
    )
      setWorldTwoCelebration(true);
  }, [audio, commitProgress, game, showMenuNotice, t]);

  useEffect(() => {
    finishRunProgressRef.current = finishRunProgress;
  }, [finishRunProgress]);

  useEffect(() => {
    accountRef.current = account;
  }, [account]);

  useEffect(() => {
    const granted = grantSeasonalBackgrounds(
      progressRef.current,
      new Date().getMonth(),
    );
    if (granted !== progressRef.current) commitProgress(() => granted);
  }, [commitProgress]);

  /**
   * Publishes this device's best to the shared board after a finished run.
   *
   * Deliberately fire-and-forget and never on a timer: a score only changes when
   * a run ends, and the upsert is a no-op when nothing improved, so the common
   * case costs one small request. A failure is silent — not being on the board
   * must never interrupt play or show an error mid-run.
   */
  useEffect(() => {
    if (view.phase !== "over" && view.phase !== "won") return;
    const current = accountRef.current;
    if (!current) return;
    let cancelled = false;
    void (async () => {
      const sb = await getAccountClient();
      if (!sb || cancelled) return;
      const entry = buildEntry(
        progressRef.current,
        { progress: progressRef.current, scores, v: 1 },
        progressRef.current.displayName || chatNick || current.email.split("@")[0],
      );
      const result = await publishEntry(sb, entry);
      if (result.ok && !cancelled) {
        setBoardRefreshKey((key) => key + 1);
        showMenuNotice(t.menu.boardPublished);
      }
    })();
    return () => {
      cancelled = true;
    };
    // One publish per finished run: `view.phase` is the trigger, and
    // `latestId` changes exactly once per recorded run.
  }, [view.phase, latestId, scores, chatNick, showMenuNotice, t]);

  /**
   * Settles a finished level, once.
   *
   * The guard is `activeLevel` plus the phase: an effect runs on every render
   * where the run is over, so without a latch this would pay out repeatedly.
   * `applyLevelResult` is itself idempotent for the *rate* (a second settle only
   * pays a replay), but the coins would still be added twice, so the latch is
   * the thing that actually protects the economy.
   */
  const settledLevelRef = useRef<number | null>(null);
  useEffect(() => {
    if (!activeLevel) return;
    const finished = view.phase === "over" || view.phase === "won";
    if (!finished) return;
    if (settledLevelRef.current === activeLevel.id) return;
    settledLevelRef.current = activeLevel.id;

    /*
     * `alive` is true only on a genuine win. The engine reports "over" for both
     * a crash and the clock running out, and neither should count as a clear —
     * for the survival kind in particular, dying at 99% must not pass.
     */
    const result = evaluateChallenge(activeLevel, {
      apples: game.challengeApples,
      survivedMs: game.snapshot().survivedMs,
      alive: view.phase === "won",
    }, game.challengeUsedMs);
    const won = result.won;
    const outcome = settleLevel(
      activeLevel,
      won,
      activeLevel.id <= (progressRef.current.highestLevelCleared ?? 0) ||
        progressRef.current.clearedLevels.includes(activeLevel.id),
    );
    const applied = applyLevelResult(progressRef.current, activeLevel, won);
    commitProgress(() => applied.next);
    setLevelResult({ won, coins: outcome.coins, level: activeLevel });
    if (won) {
      audio.fanfare();
      showMenuNotice(t.menu.levelReward(outcome.coins));
    } else {
      showMenuNotice(t.menu.challengeLost, "warn");
    }
  }, [
    activeLevel,
    audio,
    commitProgress,
    game,
    showMenuNotice,
    t,
    view.phase,
  ]);

  /* ------------------------------------------------------ secret nightmare */

  const registerBuildTap = useCallback(() => {
    const now = Date.now();
    if (now - lastBuildTap.current > 1400) buildTaps.current = 0;
    lastBuildTap.current = now;
    buildTaps.current += 1;
    setNightmareClickCount(buildTaps.current);
    const alreadyUnlocked = progressRef.current.nightmareUnlocked;
    if (buildTaps.current >= NIGHTMARE_UNLOCK_TAPS) {
      buildTaps.current = 0;
      setNightmareClickCount(0);
      if (alreadyUnlocked) {
        audio.unlock();
        audio.play("select");
        setTab("settings");
        savePanelTab("settings");
        return;
      }
      const unlocked = registerNightmareTap(
        progressRef.current,
        NIGHTMARE_UNLOCK_TAPS,
      );
      commitProgress(() => unlocked.progress);
      audio.unlock();
      audio.fanfare();
      setEgg({
        kind: "byteCabinet",
        id: Date.now() + Math.random(),
        expiresAt: Date.now() + EGG_DETAILS.byteCabinet.duration,
      });
      setTab("settings");
      savePanelTab("settings");
    }
  }, [audio, commitProgress]);

  const clearLocalScores = useCallback(() => {
    clearScores();
    scoresRef.current = [];
    sessionBestRef.current = 0;
    setScores([]);
    setLatestId(null);
    setSavedRank(null);
    setNewBest(false);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setExpanded(false);
    } else if (expanded) setExpanded(false);
    else {
      try {
        if (!cabinet.current?.requestFullscreen)
          throw new Error("Use focus mode");
        await cabinet.current.requestFullscreen();
        setExpanded(true);
      } catch {
        setExpanded(true);
      }
    }
    focusScreen();
  }, [expanded, focusScreen]);

  useEffect(() => {
    const changed = () => setExpanded(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-cabinet-expanded", expanded);
    return () => {
      document.body.classList.remove("is-cabinet-expanded");
    };
  }, [expanded]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (dialog || event.ctrlKey || event.metaKey || event.altKey) return;
      const rawTarget = event.target;
      const element = rawTarget instanceof Element ? rawTarget : null;
      const htmlTarget = rawTarget instanceof HTMLElement ? rawTarget : null;
      const input = rawTarget instanceof HTMLInputElement ? rawTarget : null;
      const textEntry =
        !!input &&
        ["text", "search", "email", "password", "tel", "url"].includes(
          input.type.toLowerCase(),
        );
      // Range, number, and color controls do not consume letter keys. Let
      // WASD steer even when one of them retains focus after a dialog.
      if (
        htmlTarget?.isContentEditable ||
        textEntry ||
        (element && /^(TEXTAREA|SELECT)$/.test(element.tagName))
      )
        return;

      const key = resolveHotkey(event);
      if (!event.repeat) {
        const eggKey = normalizeEggKey(key);
        const konami = advanceSequence(
          konamiBuffer.current,
          eggKey,
          KONAMI_SEQUENCE,
        );
        konamiBuffer.current = konami.buffer;
        if (konami.matched) triggerEgg("rainbow");
        const word = advanceSequence(wordBuffer.current, eggKey, SECRET_WORD);
        wordBuffer.current = word.buffer;
        if (word.matched && game.phase === "ready") triggerEgg("byteCabinet");
      }

      const direction = resolveDirectionKey(event);
      if (direction) {
        // A focused range/number input should keep native Arrow key editing.
        if (
          isArrowDirectionEvent(event) &&
          input &&
          (input.type === "range" || input.type === "number")
        )
          return;
        event.preventDefault();
        if (game.phase === "playing") {
          game.turn(direction);
        } else if (!event.repeat && game.phase === "ready") {
          steer(direction);
        } else if (
          !event.repeat &&
          game.phase === "paused" &&
          !isArrowDirectionEvent(event) &&
          konamiBuffer.current.length === 0
        ) {
          audio.unlock();
          game.resume();
          game.turn(direction);
          focusScreen();
        }
        return;
      }

      if (event.repeat) return;
      if (key === " " || key === "Enter") {
        if (
          element?.closest("button, a") &&
          !(
            key === " " &&
            (game.phase === "playing" || game.phase === "paused")
          )
        )
          return;
        event.preventDefault();
        if (
          game.phase === "ready" ||
          game.phase === "over" ||
          game.phase === "won"
        )
          start();
        else if (key === " ") togglePause();
      } else if (key === "p") {
        event.preventDefault();
        togglePause();
      } else if (key === "r") {
        event.preventDefault();
        start();
      } else if (key === "Escape") {
        if (expanded && !document.fullscreenElement) setExpanded(false);
        else if (game.phase === "playing" || game.phase === "paused")
          togglePause();
      } else if (key === "c") {
        event.preventDefault();
        cycleSnakeColor();
      } else if (key === "?") {
        event.preventDefault();
        openDialog({ type: "help" });
      } else if (key === "h") {
        event.preventDefault();
        openDialog({ type: "scores" });
      } else if (key === "g") {
        event.preventDefault();
        openRules();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [
    audio,
    game,
    dialog,
    expanded,
    focusScreen,
    start,
    steer,
    togglePause,
    openDialog,
    cycleSnakeColor,
    triggerEgg,
    openRules,
  ]);

  useEffect(() => {
    const element = screen.current;
    if (!element) return;

    const isButton = (target: EventTarget | null) => {
      const node = target as HTMLElement | null;
      return !!node?.closest?.("button");
    };
    const findTouch = (list: TouchList, id: number) => {
      for (let i = 0; i < list.length; i++) {
        const touch = list.item(i);
        if (touch && touch.identifier === id) return touch;
      }
      return null;
    };
    const turnFromDelta = (dx: number, dy: number) => {
      const direction = (
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? "right"
            : "left"
          : dy > 0
            ? "down"
            : "up"
      ) as Direction;
      // A swipe on the start screen starts the run, exactly like an arrow key.
      if (game.phase === "ready") steer(direction);
      else game.turn(direction);
    };

    /**
     * A drag on the play surface is a steering gesture, at every phase.
     *
     * This used to apply only while `playing`, which meant the very first
     * gesture on a phone — the one that starts the run — was left to the
     * browser. The page scrolled instead, so the board slid out from under the
     * player's finger. The surface now claims touch input from `ready` onward.
     */
    const onTouchStart = (event: TouchEvent) => {
      if (isButton(event.target)) return;
      if (game.phase !== "playing" && game.phase !== "ready") return;
      if (touchGesture.current) return;
      const touch = event.changedTouches.item(0);
      if (!touch) return;
      touchGesture.current = {
        x: touch.clientX,
        y: touch.clientY,
        id: touch.identifier,
      };
      swipe.current = null;
      event.preventDefault();
      focusScreen();
    };
    const onTouchMove = (event: TouchEvent) => {
      const gesture = touchGesture.current;
      if (!gesture) return;
      const touch =
        findTouch(event.touches, gesture.id) ??
        findTouch(event.changedTouches, gesture.id);
      if (!touch) return;
      // Every move is consumed, including the sub-threshold ones, so the page
      // cannot start scrolling between the first and second turn.
      event.preventDefault();
      if (game.phase !== "playing" && game.phase !== "ready") return;
      const dx = touch.clientX - gesture.x;
      const dy = touch.clientY - gesture.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
      turnFromDelta(dx, dy);
      gesture.x = touch.clientX;
      gesture.y = touch.clientY;
    };
    const onTouchEnd = (event: TouchEvent) => {
      const gesture = touchGesture.current;
      if (!gesture) return;
      const ended = findTouch(event.changedTouches, gesture.id);
      const stillActive = findTouch(event.touches, gesture.id);
      if (!ended && stillActive) return;
      touchGesture.current = null;
      event.preventDefault();
    };

    // Native non-passive listeners work on browsers where Pointer Events or
    // pointer capture are unreliable. React's delegated touch listeners can
    // be passive, so preventDefault must be registered here.
    const options: AddEventListenerOptions = {
      passive: false,
      capture: true,
    };
    element.addEventListener("touchstart", onTouchStart, options);
    element.addEventListener("touchmove", onTouchMove, options);
    element.addEventListener("touchend", onTouchEnd, options);
    element.addEventListener("touchcancel", onTouchEnd, options);
    return () => {
      element.removeEventListener("touchstart", onTouchStart, true);
      element.removeEventListener("touchmove", onTouchMove, true);
      element.removeEventListener("touchend", onTouchEnd, true);
      element.removeEventListener("touchcancel", onTouchEnd, true);
    };
  }, [game, focusScreen, steer]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    // Touch input is handled by the native non-passive listener above.
    if (event.pointerType === "touch") return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("button, a, input, select, textarea, label")) return;
    focusScreen();
    if (game.phase !== "playing") return;
    swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer moves still bubble without capture. */
    }
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const origin = swipe.current;
    if (!origin || origin.id !== event.pointerId || game.phase !== "playing")
      return;
    const dx = event.clientX - origin.x,
      dy = event.clientY - origin.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 13) return;
    game.turn(
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up",
    );
    origin.x = event.clientX;
    origin.y = event.clientY;
  }

  const finished = view.phase === "over" || view.phase === "won";
  const isActive = view.phase === "playing" || view.phase === "paused";
  const best = Math.max(
    scores[0]?.score ?? 0,
    sessionBestRef.current,
    view.score,
  );
  const firewallStatus = getFirewallStatus();
  const nightmareOn = progress.nightmareUnlocked && progress.nightmareEnabled;
  const activeSkin = resolveSkin(progress.equippedSkin);
  const career = levelState(progress.xp);
  const [nightmareClickCount, setNightmareClickCount] = useState(0);

  const toggleTheme = () =>
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  const status =
    view.grace > 0 && view.phase === "playing"
      ? t.status.recoveryGrace
      : {
          ready: t.status.ready,
          playing: t.status.playing,
          paused: t.status.paused,
          over: t.status.over,
          won: t.status.won,
        }[view.phase];

  const menuHandlers: MenuHandlers = {
    onMode: chooseMode,
    onSnakeColor: applySnakeColor,
    onEquipSkin: equipSkinAndColor,
    onEquipBackground: equipPresetBackground,
    onEquipCustomBackground: equipCustomBackground,
    onPlayLevel: playLevel,
    onEquipAccessory: (id) =>
      commitProgress((current) => equipAccessory(current, id)),
    onEquipCharm: (id) =>
      commitProgress((current) => equipCharm(current, id)),
    onUploadBackground: (file: File) => void uploadBackground(file),
    onRemoveCustomBackground: removeCustomBackground,
    onTogglePowerUp: togglePower,
    onEquipAura: equipAuraChoice,
    onBuy: buyItem,
    onOpenScores: openScores,
    onHelp: () => openDialog({ type: "help" }),
    onToggleNightmare: toggleNightmare,
    onResetProgress: resetProgress,
    onTheme: toggleTheme,
    onSound: () => {
      audio.setSfxEnabled(!sound);
      if (!sound) {
        audio.unlock();
        audio.play("select");
      }
      setSound(!sound);
    },
    onMusic: () => {
      const next = !musicOn;
      audio.setMusicEnabled(next);
      if (next) {
        audio.unlock();
        audio.play("select");
      }
      setMusicOn(next);
    },
    onLanguage: () =>
      document
        .querySelector<HTMLButtonElement>('[data-testid="language-button"]')
        ?.focus(),
    onRules: openRules,
    onSignIn: handleSignIn,
    onSignOut: handleSignOut,
    onProfileName: (name: string) =>
      commitProgress((current) => ({ ...current, displayName: normalizePlayerName(name) })),
    onAvatar: (dataUrl: string) =>
      commitProgress((current) => ({ ...current, avatarDataUrl: normalizeAvatarDataUrl(dataUrl) })),
    onToggleAdmin: () => setShowAdmin((value) => !value),
  };

  const switchIntro =
    dialog?.type === "mode"
      ? t.dialogs.switchIntro(t.modes[dialog.mode].label)
      : null;

  return (
    <I18nProvider language={language} onLanguageChange={changeLanguage}>
      <div
        className="app"
        onPointerDown={(event) => {
          if (dialog) return;
          const target = event.target instanceof Element ? event.target : null;
          if (
            target?.closest(
              "button, a, input, select, textarea, label, dialog, [role='listbox']",
            )
          )
            return;
          focusScreen();
        }}
      >
        <a className="skip-link" href="#arcade-main">
          {t.skipToGame}
        </a>
        <header className="site-header">
          <div className="page-width header-inner">
            <div className="brand" aria-label="Bit Arcade">
              <Icon name="alien" size={33} />
              <span>
                BIT<span className="brand-gap"> </span>ARCADE
              </span>
            </div>
            <nav className="header-actions" aria-label={t.arcadeControls}>
              <button
                type="button"
                className="help-button"
                aria-label={t.howToPlay}
                onClick={() => openDialog({ type: "help" })}
              >
                <Icon name="help" size={16} />
                <span>{t.howToPlay}</span>
              </button>
              <LanguageSelector onSelect={changeLanguage} />
              <span className="header-divider" />
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
              <span className="header-divider" />
              <button
                type="button"
                className={`sound-button ${sound ? "sound-enabled" : ""}`}
                aria-label={sound ? t.sound.mute : t.sound.enable}
                aria-pressed={sound}
                onClick={() => {
                  audio.setSfxEnabled(!sound);
                  if (!sound) {
                    audio.unlock();
                    audio.play("select");
                  }
                  setSound(!sound);
                }}
              >
                <Icon name={sound ? "sound" : "mute"} size={16} />
                <span>{sound ? t.sound.on : t.sound.off}</span>
              </button>
              <button
                type="button"
                className={`sound-button music-button ${musicOn ? "sound-enabled" : ""}`}
                aria-label={musicOn ? t.music.mute : t.music.enable}
                aria-pressed={musicOn}
                data-testid="music-toggle"
                onClick={() => {
                  const next = !musicOn;
                  audio.setMusicEnabled(next);
                  if (next) {
                    audio.unlock();
                    audio.play("select");
                  }
                  setMusicOn(next);
                }}
              >
                <Icon name={musicOn ? "music" : "mute"} size={16} />
                <span>{musicOn ? t.music.on : t.music.off}</span>
              </button>
              <button
                type="button"
                className={`help-button account-button ${account ? "account-signed-in" : ""}`}
                aria-label={
                  account
                    ? `${t.menu.headerSignIn}: ${account.email}`
                    : t.menu.headerSignIn
                }
                title={
                  account ? account.email : t.menu.headerAccountHint
                }
                data-testid="header-account"
                data-signed-in={account ? "true" : "false"}
                onClick={openAccountSettings}
              >
                <Icon name={account ? "trophy" : "lock"} size={16} />
                <span className="account-button-label">
                  {account ? accountHandle(account.email) : t.menu.headerSignIn}
                </span>
              </button>
              <button
                type="button"
                className="help-button rules-button"
                aria-label={t.rulesButton.aria}
                title={t.rulesButton.title}
                data-testid="rules-button"
                onClick={openRules}
              >
                <Icon name="sliders" size={16} />
                <span>{t.rulesButton.label}</span>
              </button>
            </nav>
          </div>
        </header>

        <main id="arcade-main" className="page-width main-content">
          <div className="collection-line">
            <div className="collection-label">
              <span className="collection-stripes" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>{t.collection.title}</span>
              <b>/</b>
              <span className="cartridge-no">{t.collection.cartridgeNo}</span>
            </div>
            <span
              className={`online solo-status ${integrity.status === "reset" ? "integrity-bad" : ""}`}
              title={
                integrity.status === "verified"
                  ? t.collection.verifiedTitle
                  : integrity.status === "reset"
                    ? integrity.message
                    : t.collection.soloTitle
              }
              data-testid="integrity-status"
            >
              <i />
              {integrity.status === "verified"
                ? t.collection.sealedBuild
                : integrity.status === "reset"
                  ? t.collection.resetMode
                  : t.collection.soloArcade}
            </span>
          </div>

          {(integrity.status === "reset" || integrity.resetNotice) && (
            <div
              className="integrity-notice"
              role="alert"
              data-testid="integrity-reset"
            >
              <Icon name="check" size={18} />
              <div>
                <strong>{t.collection.cabinetReset}</strong>
                <p>
                  {integrity.message}{" "}
                  {integrity.status === "reset"
                    ? t.collection.disabledSession
                    : t.collection.savedNormally}
                </p>
              </div>
            </div>
          )}

          {pendingRules && (
            <p className="rules-pending" role="status" data-testid="rules-pending">
              New rules from an admin apply when this run ends.
            </p>
          )}

          <ChatPanel
            collapsed={!chatOpen}
            onToggleCollapsed={() => {
              audio.unlock();
              audio.play("select");
              setChatOpen((open) => !open);
            }}
            messages={chatMessages}
            status={chatStatus}
            room={chatRoom}
            onRoom={setChatRoom}
            worldMessages={worldMessages}
            worldStatus={worldStatus}
            onWorldSend={sendWorldMessage}
            onOpenAccount={openAccountSettings}
            canModerate={isAdmin}
            onDeleteMessage={removeWorldMessage}
            nickname={chatNick}
            onNickname={(value) => setChatNick(normalizeNickname(value))}
            share={chatShare}
            onShared={() => setChatShare(null)}
          />

          <div className="arcade-layout">
            <section
              ref={cabinet}
              className={`cabinet ${expanded ? "is-expanded" : ""}`}
              aria-label={t.hud.cabinetAria}
            >
              <div className="cabinet-hud">
                <div className="hud-metrics">
                  {/*
                    Lives only exist in the modes with hunters. Showing three
                    hearts on easy would imply a failure state that mode does
                    not have.
                  */}
                  {view.lives > 0 && (
                    <div
                      className="hud-metric lives-metric"
                      data-testid="hud-lives"
                      data-lives={view.lives}
                      aria-label={t.hud.lives(view.lives)}
                    >
                      <span className="lives-icons" aria-hidden="true">
                        {Array.from({ length: 3 }, (_, index) => (
                          <span
                            key={index}
                            className={`life-heart ${index < view.lives ? "alive" : "spent"}`}
                          >
                            <Icon name="heart" size={14} />
                          </span>
                        ))}
                      </span>
                      <div>
                        <span className="metric-label">{t.hud.livesLabel}</span>
                        <strong>{view.lives}</strong>
                      </div>
                    </div>
                  )}
                  <div className="hud-metric">
                    <Icon name="coin" size={24} />
                    <div>
                      <span className="metric-label">{t.hud.money}</span>
                      <strong
                        className={`score-value ${view.score ? "score-bump" : ""}`}
                        key={`s-${view.score}`}
                        data-testid="score"
                      >
                        {formatScore(view.score)}
                      </strong>
                    </div>
                  </div>
                  <span className="metric-separator" />
                  <div className="hud-metric level-metric" title={t.menu.levelLabel(career.level)}>
                    <Icon name="trophy" size={22} />
                    <div>
                      <span className="metric-label">{t.menu.levelBadge(career.level)}</span>
                      <span className="level-mini-track" aria-hidden="true">
                        <i style={{ width: `${Math.round(career.progress * 100)}%` }} />
                      </span>
                    </div>
                  </div>
                  <div className="hud-metric coin-metric" title={t.menu.coinsLabel(progress.coins)}>
                    <Icon name="coin" size={20} />
                    <div>
                      <span className="metric-label">{t.menu.coinShort(progress.coins)}</span>
                    </div>
                  </div>
                  <span className="metric-separator" />
                  <div className="hud-metric best-metric">
                    <Icon name="flag" size={25} />
                    <div>
                      <span className="metric-label">{t.hud.best}</span>
                      <strong
                        className="score-value best-value"
                        data-testid="best"
                      >
                        {formatScore(best)}
                      </strong>
                    </div>
                  </div>
                  <span className="metric-separator" />
                  <div
                    className="hud-metric survival-metric"
                    title={t.hud.survivalAria(survivedSeconds)}
                  >
                    <Icon name="timer" size={22} />
                    <div>
                      <span className="metric-label">{t.hud.survival}</span>
                      <strong
                        className="score-value survival-value"
                        data-testid="survival-clock"
                      >
                        {formatClock(runSurvivedMs)}
                      </strong>
                      <span
                        className="survival-pay"
                        data-testid="survival-pay"
                      >
                        +{survivalPay}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="hud-actions">
                  <button
                    type="button"
                    className="cabinet-key"
                    onClick={togglePause}
                    disabled={!isActive}
                    aria-label={
                      view.phase === "paused"
                        ? t.hud.resumeAria
                        : t.hud.pauseAria
                    }
                    title={t.hud.pauseTitle}
                  >
                    <Icon
                      name={view.phase === "paused" ? "play" : "pause"}
                      size={15}
                    />
                  </button>
                  <button
                    type="button"
                    className="cabinet-key"
                    onClick={() => void toggleFullscreen()}
                    aria-label={
                      expanded
                        ? t.hud.exitFullscreenAria
                        : t.hud.enterFullscreenAria
                    }
                    title={
                      expanded
                        ? t.hud.exitFullscreenTitle
                        : t.hud.enterFullscreenTitle
                    }
                  >
                    <Icon name={expanded ? "collapse" : "expand"} size={15} />
                  </button>
                </div>
              </div>

              <div className="screen-bezel">
                <div
                  ref={screen}
                  className={`game-screen phase-${view.phase} ${egg ? "egg-active" : ""} ${hitJolt ? "hit-jolt" : ""}`}
                  data-hit={hitStamp}
                  tabIndex={0}
                  role="region"
                  aria-label={t.hud.screenAria}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={() => {
                    swipe.current = null;
                  }}
                  onPointerCancel={() => {
                    swipe.current = null;
                  }}
                >
                  {view.phase === "ready" ? (
                    <div className="start-scene">
                      <img
                        className="forest-art"
                        src={`${import.meta.env.BASE_URL}images/snakebyte-forest.webp`}
                        alt={t.start.forestAlt}
                        draggable={false}
                      />
                      <div className="art-shade" />
                      <div className="starfield" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </div>
                      <div className="start-content">
                        <div className="game-eyebrow">
                          <i />
                          {t.start.eyebrow}
                        </div>
                        <h1
                          className="game-title secret-title"
                          aria-label="Snakebyte"
                          title={t.start.secretTitleTooltip}
                          data-testid="secret-title"
                          onClick={registerTitleTap}
                        >
                          <span>SNAKE</span>
                          <span>BYTE</span>
                        </h1>
                        <p className="game-tagline">{t.start.tagline}</p>
                        <div className="start-actions">
                          <button
                            type="button"
                            className="arcade-button"
                            onClick={() => start()}
                          >
                            <Icon name="play" size={15} />
                            {t.start.startGame}
                          </button>
                          <span className="keyboard-prompt">
                            {t.start.orPress}{" "}
                            <Hotkey>{t.start.spaceKey}</Hotkey>
                          </span>
                          <span className="touch-prompt">
                            {t.start.tapToPlay}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {activeLevel && (
                        <ChallengeHud
                          level={activeLevel}
                          apples={game.challengeApples}
                          survivedMs={view.survivedMs}
                          clockLeftMs={view.clockLeftMs}
                          revives={view.revives}
                          charmName={
                            progress.equippedCharm === "none"
                              ? null
                              : (t.menu.charmNames[progress.equippedCharm] ?? null)
                          }
                          finished={view.phase === "over" || view.phase === "won"}
                          onQuit={leaveLevel}
                          t={{
                            applesObjective: t.menu.applesObjective,
                            surviveObjective: t.menu.surviveObjective,
                            challengeApples: t.menu.challengeApples,
                            challengeSurvive: t.menu.challengeSurvive,
                            clockLabel: t.menu.clockLabel,
                            levelReward: t.menu.levelReward,
                            quitLevel: t.menu.quitLevel,
                          }}
                        />
                      )}
                      <GameCanvas
                      game={game}
                      phase={view.phase}
                      snakeColor={snakeColor}
                      rainbowActive={egg?.kind === "rainbow"}
                      night={nightmareOn}
                      skinStyle={activeSkin.style}
                      background={
                        backgroundChoice === CUSTOM_BACKGROUND_ID
                          ? progress.equippedBackground
                          : backgroundChoice
                      }
                      customBackground={
                        backgroundChoice === CUSTOM_BACKGROUND_ID
                          ? customBackground
                          : null
                      }
                        aura={progress.equippedAura}
                        accessory={progress.equippedAccessory}
                      />
                    </>
                  )}
                  {activeLevel && levelResult && (
                    <ChallengeResultCard
                      won={levelResult.won}
                      coins={levelResult.coins}
                      level={levelResult.level}
                      nextLevel={
                        levelChallenge(levelResult.level.id + 1) ?? null
                      }
                      onRetry={() => playLevel(levelResult.level)}
                      onNext={() => {
                        const next = levelChallenge(levelResult.level.id + 1);
                        if (next) playLevel(next);
                      }}
                      onBack={leaveLevel}
                      t={{
                        challengeWon: t.menu.challengeWon,
                        challengeLost: t.menu.challengeLost,
                        challengeRetry: t.menu.challengeRetry,
                        challengeNext: t.menu.challengeNext,
                        mapTitle: t.menu.mapTitle,
                        levelReward: t.menu.levelReward,
                        replayReward: t.menu.replayReward,
                      }}
                    />
                  )}
                  <div className="screen-scanlines" aria-hidden="true" />
                  <EasterEggToast egg={egg} />
                  {menuNotice && (
                    <div
                      className={`menu-notice ${menuNoticeTone === "warn" ? "warn" : ""}`}
                      role="status"
                      data-testid="menu-notice"
                      data-tone={menuNoticeTone}
                    >
                      <Icon
                        name={menuNoticeTone === "warn" ? "lock" : "check"}
                        size={12}
                      />
                      {menuNotice}
                    </div>
                  )}
                  {worldTwoCelebration && (
                    <div
                      className="world-cinematic"
                      role="status"
                      data-testid="world-two-cinematic"
                    >
                      <span className="cinematic-kicker">
                        {t.menu.worldLabel(2)}
                      </span>
                      <strong>{t.menu.worldTwoBanner}</strong>
                      <p>{t.menu.worldTwoBannerBody}</p>
                    </div>
                  )}

                  {view.phase === "paused" && (
                    <div className="state-overlay pause-overlay">
                      <div className="state-eyebrow">
                        <i />
                        {t.paused.eyebrow}
                      </div>
                      <h2>{t.paused.title}</h2>
                      <p>{t.paused.body}</p>
                      <button
                        type="button"
                        className="arcade-button"
                        onClick={togglePause}
                      >
                        <Icon name="play" size={14} />
                        {t.paused.resume}
                      </button>
                      <div className="pause-actions">
                        <button
                          type="button"
                          className="text-action"
                          aria-label={t.paused.restartAria}
                          onClick={() => start()}
                        >
                          <Icon name="restart" size={13} />
                          {t.paused.restart}
                        </button>
                        <span />
                        <button
                          type="button"
                          className="text-action"
                          onClick={() => {
                            game.ready();
                            focusScreen();
                          }}
                        >
                          {t.paused.backToTitle}
                        </button>
                      </div>
                    </div>
                  )}
                  {finished && (
                    <div className="state-overlay end-overlay">
                      <div
                        className={`state-eyebrow ${newBest ? "record" : ""}`}
                      >
                        {newBest ? (
                          <>
                            <Icon name="trophy" size={16} />
                            {t.end.newBest}
                          </>
                        ) : (
                          <>
                            <Icon name="flag" size={15} />
                            {t.end.runComplete}
                          </>
                        )}
                      </div>
                      <h2>
                        {view.phase === "won" ? t.end.youWin : t.end.gameOver}
                      </h2>
                      <div className="result-score">
                        {formatScore(view.score)}
                        <span>{t.end.coins}</span>
                      </div>
                      <p className="run-summary">
                        {t.end.applesCount(view.apples)}
                        <i />
                        {t.end.modeLabel(t.modes[view.mode].label)}
                      </p>
                      <p
                        className="run-survival"
                        data-testid="run-survival"
                      >
                        {t.end.survived(formatClock(runSurvivedMs))}
                        <i />
                        {t.end.survivalPay(survivalPay)}
                      </p>
                      {savedRank !== null && (
                        <button
                          type="button"
                          className="saved-rank"
                          onClick={openScores}
                          aria-label={t.end.openBoardAria}
                        >
                          <Icon name="trophy" size={13} />
                          {savedRank === 1
                            ? t.end.topOfBoard
                            : t.end.rankOnBoard(savedRank)}
                          <Icon name="right" size={11} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="arcade-button"
                        onClick={() => start()}
                      >
                        <Icon name="restart" size={16} />
                        {t.end.playAgain}
                      </button>
                      <div className="end-shortcuts">
                        <span className="keyboard-prompt">
                          {t.start.press} <Hotkey>{t.start.spaceKey}</Hotkey>
                        </span>
                        <button
                          className="text-action"
                          type="button"
                          onClick={() => game.ready()}
                        >
                          {t.end.backToTitle}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="cabinet-status">
                <span
                  className={`status-label status-${view.phase} ${view.grace > 0 ? "status-grace" : ""}`}
                >
                  <i />
                  {status}
                  <span className="status-cursor">_</span>
                </span>
                {view.grace > 0 && (
                  <span
                    className="grace-chip"
                    data-testid="grace-status"
                    title={t.status.graceTitle}
                  >
                    <Icon name="heart" size={11} />
                    {t.status.graceActive}
                  </span>
                )}
                {nightmareOn && (
                  <span
                    className="nightmare-chip"
                    data-testid="nightmare-chip"
                    title={t.menu.settingsNightmare}
                  >
                    <Icon name="alien" size={11} />
                    {t.menu.nightmareOn}
                  </span>
                )}
                <div className="cabinet-detail">
                  <span data-testid="cabinet-id">SB-01</span>
                  <div className="vents" aria-hidden="true">
                    {Array.from({ length: 7 }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                </div>
              </div>
              <div
                className="touch-controls swipe-only"
                aria-label={t.touch.aria}
              >
                <span className="swipe-hint-icon" aria-hidden="true">
                  <Icon name="touch" size={17} />
                </span>
                <span className="swipe-hint-copy">
                  <strong>{t.touch.swipe}</strong>
                  <small>{t.touch.directions}</small>
                </span>
              </div>
            </section>

            <SidePanel
          accountEmail={account?.email ?? null}
          accountStatus={accountStatus}
          accountMessage={accountMessage}
          isAdmin={isAdmin}
          showAdmin={showAdmin}
          adminSlot={
            <AdminPanel
              rules={globalRules ?? rules}
              god={god}
              onRules={saveRulesForEveryone}
              onGod={setGod}
              onClose={() => setShowAdmin(false)}
              busy={adminBusy}
              message={adminMessage}
            />
          }
              tab={tab}
              settingsSection={settingsSection}
              onSectionChange={setSettingsSection}
              customBackground={customBackground}
              customBackgroundActive={backgroundChoice === CUSTOM_BACKGROUND_ID}
              uploadNotice={uploadNotice}
              onTab={changeTab}
              progress={progress}
              mode={view.mode}
              phase={view.phase}
              apples={view.apples}
              length={view.length}
              pace={view.pace}
              snakeColor={snakeColor}
              rules={rules}
              scores={scores}
              latestId={latestId}
              theme={theme}
              sound={sound}
              music={musicOn}
              handlers={menuHandlers}
            />
          </div>

          <section className="controls-strip" aria-label={t.controls.aria}>
            <div className="controls-heading">
              <Icon name="keyboard" size={18} />
              <span>{t.controls.heading}</span>
            </div>
            <div className="control-item steer-legend">
              <span className="arrow-keys" aria-hidden="true">
                <Hotkey>
                  <Icon name="left" size={12} />
                </Hotkey>
                <Hotkey>
                  <Icon name="up" size={12} />
                </Hotkey>
                <Hotkey>
                  <Icon name="down" size={12} />
                </Hotkey>
                <Hotkey>
                  <Icon name="right" size={12} />
                </Hotkey>
              </span>
              <small>{t.controls.or}</small>
              <Hotkey>WASD</Hotkey>
              <span>{t.controls.move}</span>
            </div>
            <button
              type="button"
              className="control-item shortcut-button"
              onClick={togglePause}
              disabled={!isActive}
              aria-label={t.controls.pauseResumeAria}
            >
              <Hotkey>{t.start.spaceKey}</Hotkey>
              <span>
                {view.phase === "paused"
                  ? t.controls.resume
                  : t.controls.pause}
              </span>
            </button>
            <button
              type="button"
              className="control-item shortcut-button"
              onClick={() => start()}
              aria-label={t.controls.restartAria}
            >
              <Hotkey>R</Hotkey>
              <span>{t.controls.restart}</span>
            </button>
            <button
              type="button"
              className="control-item shortcut-button"
              onClick={cycleSnakeColor}
              aria-label={t.controls.colorAria}
            >
              <Hotkey>C</Hotkey>
              <span>{t.controls.color}</span>
            </button>
            <button
              type="button"
              className="touch-ready solo-note board-shortcut"
              onClick={openScores}
              aria-label={t.controls.boardAria}
            >
              <Icon name="trophy" size={14} />
              {t.controls.localLeaderboard}
            </button>
            <button
              type="button"
              className="touch-ready solo-note board-shortcut world-board-shortcut"
              onClick={() => openDialog({ type: "world" })}
              aria-label={t.menu.boardOpen}
              data-testid="open-world-board"
            >
              <Icon name="globe" size={14} />
              {t.menu.boardOpen}
            </button>
          </section>
        </main>

        <footer className="site-footer">
          <div className="page-width footer-inner">
            <span>
              <Icon name="coin" size={14} />
              {t.footer.noCoins}
            </span>
            <span
              className={`footer-build ${nightmareOn ? "nightmare-build" : ""} ${
                nightmareClickCount > 0 && !progress.nightmareUnlocked
                  ? "build-tapped"
                  : ""
              }`}
              role="button"
              tabIndex={0}
              aria-label={t.menu.buildStampAria}
              title={t.menu.buildStampTitle}
              data-testid="build-stamp"
              data-nightmare={progress.nightmareUnlocked ? "unlocked" : "sealed"}
              onClick={registerBuildTap}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  registerBuildTap();
                }
              }}
            >
              Bit Arcade <i>/</i> v1.4
              <span
                className={`footer-firewall ${
                  firewallStatus.mode === "active"
                    ? ""
                    : firewallStatus.mode === "restricted"
                      ? "firewall-restricted"
                      : firewallStatus.mode === "dev"
                        ? "firewall-dev"
                        : "firewall-off"
                }`}
                data-testid="firewall-status"
                title={`${firewallStatus.reason}: ${firewallStatus.rules.join(", ")}`}
              >
                <Icon
                  name={
                    firewallStatus.mode === "active" ||
                    firewallStatus.mode === "restricted"
                      ? "check"
                      : firewallStatus.mode === "dev"
                        ? "sliders"
                        : "close"
                  }
                  size={10}
                />
                {firewallStatus.mode === "active"
                  ? t.footer.firewall
                  : firewallStatus.mode === "restricted"
                    ? t.footer.embedded
                    : firewallStatus.mode === "dev"
                      ? t.footer.devMode
                      : t.footer.firewallOff}
              </span>
              <span className="footer-pixels" aria-hidden="true">
                <b />
                <b />
                <b />
              </span>
            </span>
          </div>
        </footer>
        <div aria-live="polite" role="status" className="sr-only">
          {view.phase === "ready"
            ? t.srStatus.ready(t.modes[view.mode].label)
            : t.srStatus.active(
                status,
                view.score,
                Math.max(0, view.length - rules.minimumLength),
              )}
        </div>

        <dialog
          ref={dialogEl}
          className={`arcade-dialog ${dialog?.type === "scores" ? "board-dialog" : ""} ${dialog?.type === "rules" ? "rules-dialog" : ""}`}
          aria-labelledby="dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            dismissDialog();
          }}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const r = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < r.left ||
              event.clientX > r.right ||
              event.clientY < r.top ||
              event.clientY > r.bottom
            )
              dismissDialog();
          }}
        >
          <button
            type="button"
            className="dialog-close cabinet-key"
            onClick={dismissDialog}
            aria-label={t.dialogs.closeAria}
          >
            <Icon name="close" size={15} />
          </button>
          <div className="dialog-kicker">
            <Icon
              name={
                dialog?.type === "scores" || dialog?.type === "world"
                  ? "trophy"
                  : dialog?.type === "rules"
                    ? "sliders"
                    : "cartridge"
              }
              size={15}
            />
            {dialog?.type === "scores" || dialog?.type === "world"
              ? t.dialogs.kickerScores
              : dialog?.type === "rules"
                ? t.dialogs.kickerRules
                : t.dialogs.kickerHelp}
          </div>
          {dialog?.type === "help" ? (
            <>
              <h2 id="dialog-title">{t.dialogs.helpTitle}</h2>
              <p className="dialog-intro">
                {t.dialogs.helpIntro(
                  rules.startingLength,
                  rules.wallCost,
                  rules.minimumLength,
                )}
              </p>
              <div className="manual-controls">
                <div>
                  <span>{t.dialogs.helpSteer}</span>
                  <span>
                    <Hotkey>{t.dialogs.helpArrows}</Hotkey>
                    <small>{t.controls.or}</small>
                    <Hotkey>WASD</Hotkey>
                  </span>
                </div>
                <div>
                  <span>{t.dialogs.helpPauseResume}</span>
                  <Hotkey>{t.start.spaceKey}</Hotkey>
                </div>
                <div>
                  <span>{t.dialogs.helpRestart}</span>
                  <Hotkey>R</Hotkey>
                </div>
                <div>
                  <span>{t.dialogs.helpLeaderboard}</span>
                  <Hotkey>H</Hotkey>
                </div>
                <div>
                  <span>{t.dialogs.helpSnakeColor}</span>
                  <Hotkey>C</Hotkey>
                </div>
                <div>
                  <span>{t.dialogs.helpGameRules}</span>
                  <Hotkey>G</Hotkey>
                </div>
                <div>
                  <span>{t.dialogs.helpOnMobile}</span>
                  <span className="manual-touch">{t.dialogs.helpSwipeAny}</span>
                </div>
              </div>
              <div className="manual-points">
                <Icon name="apple" size={23} />
                <div>
                  <strong>{t.dialogs.helpBiteTitle}</strong>
                  <p>
                    {t.dialogs.helpBiteBody(rules)}
                    <br />
                    {t.dialogs.helpGoldenBody(rules)}
                  </p>
                </div>
              </div>
              <div className="manual-privacy-note">
                <Icon name="disk" size={17} />
                <p>
                  <strong>{t.dialogs.helpPrivacyTitle}</strong>{" "}
                  {t.dialogs.helpPrivacyBody}
                </p>
              </div>
              <button
                type="button"
                className="arcade-button dialog-primary"
                onClick={dismissDialog}
              >
                {t.dialogs.helpGotIt}
                <Icon name="check" size={16} />
              </button>
            </>
          ) : dialog?.type === "rules" ? (
            <GameRulesDialog
              rules={rules}
              onChange={changeRule}
              onPreset={applyRules}
              onClose={dismissDialog}
            />
          ) : dialog?.type === "world" ? (
            <LeaderboardPanel
              canPublish={account !== null}
              onOpenAccount={openAccountSettings}
              refreshKey={boardRefreshKey}
              t={{
                title: t.menu.boardTitle,
                subtitle: t.menu.boardSubtitle,
                loading: t.menu.boardLoading,
                empty: t.menu.boardEmpty,
                error: t.menu.boardError,
                retry: t.menu.boardRetry,
                refresh: t.menu.boardRefresh,
                signInToPublish: t.menu.boardSignIn,
                signInCta: t.menu.boardSignInCta,
                you: t.menu.boardYou,
                rankHeader: t.menu.boardRank,
                playerHeader: t.menu.boardPlayer,
                scoreHeader: t.menu.boardScore,
                levelsHeader: t.menu.boardLevels,
                scoreCell: t.menu.boardScoreCell,
                levelCell: t.menu.boardLevelCell,
                clearedCell: t.menu.boardClearedCell,
              }}
            />
          ) : dialog?.type === "scores" ? (
            <LocalLeaderboardDialog
              scores={scores}
              latestId={latestId}
              onClear={clearLocalScores}
            />
          ) : dialog?.type === "mode" && switchIntro ? (
            <>
              <h2 id="dialog-title">{t.dialogs.switchTitle}</h2>
              <p className="dialog-intro">
                {switchIntro.before}
                <strong>{switchIntro.mode}</strong>
                {switchIntro.after}
              </p>
              <button
                type="button"
                className="arcade-button dialog-primary"
                onClick={() => {
                  const mode = dialog.mode;
                  resumeAfterDialog.current = false;
                  setDialog(null);
                  audio.selectMode(mode);
                  saveSetting("mode", mode);
                  start(mode);
                }}
              >
                <Icon name="play" size={14} />
                {t.dialogs.switchStart(t.modes[dialog.mode].label)}
              </button>
              <button
                type="button"
                className="dialog-secondary text-action"
                onClick={dismissDialog}
              >
                {t.dialogs.switchKeep}
              </button>
            </>
          ) : null}
        </dialog>
      </div>
    </I18nProvider>
  );
}
