/**
 * Firebase Realtime Database configuration for Snakebyte live chat.
 *
 * Replace every placeholder below with the values from your Firebase project
 * (Console → Project settings → Your apps → SDK setup and configuration).
 * Only `databaseURL` is used: the chat talks to the Realtime Database REST and
 * Server-Sent-Events endpoints directly, so no Firebase SDK ships to players.
 *
 * The default Realtime Database security rules for the `rooms` node live in
 * `firebase/database.rules.json`; publish them from the Firebase console
 * before opening the chat to players.
 *
 * While any value still contains a `YOUR` placeholder, the chat panel renders
 * a "not configured" state and makes no network requests at all.
 */
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
} as const;

/** Single public lobby; change it to split players into separate rooms. */
export const LIVE_CHAT_ROOM = "lobby";

/** Database path holding the message list for the room. */
export const LIVE_CHAT_PATH = `/rooms/${LIVE_CHAT_ROOM}/messages`;

/** Origin the application firewall and Content-Security-Policy allow. */
export const LIVE_CHAT_ORIGIN = new URL(firebaseConfig.databaseURL).origin;

const PLACEHOLDER = /(?:YOUR[-_]|example\.(?:com|org|net))/i;

/** True once the database URL is replaced with a real project URL. */
export function isLiveChatConfigured(): boolean {
  const url = firebaseConfig.databaseURL;
  if (PLACEHOLDER.test(url) || PLACEHOLDER.test(firebaseConfig.projectId)) return false;
  return /^https:\/\/[a-z0-9.-]+$/i.test(url);
}
