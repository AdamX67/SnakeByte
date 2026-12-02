# Snakebyte

A pixel-art snake game built with React, TypeScript, Vite, and Canvas 2D. Artwork and fonts are self-hosted, sound is synthesized with Web Audio, and the game is fully playable offline with no account required. Optional email accounts sync progress across devices and unlock a shared, world-wide chat lobby; without an account, nothing leaves the browser. There are no ads, no tracking, and no third-party requests. Dark mode is the default and a persistent warm light theme is available from the header. A persistent leaderboard is stored locally on the device.

## Play

```sh
npm install
npm run dev
```

Choose Easy, Medium, or Hard, then press **Start game**. You begin with seven segments and the first apple is two ticks ahead. Each apple grows the snake. The fruit is drawn oversized for readability while its hitbox stays one grid cell. A wall **or body** hit costs one or more fragments and grants a brief grace period with a shield and countdown. The snake can recover until it reaches its minimum safe length; a collision below that threshold ends the run. Every fifth apple is golden and earns triple points. The snake renders with bold outlined segments and a larger head, and the pace rises every four apples.

| Control            | Action                              |
| ------------------ | ----------------------------------- |
| Arrow keys or WASD | Steer                               |
| Swipe              | Touch steering                      |
| Space              | Start, pause, resume, or play again |
| P / Escape         | Pause or resume                     |
| R                  | Immediately restart                 |
| H                  | Open the local leaderboard          |
| G                  | Open the game rules                 |
| C                  | Cycle snake colors                  |
| ?                  | Open the field manual               |
| Theme              | Toggle dark or light mode           |

Easy, Medium, and Hard award 10, 20, and 30 points per regular apple. Base ticks are 148 ms, 106 ms, and 76 ms; the tick interval continues to shrink every four apples down to 35% of that base interval (floored at 28 ms). The run guide shows the live pace. Two buffered turns allow precise cornering without accidental reversals.

Completed runs are saved automatically to a local leaderboard on this device, with difficulty and Classic/Custom rule-set filters, custom-rule summaries, reserved Classic personal-best slots, timestamps, and a guarded clear action. The cabinet shows the top five, a private personal best, and a golden-apple progress guide. It remembers the selected difficulty and sound setting. There is no score sharing or network leaderboard; if storage is unavailable or embedded in a frame, the game still works for the current session.

## Security

Snakebyte is local-only, so there is no shared score trust boundary to defend. The remaining surface is hardened:

- strict CSP with exactly one permitted host — the backend, over HTTPS and WSS — and no frames, objects, workers, media, or third-party scripts;
- Trusted Types, no inline event handlers, and no dangerous HTML sinks;
- validated and bounded local score records and hex-only snake colors;
- COOP/CORP/COEP, HSTS, clickjacking, nosniff, referrer, permissions, and exact SHA-256 CSP script hashes generated into `dist/_headers` during build;
- a runtime application firewall that denies every outbound browser API except `fetch` and `WebSocket` to that one host, and denies foreign storage keys;
- a deployable host firewall / WAF baseline in `firewall/nginx.conf`;
- only React and React DOM in production dependencies;
- a static release auditor, dependency audit, CodeQL, Dependabot, and a CI security gate.

Run the release gate:

```sh
npm run verify
npm audit --omit=dev --audit-level=low
npm run test:e2e
```

The full threat model, deployment checklist, and honest residual risks are in `SECURITY.md`. A browser game cannot protect against a person editing their own local JavaScript or storage; because scores are private to their browser, this cannot affect anyone else.

## Menu, levels, and currency

The sidebar is a four-tab arcade menu: **Levels**, **Shop**, **Closet**, and **Settings**. The selected tab is remembered across reloads.

- **Levels** shows the career bar (total XP, current level, progress to the next), the World 1/World 2 plaque, a ten-step milestone track, career stats, difficulty quick-switch, the local top five, and the live golden-apple counter. Every finished run pays XP and coins (harder modes pay more), and each level crossed adds a 25-coin bonus.
- **World 2 — *Ultraviolet Depths*** opens the moment the career reaches **level 100**, with a full-screen cinematic, a panel banner, and a violet board treatment. The level track continues to 200.
- **Shop** sells eight snake skins, four playfield backgrounds, three power-ups, and four glow **auras** for coins earned in play. Prices are catalog-owned; a purchase is rejected unless the player owns enough coins and does not already own the item.
- **Closet** equips owned skins, backgrounds, auras, and up to two power-ups, and hosts the achievements list. Six of the shop items are locked until bought; locked cards are disabled with an explanatory label.
- **Settings** holds difficulty, sound/music, theme, language, the rules dialog, the Nightmare Mode card, and a two-step "reset progress" that clears levels, coins, purchases, achievements, and the Nightmare secret.

