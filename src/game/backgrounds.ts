/**
 * Playfield backgrounds. Each preset is a small palette the canvas renders
 * procedurally, so no extra image files ship and every preset works at any
 * resolution.
 */
import type { BackgroundId } from "./progress";

export type BackgroundTheme = {
  id: BackgroundId;
  /** Base fill behind the tiles. */
  base: string;
  /** Alternating checkerboard tiles. */
  tileA: string;
  tileB: string;
  /** Speckle colour scattered across some tiles. */
  speckle: string;
  /** Frame/corner ticks around the board edge. */
  frame: string;
  /** Tint used by the scanline overlay. */
  scanTint: string;
  /** Optional accent band drawn across the top of the field. */
  glow: string;
  /**
   * Falling snow, drawn over the field. Off for every board but Christmas, and
   * still suppressed under `prefers-reduced-motion` by the canvas.
   */
  snow?: boolean;
};

export const BACKGROUND_THEMES: Record<BackgroundId, BackgroundTheme> = {
  forest: {
    id: "forest",
    base: "#11151e",
    tileA: "#171b26",
    tileB: "#191e29",
    speckle: "#303341",
    frame: "#555665",
    scanTint: "#070a13",
    glow: "#b6ee77",
  },
  midnight: {
    id: "midnight",
    base: "#080b1a",
    tileA: "#0c1226",
    tileB: "#0f1730",
    speckle: "#2b3a6b",
    frame: "#4a5a8f",
    scanTint: "#04060f",
    glow: "#7aa2ff",
  },
  sunset: {
    id: "sunset",
    base: "#1a1017",
    tileA: "#241521",
    tileB: "#2b1a29",
    speckle: "#6b3b4d",
    frame: "#a4677b",
    scanTint: "#160b12",
    glow: "#ffa07a",
  },
  candy: {
    id: "candy",
    base: "#141a2a",
    tileA: "#1a2135",
    tileB: "#1e2740",
    speckle: "#3f4d78",
    frame: "#8291c9",
    scanTint: "#0a0e1a",
    glow: "#ffd1f0",
  },
  borealis: {
    id: "borealis",
    base: "#061418",
    tileA: "#082026",
    tileB: "#0a2830",
    speckle: "#2f7f78",
    frame: "#4fd1b5",
    scanTint: "#03100f",
    glow: "#7cf0d0",
  },
  lava: {
    id: "lava",
    base: "#1a0a06",
    tileA: "#26100a",
    tileB: "#2f150d",
    speckle: "#7a3418",
    frame: "#ff7a45",
    scanTint: "#140703",
    glow: "#ffb347",
  },
  circuit: {
    id: "circuit",
    base: "#0a0f14",
    tileA: "#0e141b",
    tileB: "#111a22",
    speckle: "#2d6b5a",
    frame: "#57e39b",
    scanTint: "#060b10",
    glow: "#8affc1",
  },
  /*
   * Christmas. Deep evergreen with a warm wreath-red frame, snow speckles and a
   * candle-gold glow band — distinct from forest (which is dark blue-green with
   * a lime accent) so it reads as its own season rather than a retint.
   */
  christmas: {
    id: "christmas",
    base: "#0d1510",
    tileA: "#101a13",
    tileB: "#0b1220",
    speckle: "#e8f3ff",
    frame: "#c33b32",
    scanTint: "#050d09",
    glow: "#f5d36b",
    snow: true,
  },
};

export function backgroundTheme(id: string): BackgroundTheme {
  return BACKGROUND_THEMES[id as BackgroundId] ?? BACKGROUND_THEMES.forest;
}
