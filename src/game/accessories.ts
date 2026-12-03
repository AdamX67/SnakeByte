/**
 * Accessories and charms.
 *
 * Two related but different things live here:
 *
 * - **Accessories** are worn on the snake: a hat the head carries. Purely
 *   cosmetic, drawn inside the head's rotated local space so a crown sits on
 *   the crown of the head no matter which way the snake is facing.
 * - **Charms** are carried, not worn. They are *mechanical*: each one bends a
 *   single rule slightly, and the player equips at most one. That constraint is
 *   what keeps them from stacking into a build that trivialises a level.
 *
 * Every charm's effect is expressed as a small pure function over a value the
 * engine already reads, so the mechanical part is testable without a browser and
 * the engine only ever learns one number.
 */

export type AccessoryId =
  | "none"
  | "topHat"
  | "crown"
  | "headphones"
  | "bow"
  | "halo"
  | "cap";

export type CharmId =
  | "none"
  | "coinMagnet"
  | "longFuse"
  | "extraLife"
  | "slowStart"
  | "appleFeast"
  | "steadyHand";

export type Accessory = {
  id: AccessoryId;
  price: number;
  /** `#rrggbb` for the shop tile and the accessory itself. */
  color: string;
  starter?: boolean;
};

export type Charm = {
  id: CharmId;
  price: number;
  starter?: boolean;
  /** One-line explanation, used by the shop. */
  effect: CharmEffect;
};

export const ACCESSORIES: readonly Accessory[] = [
  { id: "none", price: 0, color: "#8b9099", starter: true },
  { id: "topHat", price: 260, color: "#2b2f36" },
  { id: "crown", price: 620, color: "#f5d36b" },
  { id: "headphones", price: 380, color: "#5ed5f5" },
  { id: "bow", price: 190, color: "#f07ad9" },
  { id: "halo", price: 740, color: "#fff3b0" },
  { id: "cap", price: 150, color: "#b6ee77" },
] as const;

/**
 * Charms are priced above accessories because they change the game rather than
 * only the look of it. The cheapest is deliberately affordable early — an
 * accessible first charm teaches the slot exists.
 */
export const CHARMS: readonly Charm[] = [
  { id: "none", price: 0, starter: true, effect: "none" },
  { id: "steadyHand", price: 300, effect: "longerGrace" },
  { id: "slowStart", price: 420, effect: "slowerRamp" },
  { id: "coinMagnet", price: 560, effect: "widerApples" },
  { id: "longFuse", price: 680, effect: "extraClock" },
  { id: "appleFeast", price: 820, effect: "applesCount" },
  { id: "extraLife", price: 1200, effect: "oneRevive" },
] as const;

export type CharmEffect =
  | "none"
  | "longerGrace"
  | "slowerRamp"
  | "widerApples"
  | "extraClock"
  | "applesCount"
  | "oneRevive";

export const MAX_EQUIPPED_CHARMS = 1;

export function accessoryById(id: string): Accessory | null {
  return ACCESSORIES.find((item) => item.id === id) ?? null;
}

export function charmById(id: string): Charm | null {
  return CHARMS.find((item) => item.id === id) ?? null;
}

export function ownsAccessory(
  owned: readonly string[] | undefined,
  id: AccessoryId,
): boolean {
  if (id === "none") return true;
  return Array.isArray(owned) && owned.includes(id);
}

export function ownsCharm(
  owned: readonly string[] | undefined,
  id: CharmId,
): boolean {
  if (id === "none") return true;
  return Array.isArray(owned) && owned.includes(id);
}

/** Effects, resolved from whatever is equipped. Unknown ids resolve to none. */
export function charmEffect(id: CharmId | undefined): CharmEffect {
  return (id ? charmById(id)?.effect : "none") ?? "none";
}

/* ------------------------------------------------------------ charm effects */

/**
 * Wall/body grace, in milliseconds.
 *
 * `steadyHand` triples the free-bump window. The engine already grants a grace
 * period after a hit, so this widens the existing rule rather than adding a new
 * one — the snake behaves identically, just more forgivingly.
 */
export function graceMsFor(base: number, effect: CharmEffect): number {
  const safe = Number.isFinite(base) ? Math.max(0, base) : 0;
  return effect === "longerGrace" ? Math.round(safe * 3) : Math.round(safe);
}

/**
 * The speed ramp, as a fraction.
 *
 * `slowerRamp` halves it, so the snake still accelerates but reaches a given
 * pace later. It never removes the ramp: a charm should soften a curve, not
 * remove the challenge the level was built around.
 */
export function speedRampFor(basePercent: number, effect: CharmEffect): number {
  const safe = Number.isFinite(basePercent) ? Math.max(0, basePercent) : 0;
  return effect === "slowerRamp" ? safe * 0.5 : safe;
}

/**
 * Extra milliseconds added to a level's clock.
 *
 * `longFuse` grants 20% more time, capped at 30 s so it cannot turn a short
 * challenge into an endurance test. Time is the one resource a level is built
 * around, so the cap matters more than the multiplier.
 */