Power-ups only touch wall grace, starting length, and golden-apple cadence; leaderboard entries still record the base rule set, so a boosted run cannot forge an impossible score. All progression is stored under `bitarcade.snakebyte.v1.progress` and re-normalized on both read and write, so unknown ids, forged numbers, and duplicate entries are dropped rather than trusted.

## Achievements

Fourteen milestones pay a one-time coin reward each: apples eaten, runs finished, personal bests, levels reached, World 2 entry, golden apples, Nightmare survival and scoring, a victory, first purchases, and the full skin/background collection. Rewards settle when a run ends, and re-settling the same state pays nothing.

## Snake customization

The **Closet** tab carries eight arcade palettes, a native color-well for any custom color (contrast-protected rims for ultra-dark colors), and the skin grid. The canvas derives outlines, highlights, shadows, alternating segments, face details, score floaters, and particle flecks from the chosen color, so the whole snake stays cohesive. There is deliberately **no readable hex code** in the interface: no hex readout and no hex text field. Press **C** to cycle presets. The choice is saved privately in this browser and applies immediately without restarting a run.

The snake body keeps its original chunky pixel-segment rendering — identical geometry, outlines, highlights, speckles, and head — so the classic look is unchanged. Skins are colour families with their own style tag (cute, pixel, royal, shadow), and an equipped **aura** adds a soft additive glow around the head plus trailing wisps that follow the body. Auras are cosmetic only: they never change rules or scoring.

## Nightmare Mode (secret)

Nightmare Mode is not listed anywhere until it is found. Click the **build version stamp** in the footer **five times** (keyboard users can focus it and press Enter or Space). The fifth click unlocks the mode, switches the menu to Settings, and plays a fanfare. After that:

- the board is pitch black and only tiles the snake has recently crossed light up, fading back to darkness after **one second**;
- the snake moves roughly **2.8× faster** (the engine clamps the scaled tick so it never degenerates);
- a violet HUD chip shows the mode is live, and the Settings card toggles it on/off.

The unlock is one-way and persists; progress reset clears it again.

## Game rules

Open the rulebook with **G** or the **Rules** button. Grouped sliders and exact numeric inputs give full control of per-mode tick speed, speed ramp, per-mode apple money, golden apple rate, golden multiplier, starting/maximum/minimum length, growth per apple, collision fragment cost, and collision grace duration. The HUD labels earned points as **Money** and the game-over readout as **Coins**. Presets include **Classic**, **Gold rush**, and **High stakes**. Changing a rule resets the current run, while completed runs keep a snapshot of their exact rules so custom scores remain valid on the local leaderboard.

## Audio

Snakebyte generates its soundtrack and effects locally with Web Audio — no audio files and no network requests. A shared synth voice (`src/game/synth.ts`) runs detuned oscillator pairs through a lowpass ADSR with optional vibrato, feeding a procedural convolution room, and the whole score is glued together by a bus compressor so the mix stays clean. The arrangement uses dual-oscillator filtered leads, walking/funk/galloping basslines, counter-harmony, arpeggios, and mode-specific percussion grooves:

- **Easy — *Meadow Walk*** (warm C-major / F-Lydian pastoral groove, triangle + sine shimmer)
- **Medium — *Neon Groove*** (syncopated D-Dorian 16-bit synth-funk with resonant lowpass sawtooth pluck)
- **Hard — *Boss Overdrive*** (dramatic E-harmonic-minor cyber boss theme with detuned lead and double-kick percussion)

Selecting a difficulty mode plays that mode's signature musical preview flourish and restarts its multi-voice theme from bar 1; the title screen plays a warm cabinet mix, and music fades out on pause, game over, and victory. Interface effects (eat, golden apple, wall hit, game over, purchase chime, unlock fanfare, level-up) are built from the same voice and reverb send so they sit in the same space as the music. **Sound** and **Music** have separate on/off controls in the header and in Settings.

## Survival pay

