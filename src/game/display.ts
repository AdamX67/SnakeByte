/**
 * How much of the window the arcade cabinet takes.
 *
 * The default layout is tuned for the page as a whole — a cabinet beside a side
 * panel — which leaves a lot of unused space on a large monitor and can feel
 * cramped on a small one. Rather than guess, the player picks:
 *
 * - **Compact** — the page as it was designed: a 1280px column.
 * - **Wide** — the cabinet grows, the side panel keeps its width, and the page
 *   uses nearly the whole window.
 * - **Full** — the cabinet fills the window, the side panel steps aside, and
 *   the playfield is as large as the display allows.
 *
 * The value is a display preference, not progress: it lives in its own storage
 * key, never in the synced save record, so signing in on another device does not
 * resize that device's layout.
 */

export type DisplaySize = "compact" | "wide" | "full";

export const DISPLAY_SIZES: readonly DisplaySize[] = ["compact", "wide", "full"];

export const DEFAULT_DISPLAY_SIZE: DisplaySize = "compact";

export function normalizeDisplaySize(value: unknown): DisplaySize {
  return DISPLAY_SIZES.includes(value as DisplaySize)
    ? (value as DisplaySize)
    : DEFAULT_DISPLAY_SIZE;
}

/**
 * Whether the side panel should be shown.
 *
 * Only `full` hides it: the whole point of that size is that the board gets the
 * window, and a 284px panel is a third of a small laptop screen. The setting
 * stays reachable because `full` still allows the panel to be opened on demand.
 */
export function sidePanelVisible(size: DisplaySize): boolean {
  return size !== "full";
}

/**
 * The class applied to the page root. Changing this one attribute is what
 * reflows the layout, so every size rule lives in CSS and nothing here has to
 * know about pixel widths.
 */
export function displayClass(size: DisplaySize): string {
  return `display-${size}`;
}
