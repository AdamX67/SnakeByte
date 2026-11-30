import { Icon } from "./Icon";
import type { ActiveEasterEgg } from "../game/easterEggs";
import { useI18n } from "../game/i18n";

export function EasterEggToast({ egg }: { egg: ActiveEasterEgg | null }) {
  const { t } = useI18n();
  if (!egg) return null;
  const details = t.eggs.items[egg.kind];
  return (
    <div
      key={egg.id}
      className={`egg-toast egg-${egg.kind}`}
      data-testid="easter-egg-toast"
      role="status"
      aria-live="polite"
    >
      <span className="egg-kicker">
        <Icon name="coin" size={13} />
        {t.eggs.secretFound}
      </span>
      <strong data-testid="easter-egg-title">{details.title}</strong>
      <p>{details.message}</p>
      <span className="egg-pixels" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}
