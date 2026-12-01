import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useI18n } from "../game/i18n";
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

/**
 * Live chat dock. Deliberately small: one collapsed row that shows status and
 * unread count, and one open panel with a nickname line, the message log, and a
 * single compose row whose second button shares your last score.
 */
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
    "rateLimited" | "sendFailed" | "nicknameInvalid" | "sharedNotice" | null
  >(null);
  const [unread, setUnread] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const lastSentAt = useRef({ text: 0, score: 0 });
  const seenCount = useRef(messages.length);
  const pruned = useRef(false);

  const configured = isLiveChatConfigured();

  useEffect(() => {
    setNickDraft(nickname);
    if (nickname) setEditingNick(false);
  }, [nickname]);

  // Auto-scroll when open; count new rows while collapsed.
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

  // Expired history is pruned once per session while connected.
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
    if (result.ok) {
      onShared();
      setNotice("sharedNotice");
    } else if (result.reason === "failed") setNotice("sendFailed");
  }, [share, nickname, onShared]);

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
        <div className="chat-nick-row">
          {nickname && !editingNick ? (
            <>
              <span className="chat-me" title={t.chat.nicknameLabel}>
                <Icon name="user" size={12} />
                {nickname}
              </span>
              <button
                type="button"
                className="chat-link"
                data-testid="chat-nickname-change"
                onClick={() => setEditingNick(true)}
              >
                {t.chat.nicknameChange}
              </button>
            </>
          ) : (
            <form
              className="chat-nick-form"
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
                className="chat-input"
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
        </div>

        {!configured && (
          <div className="chat-empty chat-unconfigured" role="status">
            <strong>{t.chat.unconfiguredTitle}</strong>
            <p>{t.chat.unconfiguredBody}</p>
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
              <Icon name="chat" size={18} />
              <p>{t.chat.emptyTitle}</p>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className="chat-line"
                data-testid="chat-message"
                data-kind={message.kind}
              >
                <span className="chat-line-nick">{message.nick}</span>
                {message.kind === "score" && message.card ? (
                  <span className="chat-line-score" data-testid="chat-score-card">
                    <Icon name="trophy" size={10} />
                    {formatScore(message.card.score)}
                  </span>
                ) : (
                  <span className="chat-line-text">{message.text}</span>
                )}
              </div>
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
            type="button"
            className="chat-icon-button"
            onClick={() => void shareScore()}
            disabled={!configured || !share}
            aria-label={t.chat.shareScore}
            title={share ? t.chat.shareScore : t.chat.shareScoreHint}
            data-testid="share-score"
          >
            <Icon name="trophy" size={14} />
          </button>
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

        {notice && (
          <p className="chat-notice" role="alert" data-testid="chat-notice">
            {t.chat[notice]}
          </p>
        )}
      </div>
    </section>
  );
}
