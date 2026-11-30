import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import {
  getLanguageMeta,
  LANGUAGES,
  useI18n,
  type LanguageCode,
} from "../game/i18n";
import { resolveDirectionKey } from "../game/controls";

export function LanguageSelector({
  onSelect,
}: {
  onSelect: (language: LanguageCode) => void;
}) {
  const { language, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const currentMeta = getLanguageMeta(language);

  useEffect(() => {
    if (!open) return;
    const currentIndex = Math.max(
      0,
      LANGUAGES.findIndex((item) => item.code === language),
    );
    optionRefs.current[currentIndex]?.focus();

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      } else if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && resolveDirectionKey(event)) {
        // Let WASD close an open language menu and immediately steer the snake.
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, language]);

  return (
    <div className="language-picker" ref={rootRef}>
      <button
        type="button"
        className={`help-button language-button ${open ? "is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.language.buttonAria(currentMeta.nativeName)}
        title={`${t.language.label}: ${currentMeta.nativeName}`}
        data-testid="language-button"
        onClick={() => setOpen((prev) => !prev)}
      >
        <Icon name="globe" size={16} />
        <span className="language-code">{currentMeta.shortLabel}</span>
      </button>

      {open && (
        <div
          className="language-menu"
          role="listbox"
          aria-label={t.language.menuLabel}
          data-testid="language-menu"
        >
          {LANGUAGES.map((item, index) => {
            const selected = item.code === language;
            return (
              <button
                key={item.code}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                type="button"
                role="option"
                aria-selected={selected}
                className={`language-option ${selected ? "selected" : ""}`}
                data-testid={`language-option-${item.code}`}
                onClick={() => {
                  setOpen(false);
                  onSelect(item.code);
                }}
                onKeyDown={(event) => {
                  if (
                    !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
                  )
                    return;
                  event.preventDefault();
                  event.stopPropagation();
                  const next =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? LANGUAGES.length - 1
                        : (index +
                            (event.key === "ArrowDown"
                              ? 1
                              : LANGUAGES.length - 1)) %
                          LANGUAGES.length;
                  optionRefs.current[next]?.focus();
                }}
              >
                <span className="language-option-code">{item.shortLabel}</span>
                <span className="language-option-name">{item.nativeName}</span>
                {selected && <Icon name="check" size={12} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
