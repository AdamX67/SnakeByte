import { useEffect, useRef } from "react";
import {
  COLS,
  FRUIT_SCALE,
  ROWS,
  type Phase,
  type SnakeEngine,
} from "../game/engine";
import { useReducedMotion } from "../game/motion";
import {
  makeSnakePalette,
  SNAKE_COLOR_PRESETS,
  tintedParticleColor,
  type SnakePalette,
} from "../game/snakeColor";
import { backgroundTheme, type BackgroundTheme } from "../game/backgrounds";
import { auraById, type AuraId, type SkinStyle } from "../game/progress";
import {
  coverRect,
  type CustomBackground,
  type CustomBackgroundFit,
} from "../game/customBackground";
import {
  accessoryById,
  accessoryPatches,
  type AccessoryId,
} from "../game/accessories";

const RAINBOW_PALETTES: readonly SnakePalette[] = SNAKE_COLOR_PRESETS.map(
  (preset) => makeSnakePalette(preset.hex),
);

/** Tiles stay lit this long after the snake crosses them in Nightmare Mode. */
export const NIGHTMARE_TRAIL_MS = 1_000;

function makeApple(golden: boolean) {
  const sprite = document.createElement("canvas");
  sprite.width = 16;
  sprite.height = 16;
  const ctx = sprite.getContext("2d")!;
  const pixels = [
    "........b.......",
    "........bb..gg..",
    ".........bgggg..",
    ".........bgG....",
    "....rrr.rrr.....",
    "..rRRRRrRRRrr...",
    ".rRhhRRRRRRRRr..",
    ".RhhRRRRRRRRRr..",
    ".RhRRRRRRRRRRr..",
    ".RRRRRRRRRRRRd..",
    ".rRRRRRRRRRRrd..",
    "..rRRRRRRRRrdd..",
    "..drRRRRRRrdd...",
    "...drrRRrrdd....",
    "....ddd.ddd.....",
    "................",
  ];
  const colors: Record<string, string> = {
    b: "#af7d4e",
    g: "#68a642",
    G: "#bcf37a",
    r: golden ? "#e79f35" : "#d74b50",
    R: golden ? "#ffd264" : "#fc7567",
    h: golden ? "#fff4c2" : "#ffcfab",
    d: golden ? "#936329" : "#903a46",
  };
  pixels.forEach((row, y) =>
    [...row].forEach((p, x) => {
      if (p !== ".") {
        ctx.fillStyle = colors[p];
        ctx.fillRect(x, y, 1, 1);
      }
    }),
  );
  return sprite;
}