export const LONG_FUSE_CAP_MS = 30_000;

export function extraClockMs(baseMs: number, effect: CharmEffect): number {
  if (effect !== "extraClock") return 0;
  const safe = Number.isFinite(baseMs) ? Math.max(0, baseMs) : 0;
  return Math.min(LONG_FUSE_CAP_MS, Math.round(safe * 0.2));
}

/**
 * `widerApples` does not move the food; it widens what counts as a hit.
 *
 * The engine compares the next head tile to the food tile. Returning a radius of
 * 1 lets a single adjacent tile also count. It is expressed as a radius so the
 * engine change is one comparison rather than a special case.
 */
export function appleRadiusFor(effect: CharmEffect): number {
  return effect === "widerApples" ? 1 : 0;
}

/**
 * `applesCount` pays an extra apple credit per pickup for level objectives.
 *
 * It affects the *objective counter* only. The score, the coin payout per apple
 * and the snake's growth all stay exactly as they were, so the charm shortens a
 * challenge without inflating the economy.
 */
export function appleCreditsFor(collected: number, effect: CharmEffect): number {
  const safe = Math.max(0, Math.floor(collected));
  return effect === "applesCount" ? safe * 2 : safe;
}

/**
 * `oneRevive` — how many times a run may come back from a fatal collision.
 *
 * One, and it resets every run. Anything higher turns a loss into a formality.
 */
export function revivesFor(effect: CharmEffect): number {
  return effect === "oneRevive" ? 1 : 0;
}

/** Whether a charm shortens a challenge clock, for the HUD to explain. */
export function charmSummary(effect: CharmEffect): string {
  switch (effect) {
    case "longerGrace":
      return "grace";
    case "slowerRamp":
      return "ramp";
    case "widerApples":
      return "reach";
    case "extraClock":
      return "clock";
    case "applesCount":
      return "apples";
    case "oneRevive":
      return "revive";
    default:
      return "none";
  }
}

/**
 * Accessory geometry, in units of the head's own size.
 *
 * Kept out of the canvas so the shapes can be reasoned about (and, later,
 * previewed in the shop) without a rendering context. Each returns rectangles in
 * the head's local space, where +x is forward.
 */
export type Patch = { x: number; y: number; w: number; h: number; color: string };

export function accessoryPatches(
  id: AccessoryId,
  size: number,
  color: string,
): Patch[] {
  const s = size;
  if (id === "none") return [];
  if (id === "topHat") {
    return [
      // Brim, then two stacked blocks for the crown.
      { x: -s * 0.34, y: -s * 0.72, w: s * 0.72, h: s * 0.1, color: "#12151a" },
      { x: -s * 0.24, y: -s * 1.16, w: s * 0.52, h: s * 0.46, color },
      { x: -s * 0.24, y: -s * 0.82, w: s * 0.52, h: s * 0.08, color: "#e5484d" },
    ];
  }
  if (id === "crown") {
    return [
      { x: -s * 0.3, y: -s * 0.86, w: s * 0.6, h: s * 0.2, color },
      { x: -s * 0.3, y: -s * 1.02, w: s * 0.1, h: s * 0.18, color },
      { x: -s * 0.08, y: -s * 1.06, w: s * 0.1, h: s * 0.22, color },
      { x: s * 0.14, y: -s * 1.02, w: s * 0.1, h: s * 0.18, color },
      { x: -s * 0.06, y: -s * 0.8, w: s * 0.1, h: s * 0.1, color: "#e5484d" },
    ];
  }
  if (id === "headphones") {
    return [
      // A band over the head plus one cup on each side.
      { x: -s * 0.1, y: -s * 0.94, w: s * 0.3, h: s * 0.1, color },
      { x: -s * 0.16, y: -s * 0.62, w: s * 0.14, h: s * 0.3, color },
      { x: s * 0.14, y: -s * 0.62, w: s * 0.14, h: s * 0.3, color },
    ];
  }
  if (id === "bow") {
    return [
      { x: -s * 0.2, y: -s * 0.82, w: s * 0.18, h: s * 0.2, color },
      { x: s * 0.04, y: -s * 0.82, w: s * 0.18, h: s * 0.2, color },
      { x: -s * 0.02, y: -s * 0.76, w: s * 0.06, h: s * 0.1, color: "#ffffff" },
    ];
  }
  if (id === "halo") {
    return [
      { x: -s * 0.26, y: -s * 1.02, w: s * 0.52, h: s * 0.07, color },
      { x: -s * 0.32, y: -s * 0.96, w: s * 0.06, h: s * 0.1, color },
      { x: s * 0.26, y: -s * 0.96, w: s * 0.06, h: s * 0.1, color },
    ];
  }
  // cap
  return [
    { x: -s * 0.3, y: -s * 0.78, w: s * 0.62, h: s * 0.16, color },
    { x: s * 0.04, y: -s * 0.68, w: s * 0.36, h: s * 0.08, color },
  ];
}
