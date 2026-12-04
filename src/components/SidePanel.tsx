import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, LevelBars } from "./Icon";
import { LevelMap } from "./LevelMap";
import { MODES, type Mode, type Phase } from "../game/engine";
import { useI18n } from "../game/i18n";
import { formatScore, type HighScore } from "../game/storage";
import {
  describeRuleChanges,
  isCustomRules,
  modeMoney,
  type GameRules,
} from "../game/rules";
import { DEFAULT_SNAKE_COLOR, SNAKE_COLOR_PRESETS } from "../game/snakeColor";
import {
  CUSTOM_COLOR_PRICE,
  customColorUnlocked,
  ownsSkinColor,
} from "../game/progress";
import {
  CUSTOM_BACKGROUND_ACCEPT,
  type CustomBackground,
} from "../game/customBackground";
import type { LevelChallenge } from "../game/challenges";
import { DISPLAY_SIZES, type DisplaySize } from "../game/display";
import { backgroundAvailable } from "../game/progress";
import {
  ACCESSORIES,
  CHARMS,
  type AccessoryId,
  type CharmId,
} from "../game/accessories";
import { AccountPanel, type AccountStatus } from "./AccountPanel";
import {
  ACHIEVEMENTS,
  AURAS,
  BACKGROUNDS,
  LEVEL_CAP,
  MAX_EQUIPPED_POWER_UPS,
  POWER_UPS,
  SKINS,
  WORLD_TWO_LEVEL,
  levelState,
  resolveSkin,
  xpForLevel,
  type AchievementId,
  type AuraId,
  type BackgroundId,
  type PowerUpId,
  type Progress,
} from "../game/progress";
import type { PanelTab } from "../game/storage";

export type MenuHandlers = {
  onMode: (mode: Mode) => void;
  onSnakeColor: (color: string) => void;
  /** `skin` may be undefined when the player picks a raw swatch. */
  onEquipSkin: (skinId: string, color: string) => void;
  onEquipBackground: (id: BackgroundId) => void;
  /** Equip the player's own uploaded picture. */
  onEquipCustomBackground: () => void;
  /** Starts a timed level from the map. */
  onPlayLevel: (level: LevelChallenge) => void;
  onEquipAccessory: (id: AccessoryId) => void;
  onDisplaySize: (size: DisplaySize) => void;
  onEquipCharm: (id: CharmId) => void;
  onUploadBackground: (file: File) => void;
  onRemoveCustomBackground: () => void;
  onTogglePowerUp: (id: PowerUpId) => void;
  onEquipAura: (id: AuraId) => void;
  onBuy: (
    kind:
      | "skin"
      | "background"
      | "powerUp"
      | "aura"
      | "customColor"
      | "accessory"
      | "charm",
    id: string,
  ) => void;
  onOpenScores: () => void;
  onToggleNightmare: (enabled: boolean) => void;
  onResetProgress: () => void;
  onTheme: () => void;
  onSound: () => void;
  onMusic: () => void;
  onLanguage: () => void;
  onRules: () => void;
  onSignIn: (email: string, password: string) => void;
  onSignOut: () => void;
  onToggleAdmin: () => void;
};

type TabDef = { id: PanelTab; icon: "flag" | "coin" | "palette" | "sliders" };

/**
 * Settings is four short screens instead of one long column. Difficulty, sound
 * and looks, the account, and the admin panel have nothing to do with each
 * other, so stacking them forced a lot of scrolling on a phone.
 */
export type SettingsSection = "play" | "audio" | "account" | "admin";
const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  "play",
  "audio",
  "account",
  "admin",
];

const TABS: readonly TabDef[] = [
  { id: "levels", icon: "flag" },
  { id: "shop", icon: "coin" },
  { id: "closet", icon: "palette" },
  { id: "settings", icon: "sliders" },
];

function skinName(t: ReturnType<typeof useI18n>["t"], id: string) {
  return t.menu.skinNames[id] ?? resolveSkin(id).id;
}

function backgroundName(t: ReturnType<typeof useI18n>["t"], id: string) {
  switch (id) {
    case "midnight":
      return t.menu.backgroundMidnight;
    case "sunset":
      return t.menu.backgroundSunset;
    case "candy":
      return t.menu.backgroundCandy;
    case "christmas":
      return t.menu.backgroundChristmas;
    case "borealis":
      return t.menu.backgroundBorealis;
    case "lava":
      return t.menu.backgroundLava;
    case "circuit":
      return t.menu.backgroundCircuit;
    default:
      return t.menu.backgroundForest;
  }
}

function auraName(t: ReturnType<typeof useI18n>["t"], id: string) {
  switch (id) {
    case "aurora":
      return t.menu.auraAurora;
    case "ember":
      return t.menu.auraEmber;
    case "dream":
      return t.menu.auraDream;
    case "void":
      return t.menu.auraVoid;
    default:
      return t.menu.auraNone;
  }
}

function powerName(t: ReturnType<typeof useI18n>["t"], id: string) {
  switch (id) {
    case "extraGrace":
      return t.menu.powerExtraGrace;
    case "headStart":
      return t.menu.powerHeadStart;
    default:
      return t.menu.powerGoldenTouch;
  }
}

function powerNote(t: ReturnType<typeof useI18n>["t"], id: string) {
  switch (id) {
    case "extraGrace":
      return t.menu.powerExtraGraceNote;
    case "headStart":
      return t.menu.powerHeadStartNote;
    default:
      return t.menu.powerGoldenTouchNote;
  }
}

/** The milestone plaque shown every ten levels on the track. */
function levelMilestone(level: number) {
  if (level >= 150) return "level_150_200";
  if (level >= 101) return "level_101_149";
  if (level === LEVEL_CAP) return "level_100";
  if (level >= 75) return "level_75_99";
  if (level >= 50) return "level_50_74";
  if (level >= 25) return "level_25_49";
  if (level >= 10) return "level_10_24";
  return "level_1_9";
}