function makeField(
  width: number,
  height: number,
  dpr: number,
  theme: BackgroundTheme,
  picture: HTMLImageElement | null = null,
  fit: CustomBackgroundFit = "cover",
) {
  const surface = document.createElement("canvas");
  surface.width = Math.round(width * dpr);
  surface.height = Math.round(height * dpr);
  const ctx = surface.getContext("2d")!;
  ctx.scale(dpr, dpr);
  const cw = width / COLS,
    ch = height / ROWS;
  ctx.fillStyle = theme.base;
  ctx.fillRect(0, 0, width, height);

  if (picture && picture.complete && picture.naturalWidth > 0) {
    // The picture replaces the checkerboard but not the grid: a translucent
    // dark wash and the tile seams keep the playfield legible over any photo.
    ctx.save();
    ctx.globalAlpha = 1;
    if (fit === "tile") {
      const pattern = ctx.createPattern(picture, "repeat");
      if (pattern) {
        // A board tile renders about 22 CSS px; keep the picture at its own
        // resolution so a pattern stays crisp.
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
      }
    } else {
      const box = coverRect(width, height, picture.naturalWidth, picture.naturalHeight);
      ctx.drawImage(picture, box.x, box.y, box.width, box.height);
    }
    // Dim just enough for the snake to stay the brightest thing on screen.
    ctx.fillStyle = "rgba(6, 9, 14, 0.52)";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (picture) {
        // Over a picture, draw only the seam lines rather than filled tiles.
        ctx.fillStyle = "rgba(0, 0, 0, 0.10)";
        ctx.fillRect(
          Math.round(x * cw),
          Math.round(y * ch),
          Math.ceil(cw),
          Math.ceil(ch),
        );
        continue;
      }
      ctx.fillStyle = (x + y) % 2 ? theme.tileB : theme.tileA;
      ctx.fillRect(
        Math.round(x * cw) + 1,
        Math.round(y * ch) + 1,
        Math.ceil(cw) - 1,
        Math.ceil(ch) - 1,
      );
      if ((x * 13 + y * 23) % 37 === 0) {
        ctx.fillStyle = theme.speckle;
        const px = Math.round((x + 0.72) * cw),
          py = Math.round((y + 0.3) * ch);
        ctx.fillRect(px, py, 2, 2);
        ctx.fillRect(px + 3, py + 4, 2, 1);
      }
    }
  }
  ctx.fillStyle = theme.frame;
  for (const [x, y, dx, dy] of [
    [0, 0, 1, 1],
    [width, 0, -1, 1],
    [0, height, 1, -1],
    [width, height, -1, -1],
  ]) {
    ctx.fillRect(x, y, dx * 13, dy * 2);
    ctx.fillRect(x, y, dx * 2, dy * 13);
  }
  return surface;
}

