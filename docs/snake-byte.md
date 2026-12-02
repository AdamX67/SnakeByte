# Snake Byte — single-file arcade build

`snake-byte.html` is a complete, standalone arcade game: **one file, no build
step, no network, no external assets.** Open it from disk, serve it, or host it
anywhere.

```sh
# play it locally
open snake-byte.html          # macOS
xdg-open snake-byte.html      # Linux
python3 -m http.server 8080   # or serve the folder
```

## Contents of the file

| Layer | What is inside |
| --- | --- |
| CSS | ~13 KB of hand-written neon/CRT styling, scanline overlay, animated level nodes |
| Markup | Level map, cabinet, four modals, admin overlay — all in one `<body>` |
| JS | ~50 KB of vanilla ES5-compatible code in one IIFE |

Zero dependencies: no fonts, scripts, images, or audio are fetched. All sound is
synthesised with the Web Audio API, and the display font is a local monospace
stack, so the file behaves identically online and offline.

The file is ~80 KB uncompressed (~23 KB gzipped). Vercel serves it as the root
`index.html` of the separate **`snake-byte-arcade`** project, whose build command
is a single copy step (`mkdir -p out && cp snake-byte.html out/index.html`).

> Note: no `vercel.json` is committed, deliberately. A root config file is
> shared by every Vercel project linked to this repo, including the main React
> app, so the static build settings live in the arcade project's own settings.

## 1. Level map home screen

- 15 winding levels on a dotted SVG path, alternating left/right.
- Each node is a circular button: **padlocked** when locked, **gold with 1–3
  stars** when cleared, **pulsing green** when it is the next level to play.
- Every level has its own target byte count (8 → 24), wall layout, and base
  speed (210 ms → 110 ms per tile), so difficulty climbs without a settings
  menu.
- Top bar: difficulty selector (Easy / Medium / Hard), snake colour picker
  (Neon Green / Cyber Blue / Hot Pink / Gold), leaderboard, and log-in.
- Star thresholds are per level and stored as `stars[level] = 1..3`.

## 2. Camera shake

A single decaying scalar (`game.shake`) feeds the render loop:

```js
ctx.save();
if (shake > 0.05) {
  ctx.translate(randX, randY);        // random X/Y offsets
  ctx.rotate(randRoll);               // slight roll for impact
}
// …world, snake, particles, grid…
ctx.restore();
```

Decay is frame-rate independent and exponential
(`shake -= dt * shake * 6.5 + dt * 6`), so every jolt settles smoothly instead
of cutting off.

| Trigger | Magnitude |
| --- | --- |
| Golden bonus byte | `addShake(5)` — light |
| Normal byte | `addShake(1.6)` — barely there |
| Narrow dodge | `addShake(7)` — medium |
| Wall / self collision | `addShake(22)` — heavy and dramatic |
| Admin "Test Camera Shake" | `addShake(22)` |

## 3. Email login and save progress

`AccountStore` is an object of **async** functions, deliberately shaped like a
future backend client:

```js
await AccountStore.signup(email, password);  // → { ok, account } | { ok:false, error }
await AccountStore.login(email, password);
await AccountStore.save(account, data);      // → { ok, data }
await AccountStore.load(account);            // → { ok, data }
await AccountStore.reset(account);
await AccountStore.leaderboard();            // → [{ name, email, score, stars, unlocked }]
```

Swapping localStorage for Supabase means replacing the bodies only, e.g.

```js
await supabase.auth.signUp({ email, password });
await supabase.from("saves").upsert({ email, data });
```

Storage layout (all under the `snakebyte.arcade.v1` namespace):

- `snakebyte.arcade.v1.accounts` — `{ accounts: [{ email, salt, hash, created }] }`
- `snakebyte.arcade.v1.save.<email>` — `{ unlocked, stars, best, topScore, color, difficulty, updatedAt }`
- `snakebyte.arcade.v1.save.guest` — the same shape for guest play

Passwords are never stored in plain text: a random 16-hex salt plus SHA-256 via
`crypto.subtle`, with a deterministic fallback for `file://` contexts. Logging
back in restores unlocked levels, stars, best scores, colour, and difficulty.
Signing up after playing as a guest merges the guest save into the new account.
Corrupt or hand-edited saves are coerced into the documented shape (stars 0–3,
levels 1–15, valid colour/difficulty).

## 4. Secret admin panel

Open with **`~`** (backtick/tilde) or by clicking the corner gear **five times**.

| Control | Behaviour |
| --- | --- |
| Unlock all 15 levels | Sets `unlocked = 15` and rebuilds the map |
| God mode | Toggle; walls and the snake's body wrap instead of killing |
| Instant win level | Completes the current level at 3-star score |
| Speed 0.5×–3× | Live multiplier on the step interval |
| +500 score | Adds to the run score and star basis |
| Test camera shake | Fires the heavy shake + impact sound |
| Reset current account progress | Wipes the active account's save back to level 1 |

`Esc` closes the panel; a live read-out at the bottom shows account, level,
unlocked count, stars, score, and phase.

## Controls

- **Keyboard:** arrows or WASD, `P` pause, `Esc` pause/close, `~` admin
- **Touch:** on-screen D-pad (shown on coarse pointers) plus swipe anywhere on
  the canvas
- The tab auto-pauses when you switch away, so a run never dies in the
  background

## Audio

Everything is generated at runtime: square/triangle blips for eating and
turning, a filtered noise burst plus a downward saw for crashes, and arpeggios
for golden bytes, level clear, and game over. The first input unlocks the
`AudioContext` (a browser requirement).