Staying alive is money. Every 10 seconds of a live run banks 3 coins, weighted
by difficulty (×1.5 on Medium, ×2 on Hard) and capped at 10 minutes per run so an
idle snake cannot farm the shop. The cabinet HUD shows the live clock and the
coins earned so far; the run summary repeats both, and the total is added to the
run's normal score and apple rewards. Two achievements track it: **Still
Breathing** (60 seconds in one run) and **Marathon** (10 minutes in total).

## Chat

A collapsible chat dock sits above the cabinet, and it is deliberately minimal:
one collapsed row (status + unread count), and one open panel with a nickname
line, a compact one-line-per-message log, and a single compose row whose trophy
button shares your last score. A shared score appears as a small highlighted
inline badge rather than a full card, and there is no separate header, footer, or
privacy block to read through.

Snakebyte has **two lobbies**, and the dock switches between them:

- **This device** — always available, never touches the network, and shares
  nothing with anyone. This is what follows:

- messages live in the same guarded storage adapter as progress and scores, so a
  hand-edited entry is re-validated before it can render (kind, nickname ≤ 16
  chars, text ≤ 160 chars, bounded score card, 12-hour retention, 48-message
  ring buffer);
- open tabs sync through the browser's `storage` event, and in-page sends notify
  the dock directly, so two tabs on the same device chat in real time;
- device chat has no transport at all: XHR, WebSocket, EventSource, and beacon
  remain denied outright, and the CSP allows one host that device chat never
  uses.

**World** is the shared lobby, and it needs an account:

- reading or posting requires a signed-in email account, so every message has a
  real author. `sender` defaults to `auth.uid()` and a row-level policy rejects
  any other value, so a nickname cannot be forged;
- messages live in `public.snakebyte_messages` with RLS forced, are readable by
  any signed-in player, and expire after 12 hours (`expires_at`, enforced in the
  read policy as well as by a prune function);
- the database also re-checks length limits, so the client's validation is a
  courtesy, not the boundary;
- every incoming row is re-validated with the same `normalizeChatMessage` used
  for local history, so a malformed or expired row is dropped rather than shown.

**Why polling and not Realtime.** The firewall forbids WebSockets, and rather
than punch a second hole the shared lobby polls over the same allow-listed
`fetch` on a 4-second interval. That is also the more robust choice across the
unreliable links this feature exists for: a dropped socket has to be
re-established and the events in between are simply lost, whereas a poll just
asks again for everything newer than the last id it saw. Only ids above that
cursor are fetched, so a busy lobby costs one small request per tick.

**A honest note about reachability from mainland China.** There is no Supabase
region inside mainland China, and connectivity from there is reported as
intermittent rather than reliably blocked. The world lobby is built to degrade
instead of fail — a failed poll shows "Reconnecting" and retries, and device chat
keeps working offline throughout — but players behind an unreliable route may
see the lobby reconnect often. Nothing here can fix the network path.

If you later want a real multiplayer lobby, the validation and rate-limit layer
in `src/game/chat.ts` is transport-free — only `src/game/localChat.ts` would need
a new backend, and the security allowlists in `scripts/security-check.mjs` would
need a matching entry.

## Accounts and cross-device saves

**Optional, and off unless you ask for it.** Settings → Account offers email and
password sign-in; the same button creates the account the first time, so there is
no separate registration step. Signed out — the default — the game makes no
network requests at all and progress lives only in this browser.

Signing in merges this device's save with the account's:

- **The more advanced save wins as a whole.** XP decides first, then coins,
  lifetime runs and apples, then best score. Individual fields are never mixed
  between devices, because a save with one device's XP and another's inventory
  could contain items that were never actually earned.
- **Scores are unioned by run id**, keeping the higher score for duplicates. A
  finished run cannot conflict, so nothing is discarded.
- **Everything from the server is re-validated** with the same
  `normalizeProgress`/`normalizeScore` functions that guard local saves. A
  hand-edited row can clamp numbers but cannot grant unknown skins, fake a score
  the rules do not pay out, or exceed the leaderboard cap.
- **Failures never cost progress.** If the network is down, signing in reports it
  and the device keeps playing from its own save. Signing out leaves the local
  save exactly as it was.

Row-level security in Postgres is what actually protects one player's save from
another: policies require `auth.uid() = user_id` on read, insert, and update,
with RLS forced and `anon` revoked. The client-side firewall and CSP are defense
in depth, not the boundary.

