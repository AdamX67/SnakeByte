# Live chat — Firebase Realtime Database setup

Snakebyte ships a collapsible **live chat** sidebar. It stays inert until you
point it at your own Firebase project: with placeholder values the panel shows
a “not configured” notice and makes **zero** network requests.

## 1. Create the database

1. Open the [Firebase console](https://console.firebase.google.com/) and create a project.
2. **Build → Realtime Database → Create Database.** Pick a region and start in
   **locked mode** (the rules below open only the chat path).
3. Copy the database URL, for example
   `https://my-snakebyte-default-rtdb.firebaseio.com`.

## 2. Paste your config

Edit `src/game/firebaseConfig.ts` and replace every `YOUR_…` placeholder:

```ts
export const firebaseConfig = {
  apiKey: "AIza…",
  authDomain: "my-snakebyte.firebaseapp.com",
  databaseURL: "https://my-snakebyte-default-rtdb.firebaseio.com",
  projectId: "my-snakebyte",
  storageBucket: "my-snakebyte.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123",
} as const;
```

Only `databaseURL` is used by the game. No Firebase SDK is bundled: the chat
talks to the documented REST + Server-Sent-Events endpoints directly.

## 3. Allow the one origin in the CSP

The Content Security Policy allow-lists a single `connect-src` origin. Replace
the placeholder with your own database origin in all three places:

- `index.html` (`<meta http-equiv="Content-Security-Policy">`)
- `public/_headers` (Netlify/Cloudflare Pages deploys)
- `firewall/nginx.conf` (self-hosted nginx baseline)

```diff
- connect-src https://YOUR_PROJECT-default-rtdb.firebaseio.com
+ connect-src https://my-snakebyte-default-rtdb.firebaseio.com
```

The runtime application firewall reads the same value from
`firebaseConfig.databaseURL` and rejects any other fetch, XHR, WebSocket,
EventSource, or beacon call.

## 4. Publish the database rules

Copy `firebase/database.rules.json` into **Realtime Database → Rules**, or:

```sh
firebase deploy --only database
```

The rules let anyone read `rooms/*/messages`, let clients append messages that
match the validated shape (nickname ≤ 16 chars, text ≤ 160 chars, bounded score
cards), and deny everything else. Deletes are allowed so clients can prune rows
older than the 12-hour retention window.

## 5. Know the limits

- There is **no authentication**. Anyone with the page can post as any nickname.
  The rules bound the payload shape, not identity or volume.
- Firebase applies its own abuse limits on the free Spark plan; for a public
  lobby consider App Check and per-IP quotas, or run the chat behind a small
  authenticated proxy.
- The nickname is stored in this browser only
  (`bitarcade.snakebyte.v1.chatNick`). Messages and shared score cards are
  public to everyone in the room.
- Keep personal data out of the lobby; the panel says so in the UI.
