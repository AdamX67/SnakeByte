import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useI18n, type ColorNameKey } from "../game/i18n";
import type { Mode } from "../game/engine";
import { formatScore } from "../game/storage";
import {
  canSendNow,
  MAX_MESSAGE_LENGTH,
  MAX_NICKNAME_LENGTH,
  MESSAGE_RATE_LIMIT_MS,
  SCORE_RATE_LIMIT_MS,
  type ChatMessage,
  type ScoreCard,
} from "../game/chat";
import { pruneChatRoom, sendChatMessage, type ChatStatus } from "../game/liveChat";
import { isLiveChatConfigured } from "../game/firebaseConfig";

export type ShareTarget = ScoreCard | null;

const STATUS_COPY = {
  live: "statusLive",
  connecting: "statusConnecting",
  error: "statusError",
  unconfigured: "statusUnconfigured",
} as const;

export function ChatPanel({
  collapsed,
  onToggleCollapsed,
  messages,
  status,
  nickname,
  onNickname,
  share,
  onShared,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  messages: ChatMessage[];
  status: ChatStatus;
  nickname: string;
  onNickname: (nickname: string) => void;
  share: ShareTarget;
  onShared: () => void;
}) {
  const { t } = useI18n();
  const [draftText, setDraftText] = useState("");
  const [editingNick, setEditingNick] = useState(!nickname);
  const [nickDraft, setNickDraft] = useState(nickname);
  const [notice, setNotice] = useState<
    "rateLimited" | "sendFailed" | "nicknameInvalid" | null
  >(null);
  const [now, setNow] = useState(() => Date.now());
  const [unread, setUnread] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const lastSentAt = useRef<{ text: number; score: number }>({ text: 0, score: 0 });
  const seenCount = useRef(messages.length);
  const pruned = useRef(false);

  const configured = isLiveChatConfigured();

  useEffect(() => {
    setNickDraft(nickname);
    if (nickname) setEditingNick(false);
  }, [nickname]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-scroll when the panel is open; count unread rows while collapsed.
  useEffect(() => {
    if (collapsed) {
      setUnread(Math.max(0, messages.length - seenCount.current));
      return;
    }
    seenCount.current = messages.length;
    setUnread(0);
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, collapsed]);

  // Opportunistically prune expired history once per session when connected.
  useEffect(() => {
    if (pruned.current || status.state !== "live" || !messages.length) return;
    pruned.current = true;
    void pruneChatRoom(messages);
  }, [messages, status.state]);

  const commitNickname = useCallback(() => {
    const clean = nickDraft.trim();
    if (!clean) {
      setNotice("nicknameInvalid");
      return;
    }
    setNotice(null);
    onNickname(clean);
    setEditingNick(false);
  }, [nickDraft, onNickname]);

  const submitText = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      const text = draftText.trim();
      if (!text) return;
      if (!nickname) {
        setNotice("nicknameInvalid");
        setEditingNick(true);
        return;
      }
      const stamp = Date.now();
      if (!canSendNow(lastSentAt.current.text, stamp, MESSAGE_RATE_LIMIT_MS)) {
        setNotice("rateLimited");
        return;
      }
      lastSentAt.current.text = stamp;
      setDraftText("");
      setNotice(null);
      const result = await sendChatMessage(
        { kind: "text", nick: nickname, text },
        { now: stamp },
      );
      if (!result.ok && (result.reason === "failed" || result.reason === "rate-limited"))
        setNotice(result.reason === "failed" ? "sendFailed" : "rateLimited");
    },
    [draftText, nickname],
  );

  const shareScore = useCallback(async () => {
    if (!nickname) {
      setEditingNick(true);
      setNotice("nicknameInvalid");
      return;
    }
    if (!share) return;
    const stamp = Date.now();
    if (!canSendNow(lastSentAt.current.score, stamp, SCORE_RATE_LIMIT_MS)) {
      setNotice("rateLimited");
      return;
    }
    lastSentAt.current.score = stamp;
    setNotice(null);
    const result = await sendChatMessage(
      { kind: "score", nick: nickname, card: share },
      { now: stamp },
    );
    if (result.ok) onShared();
    else if (result.reason === "failed") setNotice("sendFailed");
  }, [share, nickname, onShared]);

  const modeName = (mode: Mode) =>
    ({ easy: t.modes.easy.label, medium: t.modes.medium.label, hard: t.modes.hard.label })[
      mode
    ];

  const colorName = (id: string, fallback: string) =>
    fallback || t.colors[(id in t.colors ? id : "custom") as ColorNameKey];

  const timeLabel = (sentAt: number) => {
    const minutes = Math.floor(Math.max(0, now - sentAt) / 60_000);
    if (minutes < 1) return t.leaderboard.justNow;
    if (minutes < 60) return t.leaderboard.minutesAgo(minutes);
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? t.leaderboard.hoursAgo(hours) : t.leaderboard.daysAgo(Math.floor(hours / 24));
  };

  return (
    <section
      className={`chat-dock ${collapsed ? "chat-collapsed" : "chat-open"}`}
      aria-label={t.chat.panelAria}
      data-testid="chat-dock"
      data-state={status.state}
      data-configured={configured ? "true" : "false"}
    >
      <button
        type="button"
        className="chat-toggle"
        aria-expanded={!collapsed}
        aria-controls="live-chat-panel"
        aria-label={collapsed ? t.chat.expandAria : t.chat.collapseAria}
        data-testid="chat-toggle"
        onClick={onToggleCollapsed}
      >
        <Icon name="chat" size={15} />
        <span className="chat-toggle-label">{t.chat.button}</span>
        <span
          className={`chat-status chat-status-${status.state}`}
          data-testid="chat-status"
        >
          <i aria-hidden="true" />
          {t.chat[STATUS_COPY[status.state]]}
        </span>
        {unread > 0 && (
          <span className="chat-unread" data-testid="chat-unread">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
        <Icon name={collapsed ? "up" : "down"} size={12} className="chat-chevron" />
      </button>

      <div id="live-chat-panel" className="chat-body" hidden={collapsed}>
        <header className="chat-head">
          <div>
            <h2>{t.chat.title}</h2>
            <small>{t.chat.subtitle}</small>
          </div>
          {nickname && !editingNick ? (
            <div className="chat-identity">
              <span title={t.chat.nicknameLabel}>
                <Icon name="user" size={12} />
                {nickname}
              </span>
              <button
                type="button"
                className="text-action"
                onClick={() => setEditingNick(true)}
              >
                {t.chat.nicknameChange}
              </button>
            </div>
          ) : (
            <form
              className="chat-nick"
              onSubmit={(event) => {
                event.preventDefault();
                commitNickname();
              }}
            >
              <label className="sr-only" htmlFor="chat-nickname">
                {t.chat.nicknameLabel}
              </label>
              <input
                id="chat-nickname"
                className="chat-input chat-nick-input"
                type="text"
                inputMode="text"
                autoComplete="nickname"
                maxLength={MAX_NICKNAME_LENGTH}
                placeholder={t.chat.nicknamePlaceholder}
                value={nickDraft}
                data-testid="chat-nickname"
                onChange={(event) => {
                  setNickDraft(event.target.value);
                  setNotice(null);
                }}
              />
              <button type="submit" className="chat-mini-button">
                {t.chat.nicknameSave}
              </button>
            </form>
          )}
        </header>

        {!configured && (
          <div className="chat-empty chat-unconfigured" role="status">
            <strong>{t.chat.unconfiguredTitle}</strong>
            <p>{t.chat.unconfiguredBody}</p>
            <code>firebaseConfig.databaseURL</code>
          </div>
        )}

        <div
          className="chat-log"
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label={t.chat.title}
          data-testid="chat-log"
        >
          {messages.length === 0 ? (
            <div className="chat-empty">
              <Icon name="chat" size={20} />
              <strong>{t.chat.emptyTitle}</strong>
              <p>{t.chat.emptyBody}</p>
            </div>
          ) : (
            messages.map((message) => (
              <article
                key={message.id}
                className={`chat-message chat-message-${message.kind}`}
                data-testid="chat-message"
              >
                <div className="chat-message-meta">
                  <span className="chat-nick">{message.nick}</span>
                  <time dateTime={new Date(message.sentAt).toISOString()}>
                    {timeLabel(message.sentAt)}
                  </time>
                </div>
                {message.kind === "score" && message.card ? (
                  <div
                    className="chat-score-card"
                    style={{ ["--card-color" as string]: message.card.snakeColor }}
                    data-testid="chat-score-card"
                  >
                    <div className="chat-score-top">
                      <span className="chat-score-label">
                        <Icon name="trophy" size={12} />
                        {t.chat.scoreCardLabel(modeName(message.card.mode))}
                      </span>
                      {message.card.customRules && (
                        <span className="chat-score-custom">
                          {t.chat.scoreCardCustom}
                        </span>
                      )}
                    </div>
                    <div className="chat-score-value">
                      {formatScore(message.card.score)}
                      <span>{t.chat.scoreCardCoins}</span>
                    </div>
                    <div className="chat-score-foot">
                      <span
                        className="chat-score-swatch"
                        style={{ background: message.card.snakeColor }}
                        aria-hidden="true"
                      />
                      <span>{colorName(message.card.colorId, message.card.colorName)}</span>
                      <i />
                      <span>{t.chat.scoreCardApples(message.card.apples)}</span>
                    </div>
                  </div>
                ) : (
                  <p className="chat-text">{message.text}</p>
                )}
              </article>
            ))
          )}
        </div>

        <form className="chat-compose" onSubmit={submitText}>
          <label className="sr-only" htmlFor="chat-message">
            {t.chat.messageAria}
          </label>
          <input
            id="chat-message"
            className="chat-input"
            type="text"
            inputMode="text"
            autoComplete="off"
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder={t.chat.messagePlaceholder}
            value={draftText}
            data-testid="chat-input"
            disabled={!configured}
            onChange={(event) => {
              setDraftText(event.target.value);
              setNotice(null);
            }}
          />
          <button
            type="submit"
            className="chat-send"
            disabled={!configured || !draftText.trim()}
            aria-label={t.chat.send}
            title={t.chat.send}
          >
            <Icon name="send" size={14} />
          </button>
        </form>

        <div className="chat-actions">
          <button
            type="button"
            className="chat-share"
            onClick={() => void shareScore()}
            disabled={!configured || !share}
            title={share ? t.chat.shareScore : t.chat.shareScoreHint}
            data-testid="share-score"
          >
            <Icon name="trophy" size={13} />
            {t.chat.shareScore}
          </button>
          <span className="chat-privacy">
            <Icon name="lock" size={10} />
            {t.chat.privacyNote}
          </span>
        </div>

        {notice && (
          <p className="chat-notice" role="alert" data-testid="chat-notice">
            {t.chat[notice]}
          </p>
        )}
      </div>
    </section>
  );
}