export function GameCanvas({
  game,
  phase,
  snakeColor,
  rainbowActive = false,
  night = false,
  skinStyle = "cute",
  background = "forest",
  customBackground = null,
  aura = "none",
  accessory = "none",
}: {
  game: SnakeEngine;
  phase: Phase;
  snakeColor: string;
  rainbowActive?: boolean;
  night?: boolean;
  skinStyle?: SkinStyle;
  background?: string;
  /** The player's uploaded picture, or null for a preset-only board. */
  customBackground?: CustomBackground | null;
  aura?: AuraId;
  accessory?: AccessoryId;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();
  const paletteRef = useRef<SnakePalette>(makeSnakePalette(snakeColor));
  const rainbowRef = useRef(rainbowActive);
  const reducedRef = useRef(reducedMotion);
  const styleRef = useRef<SkinStyle>(skinStyle);
  const auraRef = useRef(auraById(aura) ?? auraById("none"));
  const nightRef = useRef(night);
  const accessoryRef = useRef<AccessoryId>(accessory);
  const themeRef = useRef<BackgroundTheme>(backgroundTheme(background));
  const pictureRef = useRef<HTMLImageElement | null>(null);
  const pictureUrlRef = useRef<string | null>(null);
  const fitRef = useRef<CustomBackgroundFit>("cover");
  const paintRef = useRef<(() => void) | null>(null);
  /** Forces the cached field surface to be rebuilt, not just repainted. */
  const repaintRef = useRef<(() => void) | null>(null);
  const syncLoopRef = useRef<((nextPhase: Phase) => void) | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const apples = [makeApple(false), makeApple(true)];
    let width = 0,
      height = 0,
      request = 0,
      previousTime = performance.now();
    let field: HTMLCanvasElement;
    let fieldTheme: BackgroundTheme | null = null;
    /** The picture baked into the cached field, so a swap rebuilds it. */
    let fieldPicture: HTMLImageElement | null = null;

    /**
     * Drops the cached surface so the next frame re-bakes it. Used when a
     * picture finishes decoding or is removed.
     */
    function invalidateField() {
      fieldPicture = null;
      fieldTheme = null;
      resize();
    }
    repaintRef.current = invalidateField;
    /** tile key -> timestamp (ms) when the snake last crossed it. */
    const trail = new Map<number, number>();

    const tileKey = (x: number, y: number) => y * COLS + x;

    function paint() {
      if (!ctx || !width || !height || !field) return;
      const reduced = reducedRef.current;
      const dark = nightRef.current;
      const cw = width / COLS,
        ch = height / ROWS,
        unit = Math.min(cw, ch);
      const time = game.clock;
      const palette = rainbowRef.current
        ? RAINBOW_PALETTES[Math.floor(time * 2.6) % RAINBOW_PALETTES.length]
        : paletteRef.current;
      const theme = themeRef.current;
      ctx.save();
      ctx.fillStyle = dark ? "#000000" : theme.base;
      ctx.fillRect(0, 0, width, height);
      if (game.shake > 0 && !reduced) {
        // Impact camera shake: a fast decaying jolt with a tiny roll, so damage
        // reads clearly instead of feeling like a one-frame glitch.
        const decay = Math.min(1, game.shake / 9);
        const magnitude = game.shake * 1.9;
        ctx.translate(
          Math.round(Math.sin(time * 168) * magnitude * decay * 2.4),
          Math.round(Math.cos(time * 141) * magnitude * decay * 1.6),
        );
        ctx.translate(width / 2, height / 2);
        ctx.rotate(Math.sin(time * 96) * 0.005 * decay * game.shake);
        ctx.translate(-width / 2, -height / 2);
      }
      ctx.drawImage(field, 0, 0, width, height);

      /*
       * Snowfall. Positions come from a hash of the flake index rather than from
       * stored state, so the field is identical on every repaint and a resize
       * cannot make flakes jump. Suppressed with reduced motion: falling snow is
       * exactly the kind of continuous motion that setting exists to stop.
       */
      if (theme.snow && !reduced && !dark) {
        const flakes = 46;
        ctx.fillStyle = "#eaf4ff";
        for (let i = 0; i < flakes; i++) {
          const seed = i * 127.1;
          const drift = Math.sin(seed) * 0.5 + 0.5;
          const speed = 9 + ((i * 37) % 23);
          const x = (drift * width + time * 7 * (0.4 + drift)) % (width + 12) - 6;
          const y = ((seed * 13.7) % height + time * speed) % (height + 8) - 4;
          const size = i % 7 === 0 ? 2.4 : 1.4;
          ctx.globalAlpha = 0.28 + drift * 0.4;
          ctx.fillRect(x, y, size, size);
        }
        ctx.globalAlpha = 1;
      }

      // Nightmare Mode: pitch-black board with a one-second light trail.
      if (dark) {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, width, height);
        const nowMs = performance.now();
        // Stamp the tiles the snake occupies right away so the head is always
        // lit and each tile's fade starts when the snake reaches it.
        for (const point of game.snake)
          trail.set(tileKey(point.x, point.y), nowMs);
        for (const [key, stamp] of trail) {
          const age = nowMs - stamp;
          if (age >= NIGHTMARE_TRAIL_MS) {
            trail.delete(key);
            continue;
          }
          const fade = 1 - age / NIGHTMARE_TRAIL_MS;
          const tx = key % COLS;
          const ty = Math.floor(key / COLS);
          const rx = Math.round(tx * cw) + 1;
          const ry = Math.round(ty * ch) + 1;
          ctx.fillStyle = `rgba(150, 235, 255, ${0.09 * fade})`;
          ctx.fillRect(rx, ry, Math.ceil(cw) - 1, Math.ceil(ch) - 1);
          ctx.strokeStyle = `rgba(196, 250, 255, ${0.5 * fade})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(rx + 0.5, ry + 0.5, Math.ceil(cw) - 2, Math.ceil(ch) - 2);
        }
      }

      const foodX = (game.food.x + 0.5) * cw,
        foodY = (game.food.y + 0.5) * ch;
      const bob = reduced ? 0 : Math.sin(time * 4.5) * unit * 0.045;
      const pop = reduced ? 1 : Math.min(1, 0.78 + game.foodAge * 4);
      const appleSize = unit * FRUIT_SCALE * pop;
      if (!dark) {
        ctx.fillStyle = "#0e1118";
        ctx.fillRect(
          Math.round(foodX - appleSize * 0.29),
          Math.round(foodY + appleSize * 0.31),
          Math.round(appleSize * 0.58),
          Math.max(2, Math.round(unit * 0.11)),
        );
      }
      ctx.drawImage(
        apples[game.golden ? 1 : 0],
        Math.round(foodX - appleSize / 2),
        Math.round(foodY - appleSize / 2 + bob),
        appleSize,
        appleSize,
      );
      if (game.golden || Math.sin(time * 4) > 0.65) {
        ctx.fillStyle = game.golden ? "#ffdf7b" : "#ffd6b4";
        const x = foodX + appleSize * 0.39,
          y = foodY - appleSize * 0.27 + bob;
        ctx.fillRect(Math.round(x - 3), Math.round(y), 8, 2);
        ctx.fillRect(Math.round(x), Math.round(y - 3), 2, 8);
      }

      const fraction =
        game.phase === "over" || game.phase === "won"
          ? 1
          : Math.min(1, game.elapsed / game.interval);
      const centers = game.snake.map((p, i) => {
        const old =
          game.previous[i] ?? game.previous[game.previous.length - 1] ?? p;
        return {
          x: (old.x + (p.x - old.x) * fraction + 0.5) * cw,
          y: (old.y + (p.y - old.y) * fraction + 0.5) * ch,
        };
      });

      /*
       * Hunters, drawn under the snake so the player's own body is never hidden
       * by an enemy. Each is a skull-eyed blob with a slow bob, deliberately
       * unlike the snake's clean blocks — an enemy must be recognisable in a
       * glance, not something you learn to identify.
       */
      if (game.hunters.length) {
        for (const hunter of game.hunters) {
          const cx = (hunter.x + 0.5) * cw;
          const cy = (hunter.y + 0.5) * ch + Math.sin(time * 4 + hunter.id) * unit * 0.05;
          const r = unit * 0.46;
          ctx.save();
          // Halo, so it reads as hostile even against a busy background.
          const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.1);
          halo.addColorStop(0, "rgba(255, 92, 76, 0.42)");
          halo.addColorStop(1, "rgba(255, 92, 76, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#2a1113";
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#d8503f";
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
          ctx.fill();

          // Two eyes and a zigzag mouth: readable at a single tile.
          ctx.fillStyle = "#fff3ea";
          ctx.fillRect(cx - r * 0.44, cy - r * 0.28, r * 0.3, r * 0.3);
          ctx.fillRect(cx + r * 0.14, cy - r * 0.28, r * 0.3, r * 0.3);
          ctx.fillStyle = "#2a1113";
          ctx.fillRect(cx - r * 0.36, cy - r * 0.2, r * 0.16, r * 0.16);
          ctx.fillRect(cx + r * 0.22, cy - r * 0.2, r * 0.16, r * 0.16);
          ctx.fillRect(cx - r * 0.5, cy + r * 0.24, r * 0.28, r * 0.16);
          ctx.fillRect(cx - r * 0.14, cy + r * 0.3, r * 0.28, r * 0.16);
          ctx.fillRect(cx + r * 0.22, cy + r * 0.24, r * 0.28, r * 0.16);
          ctx.restore();
        }
      }

      // Aura: a soft additive glow painted behind the snake, then the classic
      // chunky body on top so the look stays exactly the same.
      // Reduced motion keeps the cosmetic but freezes the breathing/wobble.
      const aura = auraRef.current;
      if (aura && aura.id !== "none" && centers.length) {
        const [inner, outer] = aura.colors;
        const head = centers[0];
        const pulse = reduced ? 1 : 0.9 + Math.sin(time * 3.2) * 0.1;
        const reach = reduced ? unit * 1.9 : unit * (1.9 + Math.sin(time * 2.1) * 0.12);
        const glow = ctx.createRadialGradient(
          head.x,
          head.y,
          unit * 0.2,
          head.x,
          head.y,
          reach * pulse,
        );
        glow.addColorStop(0, `${inner}bb`);
        glow.addColorStop(0.55, `${outer}55`);
        glow.addColorStop(1, `${outer}00`);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = glow;
        ctx.fillRect(head.x - reach, head.y - reach, reach * 2, reach * 2);
        ctx.restore();

        // Trailing wisps so the glow reads as an aura, not a single sprite.
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 1; i < centers.length; i += 2) {
          const point = centers[i];
          const wobble = reduced ? 0 : Math.sin(time * 4 + i) * unit * 0.16;
          ctx.fillStyle = `${outer}${i % 4 === 1 ? "44" : "26"}`;
          ctx.beginPath();
          ctx.arc(
            point.x + wobble,
            point.y + wobble * 0.6,
            unit * 0.42,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.restore();
      }

      // Connecting the inset segments keeps the body continuous through buffered turns.
      if (centers.length) {
        ctx.lineWidth = unit * 0.74;
        ctx.strokeStyle = palette.connector;
        ctx.lineJoin = "bevel";
        ctx.beginPath();
        ctx.moveTo(centers[0].x, centers[0].y);
        for (const p of centers) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      for (let i = centers.length - 1; i >= 1; i--) {
        const p = centers[i];
        // The last two segments taper into a chunky pixel tail.
        const scale =
          i === centers.length - 1
            ? 0.72
            : i === centers.length - 2
              ? 0.84
              : 0.9;
        const w = Math.round(cw * scale),
          h = Math.round(ch * scale);
        const x = Math.round(p.x - w / 2),
          y = Math.round(p.y - h / 2);
        const edge = Math.max(1, unit * 0.045);
        const round = (rx: number, ry: number, rw: number, rh: number, radius: number) => {
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, radius);
          ctx.fill();
        };
        ctx.fillStyle = palette.outline;
        round(x + edge, y + edge * 2, w, h, Math.min(w, h) * 0.42);
        ctx.fillStyle = palette.edge;
        round(x, y, w, h, Math.min(w, h) * 0.44);
        ctx.fillStyle = i % 2 ? palette.bodyA : palette.bodyB;
        round(x + edge, y + edge, w - edge * 2, h - edge * 2, Math.min(w, h) * 0.38);
        ctx.fillStyle = palette.highlight;
        round(
          x + edge * 2,
          y + edge,
          Math.max(2, w - edge * 4),
          Math.max(2, h * 0.14),
          Math.min(w, h) * 0.08,
        );
        ctx.fillStyle = palette.shadow;
        round(x + edge, y + h - edge - h * 0.19, w - edge * 2, h * 0.19, Math.min(w, h) * 0.09);
        ctx.fillStyle = palette.speckle;
        ctx.beginPath();
        ctx.ellipse(x + w * 0.35, y + h * 0.49, Math.max(1, w * 0.1), Math.max(1, h * 0.1), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (centers[0]) {
        const head = centers[0],
          // Oversized head silhouette keeps the snake bold and readable.
          s = unit * 1.08;
        ctx.save();
        ctx.translate(Math.round(head.x), Math.round(head.y));
        ctx.rotate(
          { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[
            game.direction
          ],
        );
        ctx.fillStyle = palette.outline;
        ctx.beginPath();
        ctx.roundRect(-s * 0.5, -s * 0.46, s * 1.1, s * 0.92, s * 0.42);
        ctx.fill();
        ctx.fillStyle = palette.edge;
        ctx.beginPath();
        ctx.roundRect(-s * 0.46, -s * 0.42, s * 1.04, s * 0.84, s * 0.4);
        ctx.fill();
        ctx.fillStyle = palette.head;
        ctx.beginPath();
        ctx.ellipse(s * 0.02, 0, s * 0.48, s * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(s * 0.35, 0, s * 0.28, s * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.headHighlight;
        ctx.beginPath();
        ctx.ellipse(-s * 0.22, -s * 0.25, s * 0.14, s * 0.07, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4f1db";
        const blink = time % 3.4 > 3.26;
        for (const eye of [-1, 1]) {
          const ey = eye * s * 0.25;
          ctx.beginPath();
          ctx.ellipse(s * 0.13, ey, s * 0.145, blink ? s * 0.025 : s * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
          if (!blink) {
            ctx.fillStyle = "#172020";
            ctx.beginPath();
            ctx.ellipse(s * 0.19, ey + s * 0.015, s * 0.065, s * 0.09, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#eef8d0";
            ctx.beginPath();
            ctx.arc(s * 0.215, ey - s * 0.025, s * 0.025, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#f4f1db";
        }
        ctx.fillStyle = palette.nostril;
        ctx.beginPath();
        ctx.arc(s * 0.48, -s * 0.07, s * 0.027, 0, Math.PI * 2);
        ctx.arc(s * 0.48, s * 0.07, s * 0.027, 0, Math.PI * 2);
        ctx.fill();
        if (time % 2 < 0.55 && game.phase === "playing") {
          ctx.strokeStyle = "#f67c77";
          ctx.lineWidth = s * 0.055;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(s * 0.52, 0);
          ctx.quadraticCurveTo(s * 0.72, 0, s * 0.76, s * 0.08);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(s * 0.76, s * 0.08);
          ctx.lineTo(s * 0.86, s * 0.02);
          ctx.moveTo(s * 0.76, s * 0.08);
          ctx.lineTo(s * 0.86, s * 0.14);
          ctx.stroke();
        }
        /*
         * The accessory is drawn inside the same rotated local space as the
         * head, so a crown sits on the crown of the head whichever way the
         * snake faces. Geometry lives in `accessories.ts` so the shapes are
         * testable and can be previewed in the shop without a canvas.
         */
        const worn = accessoryById(accessoryRef.current);
        if (worn && worn.id !== "none") {
          for (const patch of accessoryPatches(worn.id, s, worn.color)) {
            ctx.fillStyle = patch.color;
            ctx.fillRect(patch.x, patch.y, patch.w, patch.h);
          }
        }
        ctx.restore();
      }
      if (game.graceMs > 0 && game.phase === "playing" && centers[0]) {
        const head = centers[0];
        const ratio = Math.max(
          0,
          Math.min(1, game.graceMs / Math.max(1, game.rules.wallGraceMs)),
        );
        const pulse = reduced ? 1 : 0.78 + Math.sin(time * 22) * 0.18;
        ctx.save();
        ctx.globalAlpha = Math.max(0.35, ratio * pulse);
        ctx.strokeStyle = "#f5d36b";
        ctx.lineWidth = Math.max(2, unit * 0.07);
        ctx.setLineDash([unit * 0.18, unit * 0.11]);
        ctx.strokeRect(
          head.x - unit * 0.72,
          head.y - unit * 0.72,
          unit * 1.44,
          unit * 1.44,
        );
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (!reduced)
        for (const p of game.particles) {
          ctx.globalAlpha = Math.min(1, (p.life / p.ttl) * 2);
          ctx.fillStyle = tintedParticleColor(p.color, palette);
          ctx.fillRect(
            Math.round(p.x * cw),
            Math.round(p.y * ch),
            Math.ceil(p.size * unit),
            Math.ceil(p.size * unit),
          );
        }
      for (const f of game.floaters) {
        ctx.globalAlpha = Math.min(1, f.life * 3);
        ctx.font = `${Math.max(9, Math.round(unit * 0.46))}px 'Pixel', monospace`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#0e1219";
        ctx.fillText(f.text, f.x * cw + 1, f.y * ch + 2);
        ctx.fillStyle = f.golden ? "#ffdd7b" : palette.floatText;
        ctx.fillText(f.text, f.x * cw, f.y * ch);
      }
      ctx.globalAlpha = 1;
      if (game.flash > 0 && !reduced) {
        ctx.fillStyle = `rgba(238, 142, 130, ${game.flash * 0.6})`;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    function resize() {
      if (!canvas || !ctx) return;
      const bounds = canvas.getBoundingClientRect();
      const theme = themeRef.current;
      if (
        bounds.width === width &&
        bounds.height === height &&
        field &&
        fieldTheme?.id === theme.id &&
        fieldPicture === pictureRef.current
      ) {
        paint();
        return;
      }
      width = bounds.width;
      height = bounds.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      field = makeField(
        Math.max(1, width),
        Math.max(1, height),
        dpr,
        theme,
        pictureRef.current,
        fitRef.current,
      );
      fieldTheme = theme;
      fieldPicture = pictureRef.current;
      paint();
    }

    function frame(time: number) {
      request = 0;
      const dtMs = time - previousTime;
      game.update(dtMs);
      previousTime = time;
      paint();
      if (
        game.phase === "playing" ||
        (game.phase !== "paused" &&
          (game.particles.length || game.floaters.length))
      ) {
        request = requestAnimationFrame(frame);
      }
    }

    function syncLoop(nextPhase: Phase) {
      if (nextPhase === "ready") trail.clear();
      if (nextPhase === "ready" || nextPhase === "paused") {
        if (request) {
          cancelAnimationFrame(request);
          request = 0;
        }
        paint();
        return;
      }
      paint();
      if (!request) {
        previousTime = performance.now();
        request = requestAnimationFrame(frame);
      }
    }

    paintRef.current = paint;
    syncLoopRef.current = syncLoop;
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      paintRef.current = null;
      syncLoopRef.current = null;
      if (request) cancelAnimationFrame(request);
      observer.disconnect();
    };
  }, [game]);

  useEffect(() => {
    paletteRef.current = makeSnakePalette(snakeColor);
    rainbowRef.current = rainbowActive;
    reducedRef.current = reducedMotion;
    styleRef.current = skinStyle;
    auraRef.current = auraById(aura) ?? auraById("none");
    nightRef.current = night;
    themeRef.current = backgroundTheme(background);
    accessoryRef.current = accessory;
    paintRef.current?.();
  }, [
    snakeColor,
    rainbowActive,
    reducedMotion,
    skinStyle,
    night,
    background,
    aura,
    accessory,
  ]);

  /*
   * Decoding is asynchronous, so the field is rebuilt once the picture is ready
   * and invalidated as soon as the picture changes. Holding the old image during
   * a swap would show the previous player's board for a frame.
   */
  useEffect(() => {
    const url = customBackground?.dataUrl ?? null;
    if (url === pictureUrlRef.current) return;
    pictureUrlRef.current = url;
    fitRef.current = customBackground?.fit ?? "cover";
    if (!url) {
      pictureRef.current = null;
      repaintRef.current?.();
      return;
    }
    const image = new Image();
    image.onload = () => {
      // A newer selection may have landed while this one decoded.
      if (pictureUrlRef.current !== url) return;
      pictureRef.current = image;
      repaintRef.current?.();
    };
    image.onerror = () => {
      if (pictureUrlRef.current !== url) return;
      pictureRef.current = null;
      repaintRef.current?.();
    };
    image.src = url;
  }, [customBackground]);

  useEffect(() => {
    syncLoopRef.current?.(phase);
  }, [phase]);

  useEffect(() => {
    // Hunters exist before the first frame, so the ready board must paint them.
    paintRef.current?.();
  }, [phase, game]);

  return (
    <canvas
      ref={ref}
      className="game-canvas"
      data-fruit-scale={FRUIT_SCALE}
      data-night={night ? "true" : "false"}
      data-skin={skinStyle}
      data-background={background}
      data-aura={aura}
      aria-label="Snakebyte playfield. Steer with the arrow keys, WASD, or a swipe."
    />
  );
}
