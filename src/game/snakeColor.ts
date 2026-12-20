export const DEFAULT_SNAKE_COLOR = "#b7eb66";

export type SnakeColorPreset = {
  id: string;
  name: string;
  hex: string;
};

export const SNAKE_COLOR_PRESETS: readonly SnakeColorPreset[] = [
  { id: "lime", name: "Lime", hex: DEFAULT_SNAKE_COLOR },
  { id: "mint", name: "Mint", hex: "#63e6be" },
  { id: "cyan", name: "Cyan", hex: "#5ed5f5" },
  { id: "blue", name: "Blue", hex: "#7aa7ff" },
  { id: "violet", name: "Violet", hex: "#bd8cff" },
  { id: "magenta", name: "Magenta", hex: "#f07ad9" },
  { id: "coral", name: "Coral", hex: "#ff8f7a" },
  { id: "gold", name: "Gold", hex: "#f5d36b" },
  { id: "peach", name: "Peach", hex: "#ffbdad" },
  { id: "aqua", name: "Aqua", hex: "#72dfd1" },
  { id: "plum", name: "Plum", hex: "#a777c7" },
  { id: "cherry", name: "Cherry", hex: "#ec6471" },
] as const;

/** Accept only catalog colours; arbitrary user-supplied CSS values are never stored. */
export function normalizeSnakeColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const short = /^#([0-9a-f]{3})$/i.exec(normalized);
  const expanded = short
    ? `#${short[1].split("").map((digit) => digit + digit).join("")}`
    : normalized;
  return SNAKE_COLOR_PRESETS.some((preset) => preset.hex === expanded)
    ? expanded
    : null;
}

export function colorPresetName(hex: string) {
  return SNAKE_COLOR_PRESETS.find((preset) => preset.hex === hex)?.name ?? "Custom";
}

export type SnakePalette = {
  base: string;
  head: string;
  bodyA: string;
  bodyB: string;
  highlight: string;
  headHighlight: string;
  shadow: string;
  edge: string;
  outline: string;
  connector: string;
  speckle: string;
  nostril: string;
  floatText: string;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function rgbToHsl(hex: string) {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const lightness = (max + min) / 2;
  let hue = 0;
  let saturation = 0;
  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    switch (max) {
      case r:
        hue = ((g - b) / delta) % 6;
        break;
      case g:
        hue = (b - r) / delta + 2;
        break;
      default:
        hue = (r - g) / delta + 4;
    }
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { hue, saturation, lightness };
}

function hslToHex(hue: number, saturation: number, lightness: number) {
  const s = clamp(saturation, 0, 1);
  const l = clamp(lightness, 0, 1);
  const chroma = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/**
 * Turns one chosen color into a cohesive chunky pixel palette. The selected
 * base remains exact; normalized palette entries get readable outlines and
 * highlights without changing their hue.
 */
export function makeSnakePalette(input: string): SnakePalette {
  const base = normalizeSnakeColor(input) ?? DEFAULT_SNAKE_COLOR;
  const { hue, saturation, lightness } = rgbToHsl(base);
  const renderSaturation = clamp(Math.max(saturation, 0.36), 0.36, 1);
  const renderLightness = clamp(lightness, 0.38, 0.72);
  const shade = (lightnessDelta: number, saturationFactor = 1) =>
    hslToHex(
      hue,
      renderSaturation * saturationFactor,
      renderLightness + lightnessDelta,
    );

  // Keep exceptionally dark legacy values readable against the playfield.
  const isDarkBase = lightness < 0.24;
  const rimSaturation = saturation < 0.12 ? 0.18 : renderSaturation * 0.78;
  const darkEdge = hslToHex(hue, rimSaturation, 0.46);
  const darkOutline = hslToHex(hue, rimSaturation * 0.85, 0.31);
  const darkConnector = hslToHex(hue, rimSaturation * 0.9, 0.36);

  return {
    base,
    head: base,
    bodyA: isDarkBase ? hslToHex(hue, rimSaturation * 0.7, Math.max(0.2, lightness + 0.09)) : shade(-0.025),
    bodyB: base,
    highlight: shade(0.16, 0.95),
    headHighlight: shade(0.2, 0.9),
    shadow: isDarkBase ? hslToHex(hue, rimSaturation * 0.6, Math.max(0.14, lightness + 0.05)) : shade(-0.17),
    edge: isDarkBase ? darkEdge : shade(-0.26, 0.9),
    outline: isDarkBase ? darkOutline : shade(-0.34, 0.84),
    connector: isDarkBase ? darkConnector : shade(-0.27, 0.9),
    speckle: shade(-0.12),
    nostril: isDarkBase ? darkEdge : shade(-0.34, 0.84),
    floatText: shade(0.19, 0.9),
  };
}

/** Maps the engine's original green burst flecks to the selected palette. */
export function tintedParticleColor(original: string, palette: SnakePalette) {
  switch (original.toLowerCase()) {
    case "#c4fa74":
    case "#bcf771":
      return palette.highlight;
    case "#e7efce":
      return palette.headHighlight;
    case "#7dad46":
      return palette.shadow;
    default:
      return original;
  }
}