Configuration lives in `src/game/account.ts` (`SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY` — both public by design). The publishable key grants
only what RLS allows; a service-role key must never be shipped, and the security
audit fails the build if one appears.

## Languages

Switch between **English**, **繁體中文**, **日本語**, **한국어**, **Español**, **Français**, **Deutsch**, and **Português** at any time from the globe selector in the header. Every HUD label, mode soundtrack badge, manual, rulebook control, leaderboard filter, and Easter egg toast translates immediately and persists locally in the browser.

## Easter eggs

A few cabinet secrets are hidden in plain sight: a classic code, a secret word, a title ritual, a palette order, a golden-apple streak, and the build-stamp taps that open Nightmare Mode. They unlock temporary pixel toasts, sound, screen pulses, and—when a run is active—particle bursts. Rainbow mode cycles the snake through the full palette without restarting the game.

## Build integrity

Every application change changes the production bundle fingerprint. A SHA-256 seal over the built inline JavaScript and marked application CSS (`data-snakebyte-style`) is generated and embedded directly into `dist/index.html` automatically during `npm run build`:

```sh
npm run build
```

Older releases loaded `./integrity.js` separately; deploying without `integrity.js` or from a subpath made the app show “build seal is missing or invalid.” That was a build-integrity warning, **not** a missing account, login, or client.

The app reads the embedded seal and verifies it before it mounts. No account or client is required, and `dist/integrity.js` is only a generated audit mirror (pass `--write-source` to `scripts/seal.mjs` if you explicitly want to sync `index.html` and `public/integrity.js` in source). Marking the application stylesheet with `data-snakebyte-style` ensures browser extensions such as Dark Reader or Stylus do not trigger false resets. If any delivered application script or stylesheet character is modified or unsealed, the app clears the local leaderboard and settings, returns to defaults, and disables persistence for that session (**Reset mode**). When a newly sealed release replaces an older build, old baseline progress is cleared while keeping persistence enabled for new runs in the current session.

## Implementation

`src/App.tsx` owns the cabinet and its ready, playing, paused, game-over, and victory states. It stores up to 20 validated local run records, which feed the cabinet table, the full local leaderboard, and the personal-best display. `src/game/engine.ts` handles fixed-step simulation independently of rendering. `src/components/GameCanvas.tsx` interpolates sprite movement using `requestAnimationFrame`, caches the board background, and caps render resolution at 2x device density. React does not rerender for animation frames.

Taking damage (wall or body) jolts the whole cabinet: a decaying camera shake with a slight roll on the canvas, a short red vignette, a harder shake when more fragments are lost, and a gentler rattle for bumps absorbed during grace. Reduced-motion preferences turn the jolt and vignette off.

Swipes use native non-passive touch listeners for reliable mobile steering, while Pointer Events handle mouse and pen input. Rendering stops when paused or idle. Leaving the tab pauses the active run and suspends Web Audio playback. Reduced-motion preferences disable screen shake, particle rendering, and decorative animation. Native fullscreen includes an in-page fallback.

## Verify

```sh
npm test
npm run typecheck
npm run build
npm run security-check
npx playwright install chromium
npm run test:e2e
```

Engine tests cover all difficulties, buffered input, collision handling, bonuses, victory, pause, restart, and frame-rate independence. Color tests cover safe hex validation and derived pixel-art shades; Easter egg tests cover hidden sequences and golden-streak logic; music tests cover note conversion, arrangement length, and phase mixing; rule tests cover validation, presets, and custom scoring. Static security tests inspect the CSP, headers, dependencies, and source for unsafe primitives; account and room-chat tests cover the merge rules, hostile server payloads, the login panel's markup, the lobby switcher, and the poller's scheduling behaviour. The browser suite runs the production bundle and verifies that remote requests and string-to-HTML injection are blocked. Browser tests exercise keyboard and real touch input, local leaderboard persistence and management, audio preferences, fullscreen, dialogs, responsive layouts, and the absence of shared network features.

`npm run preview` serves the production build. The `dist` directory can be deployed to a static web host.

## Assets

Original forest and snake key art is in `public/images/snakebyte-forest.webp`. Press Start 2P, IBM Plex Mono, and Space Grotesk are embedded in `src/fonts.css` under the SIL Open Font License. License files are in `public/fonts`. The app makes no external network requests and does not load third-party runtime code.