export function SidePanel({
  tab,
  onTab,
  progress,
  mode,
  phase,
  apples,
  length,
  pace,
  snakeColor,
  rules,
  scores,
  latestId,
  theme,
  sound,
  music,
  accountEmail,
  accountStatus,
  accountMessage,
  isAdmin,
  showAdmin,
  customBackground = null,
  customBackgroundActive = false,
  uploadNotice = null,
  displaySize = "compact",
  settingsSection: controlledSection,
  onSectionChange,
  adminSlot,
  handlers,
}: {
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  progress: Progress;
  mode: Mode;
  phase: Phase;
  apples: number;
  length: number;
  pace: number;
  snakeColor: string;
  rules: GameRules;
  scores: HighScore[];
  latestId: string | null;
  theme: "dark" | "light";
  sound: boolean;
  music: boolean;
  accountEmail: string | null;
  accountStatus: AccountStatus;
  accountMessage: string | null;
  isAdmin: boolean;
  showAdmin: boolean;
  /** The uploaded picture, if any, and whether it is currently equipped. */
  customBackground?: CustomBackground | null;
  customBackgroundActive?: boolean;
  uploadNotice?: string | null;
  /** How much of the window the cabinet uses. */
  displaySize?: DisplaySize;
  /** Which Settings section to show; omit to let the panel manage it. */
  settingsSection?: SettingsSection;
  onSectionChange?: (section: SettingsSection) => void;
  /** The admin panel, rendered by the app so it can own its own state. */
  adminSlot: ReactNode;
  handlers: MenuHandlers;
}) {
  const { t } = useI18n();
  const modes = Object.keys(MODES) as Mode[];
  const goldenEvery = Math.max(2, rules.goldenEvery);
  const visiblePips = Math.min(goldenEvery, 14);
  const progressBites = apples % goldenEvery;
  const untilGolden = goldenEvery - progressBites;
  const top = scores.slice(0, 5);
  const level = levelState(progress.xp);
  const activeSkin = resolveSkin(progress.equippedSkin);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  // The section can be driven from outside (the header's sign-in button opens
  // Account directly); without a prop it manages itself.
  const [ownSection, setOwnSection] = useState<SettingsSection>("play");
  const settingsSection = controlledSection ?? ownSection;
  const setSettingsSection = (next: SettingsSection) => {
    setOwnSection(next);
    onSectionChange?.(next);
  };
  // The Admin section only exists for an admin; fall back if it is not one.
  const section: SettingsSection =
    settingsSection === "admin" && !isAdmin ? "play" : settingsSection;

  // Seasonal boards come and go with the calendar, so the list is filtered by
  // the month rather than by ownership.
  const month = new Date().getMonth();
  const tabLabels: Record<PanelTab, string> = {
    levels: t.menu.tabs.levels,
    shop: t.menu.tabs.shop,
    closet: t.menu.tabs.closet,
    settings: t.menu.tabs.settings,
  };

  return (
    <aside className="side-panel" aria-label={t.side.panelAria}>
      <div
        className="menu-tabs"
        role="tablist"
        aria-label={t.menu.aria}
        data-testid="menu-tabs"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            ref={(node) => {
              tabRefs.current[item.id] = node;
            }}
            type="button"
            role="tab"
            id={`menu-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`menu-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            className={`menu-tab ${tab === item.id ? "active" : ""}`}
            data-testid={`menu-tab-${item.id}`}
            onClick={() => onTab(item.id)}
            onKeyDown={(event) => {
              const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
              if (!keys.includes(event.key)) return;
              event.preventDefault();
              event.stopPropagation();
              const index = TABS.findIndex((entry) => entry.id === item.id);
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? TABS.length - 1
                    : (index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) %
                      TABS.length;
              onTab(TABS[next].id);
              tabRefs.current[TABS[next].id]?.focus();
            }}
          >
            <Icon name={item.icon} size={13} />
            <span>{tabLabels[item.id]}</span>
          </button>
        ))}
      </div>

      {tab === "levels" && (
        <div
          role="tabpanel"
          id="menu-panel-levels"
          aria-labelledby="menu-tab-levels"
          className="menu-panel"
          data-testid="menu-panel-levels"
        >
          <LevelMap
            cleared={progress.clearedLevels ?? []}
            onPlay={handlers.onPlayLevel}
            t={{
              mapTitle: t.menu.mapTitle,
              mapAria: t.menu.mapAria,
              mapCleared: t.menu.mapCleared,
              levelNode: t.menu.levelNode,
              levelLocked: t.menu.levelLocked,
              playLevel: t.menu.playLevel,
              replayLevel: t.menu.replayLevel,
              applesObjective: t.menu.applesObjective,
              surviveObjective: t.menu.surviveObjective,
              secondsLabel: t.menu.secondsLabel,
            }}
          />

          <section className="level-section" aria-labelledby="level-title">
            <div className="section-heading">
              <Icon name="flag" size={17} />
              <h2 id="level-title">{t.menu.worldLabel(level.world)}</h2>
              <span className="level-chip" data-testid="level-badge">
                {t.menu.levelBadge(level.level)}
              </span>
            </div>
            <div className="level-plaque">
              <strong data-testid="level-name">
                {t.menu.levelNames[levelMilestone(level.level)] ??
                  t.menu.worldOneName}
              </strong>
              <span
                className={`level-world-tag world-${level.world}`}
                data-testid="level-world"
              >
                {level.world === 2 ? t.menu.worldTwoName : t.menu.worldOneName}
              </span>
            </div>
            <div
              className="xp-track"
              role="progressbar"
              aria-label={t.menu.levelTrackAria}
              aria-valuemin={0}
              aria-valuemax={Math.max(1, level.required)}
              aria-valuenow={level.intoLevel}
              data-testid="xp-track"
            >
              <i style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </div>
            <div className="xp-meta">
              <span data-testid="xp-value">
                {t.menu.xpLabel(level.intoLevel, Math.max(0, level.required))}
              </span>
              <span data-testid="coin-balance">
                <Icon name="coin" size={11} /> {t.menu.coinShort(progress.coins)}
              </span>
            </div>
            <p className="level-note" data-testid="level-note">
              {level.level >= WORLD_TWO_LEVEL
                ? t.menu.worldTwoUnlocked
                : t.menu.nextUnlock(WORLD_TWO_LEVEL)}
            </p>
            <ol className="level-track" aria-label={t.menu.levelTrackAria}>
              {Array.from({ length: 10 }, (_, index) => {
                const base = Math.max(10, Math.floor(level.level / 10) * 10);
                const milestone = base + index * 10;
                const reached = level.level >= milestone;
                const gate = milestone === WORLD_TWO_LEVEL;
                return (
                  <li
                    key={milestone}
                    className={`${reached ? "reached" : ""} ${gate ? "gate" : ""}`}
                  >
                    <i>{gate ? <Icon name="lock" size={8} /> : null}</i>
                    <span>{milestone}</span>
                  </li>
                );
              })}
            </ol>
            <p className="track-caption">{t.menu.milestoneEvery(10)}</p>
          </section>

          {level.world >= 2 && (
            <section
              className="world-banner"
              aria-labelledby="world-banner-title"
              data-testid="world-two-banner"
            >
              <Icon name="flag" size={18} />
              <div>
                <h2 id="world-banner-title">{t.menu.worldTwoBanner}</h2>
                <p>{t.menu.worldTwoBannerBody}</p>
              </div>
            </section>
          )}

          <section className="stats-section" aria-labelledby="stats-title">
            <div className="section-heading">
              <Icon name="trophy" size={17} />
              <h2 id="stats-title">{t.menu.statsTitle}</h2>
            </div>
            <dl className="stats-grid">
              <div>
                <dt>{t.menu.statRuns}</dt>
                <dd>{progress.stats.runs}</dd>
              </div>
              <div>
                <dt>{t.menu.statApples}</dt>
                <dd>{progress.stats.apples}</dd>
              </div>
              <div>
                <dt>{t.menu.statBest}</dt>
                <dd>{formatScore(progress.stats.bestScore)}</dd>
              </div>
              <div>
                <dt>{t.menu.statGolden}</dt>
                <dd>{progress.stats.goldenApples}</dd>
              </div>
              <div>
                <dt>{t.menu.statNightmare}</dt>
                <dd>
                  {progress.stats.nightmareRuns}
                  {progress.stats.bestNightmareScore > 0
                    ? ` · ${formatScore(progress.stats.bestNightmareScore)}`
                    : ""}
                </dd>
              </div>
            </dl>
            <p className="career-unlock-note">
              {level.level >= WORLD_TWO_LEVEL
                ? t.menu.worldTwoUnlocked
                : t.menu.worldTwoLocked(WORLD_TWO_LEVEL)}
            </p>
          </section>

          <section
            className="difficulty-section compact-difficulty"
            aria-labelledby="level-difficulty-title"
          >
            <div className="section-heading">
              <Icon name="sliders" size={15} />
              <h2 id="level-difficulty-title">{t.side.difficultyTitle}</h2>
            </div>
            <ModeList modes={modes} mode={mode} onMode={handlers.onMode} />
          </section>

          <section
            className="local-board-section"
            aria-labelledby="leaderboard-title"
          >
            <div className="section-heading board-heading">
              <Icon name="trophy" size={19} />
              <h2 id="leaderboard-title">{t.side.leaderboardTitle}</h2>
              <span className="local-badge">{t.side.localBadge}</span>
            </div>
            <p className="board-caption">
              {scores.length
                ? t.side.savedRunsCaption(scores.length)
                : t.side.emptyRunsCaption}
            </p>
            <table className="side-board" data-testid="side-leaderboard">
              <caption className="sr-only">{t.side.topFiveCaption}</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t.side.colMode}</th>
                  <th scope="col">{t.side.colScore}</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }, (_, index) => {
                  const entry = top[index];
                  const custom = entry ? isCustomRules(entry.rules) : false;
                  return (
                    <tr
                      key={entry?.id ?? index}
                      className={`${entry ? "has-entry" : "empty-entry"} ${
                        entry && entry.id === latestId ? "latest-entry" : ""
                      }`}
                    >
                      <td>
                        <span className={`board-rank board-rank-${index + 1}`}>
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </td>
                      <td>
                        {entry ? (
                          <>
                            <span
                              className={`board-mode board-mode-${entry.mode}`}
                            >
                              {t.modes[entry.mode].label}
                            </span>
                            {custom && (
                              <span
                                className="side-custom-dot"
                                title={`${t.side.customRulesPrefix}: ${describeRuleChanges(entry.rules)}`}
                                aria-label={t.side.customRulesAria}
                              >
                                *
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="board-empty">---</span>
                        )}
                      </td>
                      <td className="board-score">
                        {entry ? (
                          formatScore(entry.score)
                        ) : (
                          <span className="board-empty board-dashes">-----</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="local-board-footer">
              <span className="local-save-note">
                <Icon name="disk" size={12} />
                {t.side.privateNote}
              </span>
              <button
                type="button"
                className="board-open"
                onClick={handlers.onOpenScores}
                aria-label={t.side.viewAllAria}
              >
                {t.side.viewAll}
                <Icon name="right" size={13} />
              </button>
            </div>
          </section>

          <section
            className="run-guide-section compact-guide"
            aria-labelledby="run-guide-title"
          >
            <div className="section-heading">
              <Icon name="apple" size={17} />
              <h2 id="run-guide-title">{t.side.goldenBiteTitle}</h2>
              <span
                className={`guide-state guide-${phase}`}
                data-testid="golden-countdown"
              >
                {untilGolden === 1 ? t.side.nextOne : t.side.inCount(untilGolden)}
              </span>
            </div>
            <div
              className="golden-pips"
              role="progressbar"
              aria-label={t.side.progressAria}
              aria-valuemin={0}
              aria-valuemax={goldenEvery}
              aria-valuenow={progressBites}
              data-testid="golden-pips"
            >
              {Array.from({ length: visiblePips }, (_, index) => {
                const scaledProgress =
                  goldenEvery <= 14
                    ? progressBites
                    : Math.round((progressBites / goldenEvery) * visiblePips);
                return (
                  <i
                    key={index}
                    className={
                      index < scaledProgress
                        ? "filled"
                        : index === visiblePips - 1
                          ? "golden"
                          : undefined
                    }
                  />
                );
              })}
            </div>
            <div className="run-mini-stats">
              <span>
                {t.side.statApples} <b>{String(apples).padStart(2, "0")}</b>
              </span>
              <span>
                {t.side.statLength} <b>{String(length).padStart(2, "0")}</b>
              </span>
              <span>
                {t.side.statPace} <b>{pace}/s</b>
              </span>
              <span title={t.side.statMoneyTitle}>
                {t.side.statMoney}{" "}
                <b data-testid="rules-money-live">{modeMoney(rules, mode)}</b>
              </span>
              <span title={t.side.statFragmentsTitle}>
                {t.side.statFragments}{" "}
                <b>
                  {String(Math.max(0, length - rules.minimumLength)).padStart(
                    2,
                    "0",
                  )}
                </b>
              </span>
            </div>
            <p
              className="guide-note"
              data-testid="rules-status"
              title={t.side.guideSummary(
                modeMoney(rules, mode),
                rules,
                (rules.wallGraceMs / 1000).toFixed(2),
              )}
            >
              {t.side.guideSummary(
                modeMoney(rules, mode),
                rules,
                (rules.wallGraceMs / 1000).toFixed(2),
              )}
            </p>
          </section>
        </div>
      )}

      {tab === "shop" && (
        <div
          role="tabpanel"
          id="menu-panel-shop"
          aria-labelledby="menu-tab-shop"
          className="menu-panel"
          data-testid="menu-panel-shop"
        >
          <section className="shop-section" aria-labelledby="shop-title">
            <div className="section-heading">
              <Icon name="coin" size={17} />
              <h2 id="shop-title">{t.menu.shopTitle}</h2>
              <span className="coin-chip" data-testid="shop-coins">
                <Icon name="coin" size={11} />
                {progress.coins}
              </span>
            </div>
            <p className="shop-sub">{t.menu.shopSubtitle}</p>
            <h3 className="shop-group-title">{t.menu.shopSkins}</h3>
            <ul className="shop-list" data-testid="shop-skins">
              {SKINS.map((skin) => {
                const owned = progress.ownedSkins.includes(skin.id);
                const equipped = progress.equippedSkin === skin.id;
                const affordable = progress.coins >= skin.price;
                return (
                  <li
                    key={skin.id}
                    className={`shop-row ${owned ? "owned" : ""} ${equipped ? "equipped" : ""}`}
                    data-testid={`shop-skin-${skin.id}`}
                  >
                    <span
                      className="shop-swatch"
                      style={{ background: skin.color }}
                      aria-hidden="true"
                    />
                    <span className="shop-copy">
                      <strong>{skinName(t, skin.id)}</strong>
                      <small>
                        {t.menu.skinNotes[skin.style] ?? skin.style}
                      </small>
                    </span>
                    {owned ? (
                      <span className="shop-owned">
                        {equipped ? t.menu.equipped : t.menu.owned}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`shop-buy ${affordable ? "" : "too-poor"}`}
                        aria-label={t.menu.buyAria(skinName(t, skin.id), skin.price)}
                        data-testid={`shop-buy-skin-${skin.id}`}
                        aria-disabled={!affordable}
                        onClick={() => handlers.onBuy("skin", skin.id)}
                      >
                        <Icon name="coin" size={9} />
                        {skin.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            <h3 className="shop-group-title">{t.menu.shopBackgrounds}</h3>
            <ul className="shop-list shop-grid" data-testid="shop-backgrounds">
              {BACKGROUNDS.filter((bg) => backgroundAvailable(bg, month)).map((bg) => {
                const owned = progress.ownedBackgrounds.includes(bg.id);
                const equipped = progress.equippedBackground === bg.id;
                const affordable = progress.coins >= bg.price;
                return (
                  <li
                    key={bg.id}
                    className={`shop-tile tile-${bg.id} ${owned ? "owned" : ""} ${equipped ? "equipped" : ""}`}
                    data-testid={`shop-bg-${bg.id}`}
                  >
                    <span className={`mini-field mini-${bg.id}`} aria-hidden="true" />
                    <strong>{backgroundName(t, bg.id)}</strong>
                    {owned ? (
                      <span className="shop-owned">
                        {equipped ? t.menu.equipped : t.menu.owned}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`shop-buy ${affordable ? "" : "too-poor"}`}
                        aria-label={t.menu.buyAria(
                          backgroundName(t, bg.id),
                          bg.price,
                        )}
                        data-testid={`shop-buy-bg-${bg.id}`}
                        aria-disabled={!affordable}
                        onClick={() => handlers.onBuy("background", bg.id)}
                      >
                        <Icon name="coin" size={9} />
                        {bg.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            <h3 className="shop-group-title">{t.menu.shopAccessories}</h3>
            <ul className="shop-list shop-grid" data-testid="shop-accessories">
              {ACCESSORIES.filter((item) => !item.starter).map((item) => {
                const owned = progress.ownedAccessories.includes(item.id);
                const equipped = progress.equippedAccessory === item.id;
                const affordable = progress.coins >= item.price;
                return (
                  <li
                    key={item.id}
                    className={`shop-tile ${owned ? "owned" : ""} ${equipped ? "equipped" : ""}`}
                    data-testid={`shop-accessory-${item.id}`}
                  >
                    <span
                      className="accessory-preview"
                      aria-hidden="true"
                      style={{
                        background: item.color,
                        boxShadow: `inset 0 0 0 1px #00000055`,
                      }}
                    />
                    <strong>
                      {t.menu.accessoryNames[item.id] ?? item.id}
                    </strong>
                    {owned ? (
                      equipped ? (
                        <span className="shop-owned">{t.menu.equipped}</span>
                      ) : (
                        <button
                          type="button"
                          className="shop-equip"
                          data-testid={`shop-equip-accessory-${item.id}`}
                          onClick={() =>
                            handlers.onEquipAccessory(item.id as AccessoryId)
                          }
                        >
                          {t.menu.equipAction}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className={`shop-buy ${affordable ? "" : "too-poor"}`}
                        aria-label={t.menu.buyAria(
                          t.menu.accessoryNames[item.id] ?? item.id,
                          item.price,
                        )}
                        data-testid={`shop-buy-accessory-${item.id}`}
                        aria-disabled={!affordable}
                        onClick={() =>
                          handlers.onBuy("accessory", item.id)
                        }
                      >
                        <Icon name="coin" size={9} />
                        {item.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            <h3 className="shop-group-title">{t.menu.shopCharms}</h3>
            <p className="shop-group-note">{t.menu.charmSlot}</p>
            <ul className="shop-list" data-testid="shop-charms">
              {CHARMS.filter((item) => !item.starter).map((item) => {
                const owned = progress.ownedCharms.includes(item.id);
                const equipped = progress.equippedCharm === item.id;
                const affordable = progress.coins >= item.price;
                return (
                  <li
                    key={item.id}
                    className={`charm-row ${owned ? "owned" : ""} ${equipped ? "equipped" : ""}`}
                    data-testid={`shop-charm-${item.id}`}
                  >
                    <div className="charm-text">
                      <strong>{t.menu.charmNames[item.id] ?? item.id}</strong>
                      <span>
                        {t.menu.charmEffectNames[item.effect] ?? item.effect}
                      </span>
                    </div>
                    {owned ? (
                      equipped ? (
                        <span className="shop-owned">{t.menu.equipped}</span>
                      ) : (
                        <button
                          type="button"
                          className="shop-equip"
                          data-testid={`shop-equip-charm-${item.id}`}
                          onClick={() =>
                            handlers.onEquipCharm(item.id as CharmId)
                          }
                        >
                          {t.menu.equipAction}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className={`shop-buy ${affordable ? "" : "too-poor"}`}
                        aria-label={t.menu.buyAria(
                          t.menu.charmNames[item.id] ?? item.id,
                          item.price,
                        )}
                        data-testid={`shop-buy-charm-${item.id}`}
                        aria-disabled={!affordable}
                        onClick={() => handlers.onBuy("charm", item.id)}
                      >
                        <Icon name="coin" size={9} />
                        {item.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            <h3 className="shop-group-title">{t.menu.shopPowerUps}</h3>
            <ul className="shop-list" data-testid="shop-powerups">
              {POWER_UPS.map((power) => {
                const owned = progress.ownedPowerUps.includes(power.id);
                const affordable = progress.coins >= power.price;
                return (
                  <li
                    key={power.id}
                    className={`shop-row power-row ${owned ? "owned" : ""}`}
                    data-testid={`shop-power-${power.id}`}
                  >
                    <span
                      className={`power-glyph glyph-${power.id}`}
                      aria-hidden="true"
                    >
                      <Icon
                        name={
                          power.id === "extraGrace"
                            ? "heart"
                            : power.id === "headStart"
                              ? "play"
                              : "apple"
                        }
                        size={13}
                      />
                    </span>
                    <span className="shop-copy">
                      <strong>{powerName(t, power.id)}</strong>
                      <small>{powerNote(t, power.id)}</small>
                    </span>
                    {owned ? (
                      <span className="shop-owned">{t.menu.owned}</span>
                    ) : (
                      <button
                        type="button"
                        className={`shop-buy ${affordable ? "" : "too-poor"}`}
                        aria-label={t.menu.buyAria(
                          powerName(t, power.id),
                          power.price,
                        )}
                        data-testid={`shop-buy-power-${power.id}`}
                        aria-disabled={!affordable}
                        onClick={() => handlers.onBuy("powerUp", power.id)}
                      >
                        <Icon name="coin" size={9} />
                        {power.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <h3 className="shop-group-title">{t.menu.shopAuras}</h3>
            <ul className="shop-list shop-grid" data-testid="shop-auras">
              {AURAS.map((aura) => {
                const owned = (progress.ownedAuras ?? ["none"]).includes(aura.id);
                const equipped = progress.equippedAura === aura.id;
                const affordable = progress.coins >= aura.price;
                return (
                  <li
                    key={aura.id}
                    className={`shop-tile aura-tile ${owned ? "owned" : ""} ${equipped ? "equipped" : ""}`}
                    data-testid={`shop-aura-${aura.id}`}
                  >
                    <span
                      className={`aura-preview ${aura.id === "none" ? "aura-preview-none" : ""}`}
                      style={{ ["--aura-in" as string]: aura.colors[0], ["--aura-out" as string]: aura.colors[1] }}
                      aria-hidden="true"
                    >
                      <i />
                    </span>
                    <strong>{auraName(t, aura.id)}</strong>
                    {owned ? (
                      <span className="shop-owned">
                        {equipped ? t.menu.equipped : t.menu.owned}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`shop-buy ${affordable ? "" : "too-poor"}`}
                        aria-label={t.menu.buyAria(auraName(t, aura.id), aura.price)}
                        data-testid={`shop-buy-aura-${aura.id}`}
                        aria-disabled={!affordable}
                        onClick={() => handlers.onBuy("aura", aura.id)}
                      >
                        <Icon name="coin" size={9} />
                        {aura.price}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="shop-hint">{t.menu.notEnoughCoins}</p>
          </section>
        </div>
      )}

      {tab === "closet" && (
        <div
          role="tabpanel"
          id="menu-panel-closet"
          aria-labelledby="menu-tab-closet"
          className="menu-panel"
          data-testid="menu-panel-closet"
        >
          <section className="closet-section" aria-labelledby="closet-title">
            <div className="section-heading">
              <Icon name="palette" size={17} />
              <h2 id="closet-title">{t.menu.closetTitle}</h2>
            </div>
            <p className="shop-sub">{t.menu.closetSubtitle}</p>

            <fieldset className="closet-group">
              <legend>{t.menu.closetSkinLegend}</legend>
              <div className="skin-grid" data-testid="closet-skins">
                {SKINS.map((skin) => {
                  const owned = progress.ownedSkins.includes(skin.id);
                  const selected = progress.equippedSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      className={`skin-card ${selected ? "selected" : ""} ${owned ? "" : "locked"}`}
                      disabled={!owned}
                      aria-pressed={selected}
                      aria-label={
                        owned
                          ? t.menu.equipAria(skinName(t, skin.id))
                          : `${skinName(t, skin.id)} — ${t.menu.lockedSkin}`
                      }
                      data-testid={`closet-skin-${skin.id}`}
                      onClick={() => handlers.onEquipSkin(skin.id, skin.color)}
                    >
                      <span
                        className={`skin-preview style-${skin.style}`}
                        style={{ background: skin.color }}
                        aria-hidden="true"
                      >
                        <i />
                        <b />
                      </span>
                      <span className="skin-name">{skinName(t, skin.id)}</span>
                      {!owned && (
                        <span className="skin-lock" aria-hidden="true">
                          <Icon name="lock" size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="color-swatches" role="group" aria-label={t.side.presetsAria}>
                {SNAKE_COLOR_PRESETS.map((preset) => {
                  const selected = preset.hex === snakeColor;
                  // A colour is earned with its skin; an unowned one is shown
                  // locked rather than silently free.
                  const owned = ownsSkinColor(progress, preset.hex);
                  const localizedName = t.colors[preset.id as keyof typeof t.colors];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`snake-swatch swatch-${preset.id} ${selected ? "selected" : ""} ${owned ? "" : "locked"}`}
                      aria-pressed={selected}
                      aria-disabled={!owned}
                      aria-label={
                        owned
                          ? t.side.swatchAria(localizedName)
                          : `${localizedName} — buy this skin`
                      }
                      title={owned ? localizedName : `${localizedName} — locked`}
                      data-testid={`snake-color-${preset.id}`}
                      data-locked={owned ? "false" : "true"}
                      onClick={() => owned && handlers.onSnakeColor(preset.hex)}
                    >
                      {selected && <Icon name="check" size={10} />}
                      {!owned && <Icon name="lock" size={9} />}
                      <span className="sr-only">{localizedName}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="color-reset"
                  aria-label={t.side.resetAria}
                  title={t.side.resetTitle}
                  data-testid="snake-color-reset"
                  onClick={() => {
                    handlers.onSnakeColor(DEFAULT_SNAKE_COLOR);
                    handlers.onEquipSkin(SKINS[0].id, SKINS[0].color);
                  }}
                >
                  <Icon name="restart" size={11} />
                  {t.side.resetLabel}
                </button>
              </div>
              {customColorUnlocked(progress) ? (
              <div className={`color-custom-row ${snakeColor !== activeSkin.color ? "custom-active" : ""}`}>
                <label className="color-well-label">
                  <input
                    type="color"
                    className="snake-color-input"
                    value={snakeColor}
                    aria-label={t.side.customColorAria}
                    title={t.side.customColorTitle}
                    data-testid="snake-color-custom"
                    autoComplete="off"
                    onChange={(event) =>
                      handlers.onSnakeColor(event.currentTarget.value)
                    }
                    onInput={(event) =>
                      handlers.onSnakeColor(event.currentTarget.value)
                    }
                  />
                  <span className="custom-label">{t.side.customLabel}</span>
                </label>
              </div>
              ) : (
              <button
                type="button"
                className="custom-color-buy"
                data-testid="snake-color-unlock"
                onClick={() => handlers.onBuy("customColor", "customColor")}
              >
                <Icon name="lock" size={11} />
                Any colour — {CUSTOM_COLOR_PRICE} coins
              </button>
              )}
            </fieldset>

            <fieldset className="closet-group">
              <legend>{t.menu.closetBackgroundLegend}</legend>
              <div className="bg-grid" data-testid="closet-backgrounds">
                {BACKGROUNDS.filter((bg) => backgroundAvailable(bg, month)).map((bg) => {
                  const owned = progress.ownedBackgrounds.includes(bg.id);
                  const selected = progress.equippedBackground === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      className={`bg-card ${selected ? "selected" : ""} ${owned ? "" : "locked"}`}
                      disabled={!owned}
                      aria-pressed={selected}
                      aria-label={
                        owned
                          ? t.menu.equipAria(backgroundName(t, bg.id))
                          : `${backgroundName(t, bg.id)} — ${t.menu.lockedBackground}`
                      }
                      data-testid={`closet-bg-${bg.id}`}
                      onClick={() => handlers.onEquipBackground(bg.id)}
                    >
                      <span
                        className={`mini-field mini-${bg.id}`}
                        aria-hidden="true"
                      />
                      <span>{backgroundName(t, bg.id)}</span>
                      {!owned && (
                        <i className="skin-lock" aria-hidden="true">
                          <Icon name="lock" size={10} />
                        </i>
                      )}
                    </button>
                  );
                })}
              </div>

              {/*
                Own pictures. Free and unlimited to try, because the presets are
                already the thing worth earning — charging here would only make
                the feature feel like a trap. The picture stays on this device;
                the note under the button says so rather than surprising anyone
                who signs in on a second device.
              */}
              <div className="bg-upload" data-testid="bg-upload">
                <div className="bg-upload-head">
                  <strong>{t.menu.uploadBackgroundTitle}</strong>
                  <p>{t.menu.uploadBackgroundBody}</p>
                </div>
                <div className="bg-upload-actions">
                  <label className="bg-upload-button">
                    <input
                      type="file"
                      accept={CUSTOM_BACKGROUND_ACCEPT}
                      data-testid="bg-upload-input"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        // Reset so choosing the same file twice still fires.
                        event.currentTarget.value = "";
                        if (file) handlers.onUploadBackground(file);
                      }}
                    />
                    <Icon name="image" size={14} />
                    {t.menu.uploadBackgroundCta}
                  </label>
                  {customBackground && (
                    <>
                      <button
                        type="button"
                        className={`bg-card bg-custom ${customBackgroundActive ? "selected" : ""}`}
                        aria-pressed={customBackgroundActive}
                        aria-label={t.menu.equipAria(t.menu.uploadBackgroundTitle)}
                        data-testid="closet-bg-custom"
                        onClick={handlers.onEquipCustomBackground}
                      >
                        <span
                          className="mini-field mini-custom"
                          aria-hidden="true"
                          style={{ backgroundImage: `url(${customBackground.dataUrl})` }}
                        />
                        <span>{t.menu.customBackgroundLabel}</span>
                      </button>
                      <button
                        type="button"
                        className="bg-upload-remove"
                        data-testid="bg-upload-remove"
                        onClick={handlers.onRemoveCustomBackground}
                      >
                        <Icon name="trash" size={13} />
                        {t.menu.removeBackground}
                      </button>
                    </>
                  )}
                </div>
                {uploadNotice && (
                  <p className="bg-upload-notice" role="status" data-testid="bg-upload-notice">
                    {uploadNotice}
                  </p>
                )}
              </div>
            </fieldset>

            <fieldset className="closet-group">
              <legend>{t.menu.closetAuraLegend}</legend>
              <div className="aura-grid" data-testid="closet-auras">
                {AURAS.map((aura) => {
                  const owned = (progress.ownedAuras ?? ["none"]).includes(aura.id);
                  const selected = progress.equippedAura === aura.id;
                  return (
                    <button
                      key={aura.id}
                      type="button"
                      className={`aura-card ${selected ? "selected" : ""} ${owned ? "" : "locked"}`}
                      disabled={!owned}
                      aria-pressed={selected}
                      aria-label={
                        owned
                          ? t.menu.equipAria(auraName(t, aura.id))
                          : `${auraName(t, aura.id)} — ${t.menu.lockedAura}`
                      }
                      data-testid={`closet-aura-${aura.id}`}
                      onClick={() => handlers.onEquipAura(aura.id)}
                    >
                      <span
                        className={`aura-preview ${aura.id === "none" ? "aura-preview-none" : ""}`}
                        style={{ ["--aura-in" as string]: aura.colors[0], ["--aura-out" as string]: aura.colors[1] }}
                        aria-hidden="true"
                      >
                        <i />
                      </span>
                      <span>{auraName(t, aura.id)}</span>
                      {!owned && (
                        <i className="skin-lock" aria-hidden="true">
                          <Icon name="lock" size={10} />
                        </i>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="closet-group">
              <legend>
                {t.menu.closetPowerLegend}
                <span className="slot-count">
                  {t.menu.powerUpSlots(
                    progress.equippedPowerUps.length,
                    MAX_EQUIPPED_POWER_UPS,
                  )}
                </span>
              </legend>
              <div className="power-grid" data-testid="closet-powerups">
                {POWER_UPS.map((power) => {
                  const owned = progress.ownedPowerUps.includes(power.id);
                  const selected = progress.equippedPowerUps.includes(power.id);
                  return (
                    <button
                      key={power.id}
                      type="button"
                      className={`power-card ${selected ? "selected" : ""} ${owned ? "" : "locked"}`}
                      disabled={!owned}
                      aria-pressed={selected}
                      data-testid={`closet-power-${power.id}`}
                      onClick={() => handlers.onTogglePowerUp(power.id)}
                    >
                      <Icon
                        name={
                          power.id === "extraGrace"
                            ? "heart"
                            : power.id === "headStart"
                              ? "play"
                              : "apple"
                        }
                        size={14}
                      />
                      <strong>{powerName(t, power.id)}</strong>
                      <small>{powerNote(t, power.id)}</small>
                      {!owned && (
                        <i className="skin-lock" aria-hidden="true">
                          <Icon name="lock" size={10} />
                        </i>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <section
              className="achievements-section"
              aria-labelledby="achievements-title"
            >
              <div className="section-heading">
                <Icon name="trophy" size={16} />
                <h2 id="achievements-title">{t.menu.achievementsTitle}</h2>
                <span className="achievement-count" data-testid="achievement-count">
                  {t.menu.achievementsProgress(
                    ACHIEVEMENTS.filter((item) =>
                      progress.unlockedAchievements.includes(item.id),
                    ).length,
                    ACHIEVEMENTS.length,
                  )}
                </span>
              </div>
              <ul className="achievement-grid" data-testid="achievements">
                {ACHIEVEMENTS.map((item) => {
                  const unlocked = progress.unlockedAchievements.includes(item.id);
                  return (
                    <li
                      key={item.id}
                      className={`achievement ${unlocked ? "unlocked" : ""}`}
                      data-testid={`achievement-${item.id}`}
                      data-unlocked={unlocked ? "true" : "false"}
                    >
                      <span className="achievement-mark" aria-hidden="true">
                        <Icon name={unlocked ? "check" : "lock"} size={11} />
                      </span>
                      <span className="achievement-copy">
                        <strong>
                          {t.menu.achievementNames[item.id as AchievementId] ??
                            item.id}
                        </strong>
                        <small>
                          {t.menu.achievementNotes[item.id as AchievementId] ?? ""}
                        </small>
                      </span>
                      <em>{t.menu.achievementReward(item.reward)}</em>
                    </li>
                  );
                })}
              </ul>
            </section>
          </section>
        </div>
      )}

      {tab === "settings" && (
        <div
          role="tabpanel"
          id="menu-panel-settings"
          aria-labelledby="menu-tab-settings"
          className="menu-panel"
          data-testid="menu-panel-settings"
        >
          <div
            className="settings-subtabs"
            role="tablist"
            aria-label="Settings sections"
            data-testid="settings-subtabs"
          >
            {SETTINGS_SECTIONS.filter(
              (id) => id !== "admin" || isAdmin,
            ).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={section === id}
                className={`settings-subtab ${section === id ? "active" : ""}`}
                data-testid={`settings-subtab-${id}`}
                onClick={() => setSettingsSection(id)}
              >
                {t.menu.settingsSections[id]}
              </button>
            ))}
          </div>

          {section === "play" && (
          <section className="difficulty-section" aria-labelledby="difficulty-title">
            <div className="section-heading">
              <Icon name="sliders" size={17} />
              <h2 id="difficulty-title">{t.side.difficultyTitle}</h2>
            </div>
            <ModeList modes={modes} mode={mode} onMode={handlers.onMode} />
          </section>
          )}

          {section === "play" && (
          <section className="settings-section" aria-labelledby="display-title">
            <div className="section-heading">
              <Icon name="expand" size={17} />
              <h2 id="display-title">{t.menu.displayTitle}</h2>
            </div>
            {/*
              Three sizes, not a slider. A slider makes the player hunt for a
              width that looks right; three named choices each describe a layout
              outright, and the hint under each says what changes.
            */}
            <div
              className="display-sizes"
              role="radiogroup"
              aria-label={t.menu.displayTitle}
              data-testid="display-sizes"
            >
              {DISPLAY_SIZES.map((size) => {
                const selected = displaySize === size;
                const label =
                  size === "compact"
                    ? t.menu.displayCompact
                    : size === "wide"
                      ? t.menu.displayWide
                      : t.menu.displayFull;
                const hint =
                  size === "compact"
                    ? t.menu.displayCompactHint
                    : size === "wide"
                      ? t.menu.displayWideHint
                      : t.menu.displayFullHint;
                return (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`display-size ${selected ? "selected" : ""}`}
                    data-testid={`display-size-${size}`}
                    onClick={() => handlers.onDisplaySize(size)}
                  >
                    <span className={`display-size-glyph glyph-${size}`} aria-hidden="true" />
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </button>
                );
              })}
            </div>
            <p className="display-note">{t.menu.displayBody}</p>
          </section>
          )}

          {section === "audio" && (
          <section className="settings-section" aria-labelledby="settings-title">
            <div className="section-heading">
              <Icon name="sliders" size={17} />
              <h2 id="settings-title">{t.menu.settingsTitle}</h2>
            </div>
            <div className="settings-group">
              <span className="settings-label">{t.menu.settingsAudio}</span>
              <div className="settings-controls">
                <button
                  type="button"
                  className="settings-toggle"
                  aria-pressed={sound}
                  onClick={handlers.onSound}
                >
                  <Icon name={sound ? "sound" : "mute"} size={13} />
                  {sound ? t.sound.on : t.sound.off}
                </button>
                <button
                  type="button"
                  className="settings-toggle"
                  aria-pressed={music}
                  onClick={handlers.onMusic}
                >
                  <Icon name="music" size={13} />
                  {music ? t.music.on : t.music.off}
                </button>
              </div>
            </div>
            <div className="settings-group">
              <span className="settings-label">{t.menu.settingsLook}</span>
              <div className="settings-controls">
                <button
                  type="button"
                  className="settings-toggle"
                  aria-pressed={theme === "light"}
                  onClick={handlers.onTheme}
                >
                  <Icon name="palette" size={13} />
                  {theme === "dark" ? t.theme.darkMode : t.theme.lightMode}
                </button>
                <button
                  type="button"
                  className="settings-toggle"
                  onClick={handlers.onRules}
                >
                  <Icon name="sliders" size={13} />
                  {t.rulesButton.label}
                </button>
              </div>
            </div>
            <div className="settings-group">
              <span className="settings-label">{t.menu.settingsLanguage}</span>
              <div className="settings-controls">
                <button
                  type="button"
                  className="settings-toggle"
                  onClick={handlers.onLanguage}
                >
                  <Icon name="globe" size={13} />
                  {t.language.label}
                </button>
              </div>
            </div>
          </section>
          )}

          {section === "admin" && (
            <section
              className="settings-section"
              aria-label={t.menu.settingsSections.admin}
            >
              <button
                type="button"
                className="settings-toggle"
                style={{ width: "100%", justifyContent: "center" }}
                data-testid="admin-toggle"
                aria-pressed={showAdmin}
                onClick={handlers.onToggleAdmin}
              >
                <Icon name="lock" size={12} />
                {showAdmin ? "Hide admin panel" : "Open admin panel"}
              </button>
              {showAdmin && adminSlot}
              <p className="settings-hint">
                Rules, god mode, and chat moderation. Changes are checked by the
                server, not this screen.
              </p>
            </section>
          )}

          {section === "account" && (
          <section className="settings-section" aria-label="Account">
            <AccountPanel
              email={accountEmail}
              status={accountStatus}
              message={accountMessage}
              onSignIn={handlers.onSignIn}
              onSignOut={handlers.onSignOut}
            />
            <div
              className={`nightmare-card ${progress.nightmareUnlocked ? "unlocked" : "sealed"}`}
              data-testid="nightmare-card"
            >
              <div className="nightmare-head">
                <Icon name={progress.nightmareUnlocked ? "alien" : "lock"} size={15} />
                <strong>
                  {progress.nightmareUnlocked
                    ? t.menu.nightmareSecret
                    : t.menu.nightmareLocked}
                </strong>
                {progress.nightmareUnlocked && (
                  <button
                    type="button"
                    className="nightmare-switch"
                    aria-pressed={progress.nightmareEnabled}
                    data-testid="nightmare-toggle"
                    onClick={() => handlers.onToggleNightmare(!progress.nightmareEnabled)}
                  >
                    {progress.nightmareEnabled
                      ? t.menu.nightmareOn
                      : t.menu.nightmareOff}
                  </button>
                )}
              </div>
              <p>
                {progress.nightmareUnlocked
                  ? `${t.menu.nightmareSpeed} · ${t.menu.nightmareTrail}`
                  : t.menu.nightmareHint}
              </p>
            </div>
          </section>
          )}

          {section === "play" && (
          <section className="danger-section" aria-labelledby="danger-title">
            <div className="section-heading">
              <Icon name="restart" size={16} />
              <h2 id="danger-title">{t.menu.resetProgress}</h2>
            </div>
            <ResetProgress
              label={t.menu.resetProgress}
              aria={t.menu.resetProgressAria}
              confirmLabel={t.menu.resetConfirm}
              cancelLabel={t.menu.resetCancel}
              onReset={handlers.onResetProgress}
            />
          </section>
          )}
        </div>
      )}
    </aside>
  );
}

/** Two-step reset so a stray tap cannot erase a career. */
function ResetProgress({
  label,
  aria,
  confirmLabel,
  cancelLabel,
  onReset,
}: {
  label: string;
  aria: string;
  confirmLabel: string;
  cancelLabel: string;
  onReset: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  if (!confirming)
    return (
      <button
        type="button"
        className="danger-button"
        aria-label={aria}
        data-testid="reset-progress"
        onClick={() => {
          setConfirming(true);
          timer.current = window.setTimeout(() => setConfirming(false), 6000);
        }}
      >
        <Icon name="restart" size={12} />
        {label}
      </button>
    );
  return (
    <div className="danger-confirm" role="group" aria-label={confirmLabel}>
      <span>{confirmLabel}</span>
      <button
        type="button"
        className="danger-button confirm"
        data-testid="reset-progress-confirm"
        onClick={() => {
          setConfirming(false);
          onReset();
        }}
      >
        {label}
      </button>
      <button
        type="button"
        className="text-action"
        data-testid="reset-progress-cancel"
        onClick={() => setConfirming(false)}
      >
        {cancelLabel}
      </button>
    </div>
  );
}

/** Exported so the app can render the same skin preview in the toast/score card. */
export function skinPreviewStyle(color: string) {
  return { background: color };
}

/** Convenience re-export for the level math used by the header. */
export { levelState, xpForLevel, skinName, backgroundName, powerName, auraName };
export type { AuraId, BackgroundId, PowerUpId, Progress };

/** Difficulty radio group, reused by Levels and Settings. */
function ModeList({
  modes,
  mode,
  onMode,
}: {
  modes: Mode[];
  mode: Mode;
  onMode: (mode: Mode) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="mode-list" role="radiogroup" aria-label={t.side.difficultyTitle}>
      {modes.map((key, index) => {
        const modeCopy = t.modes[key];
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={mode === key}
            tabIndex={mode === key ? 0 : -1}
            className={`mode-option ${mode === key ? "selected" : ""}`}
            aria-label={t.side.difficultyOptionAria(modeCopy.label)}
            data-testid={`mode-${key}`}
            onClick={() => onMode(key)}
            onKeyDown={(event) => {
              if (
                ![
                  "ArrowDown",
                  "ArrowRight",
                  "ArrowUp",
                  "ArrowLeft",
                  "Home",
                  "End",
                ].includes(event.key)
              )
                return;
              event.preventDefault();
              event.stopPropagation();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? modes.length - 1
                    : (index +
                        (event.key === "ArrowDown" ||
                        event.key === "ArrowRight"
                          ? 1
                          : modes.length - 1)) %
                      modes.length;
              onMode(modes[next]);
              (
                event.currentTarget.parentElement?.children[
                  next
                ] as HTMLButtonElement
              )?.focus();
            }}
          >
            <LevelBars level={index + 1} />
            <span className="mode-copy">
              <strong>{modeCopy.label}</strong>
              <span>{modeCopy.description}</span>
              <em
                className="mode-track-tag"
                title={t.side.trackTitle(modeCopy.track)}
                data-testid={`mode-track-${key}`}
              >
                <Icon name="music" size={9} />
                {modeCopy.track}
              </em>
            </span>
            <span className="radio-indicator" aria-hidden="true">
              <i />
            </span>
          </button>
        );
      })}
    </div>
  );
}
