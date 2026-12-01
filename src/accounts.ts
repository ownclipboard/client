/**
 * The accounts signed in on this browser.
 *
 * Several can be signed in at once, each holding its own token. The list is
 * shared by every tab, but *which one is active is per tab*: a browser has
 * windows where a phone has one screen, so two tabs can sit on two accounts at
 * the same time, and switching in one must not quietly rewrite what the others
 * are showing while their clip lists and open dialogs still belong to the old
 * one.
 *
 * Holding several costs nothing: tokens are signed for 90 days, dropped after
 * 30 unused, and the api has no refresh. Several accounts is several strings.
 *
 * Nothing here talks to the api or the router. Acting on a change — switching,
 * ending a session — lives in `session.ts`, which is what keeps this importable
 * from `http.ts` without closing a circle.
 */
import { $localStorage, $sessionStorage } from "./stores/native";

export type StoredAccount = {
  /** Stable account id, from `ping` or `GET /account`. The key for everything here. */
  publicId: string;
  username: string;
  email?: string;
  plan?: "free" | "pro" | null;
  token: string;
  /** When the api last answered for this token. Drives the idle keep-alive below. */
  touchedAt: number;
  /** The api refused the token. The row stays, so the switcher can offer to sign in again. */
  expired?: boolean;
};

/** Enough of `AuthUser` to fill a row, from `ping` or `GET /account` alike. */
type AccountLike = {
  publicId: string;
  username: string;
  email?: string | null;
  plan?: "free" | "pro" | null;
};

const LIST_KEY = "accounts";
const LAST_KEY = "lastAccount";
const ACTIVE_KEY = "activeAccount";
/** Where the token lived when a browser could only hold one. */
const LEGACY_KEY = "token";

/**
 * A session is dropped after 30 days unused, and only being used keeps it. An
 * account nobody switches to is not being used, so each is touched once a day.
 * Per page load would be the mobile reading of this and is far too often: a tab
 * is opened many times an hour. It buys time, not immortality — the token's own
 * 90 day expiry cannot be moved, so a row still has to be able to say it ended.
 */
const TOUCH_AFTER = 24 * 60 * 60 * 1000;

/**
 * Whether a cross-tab `storage` event is about the account list. Events arrive
 * for every key in the origin — theme, last used account — and only this one
 * can mean the account a tab is showing has gone.
 */
export function isAccountListKey(key: string | null) {
  return !!key && key.endsWith(LIST_KEY);
}

export function allAccounts(): StoredAccount[] {
  // `getArray`/`setArray` rather than `get`/`set`: only those run the value
  // through JSON, and the plain pair stores an array as the string it casts to.
  const list = $localStorage.getArray<StoredAccount[]>(LIST_KEY, []);
  return Array.isArray(list) ? list : [];
}

function write(list: StoredAccount[]) {
  $localStorage.setArray(LIST_KEY, list);
}

/**
 * The account this tab is on. A tab that has not chosen takes the one last used
 * anywhere, so a new tab opens where the last one left off rather than on
 * whichever row happens to be first.
 */
export function activeId(): string {
  const list = allAccounts();
  const here = $sessionStorage.get(ACTIVE_KEY);
  if (here && list.some((a) => a.publicId === here)) return here;

  const last = $localStorage.get(LAST_KEY);
  if (last && list.some((a) => a.publicId === last)) return last;

  return list[0]?.publicId || "";
}

export function activeAccount(): StoredAccount | undefined {
  const id = activeId();
  return id ? allAccounts().find((a) => a.publicId === id) : undefined;
}

/**
 * The token requests go out with. Before this browser has a registry that is
 * whatever the single account era left behind; adopting it on the first ping is
 * what carries it over.
 */
export function activeToken(): string {
  return activeAccount()?.token || $localStorage.get(LEGACY_KEY) || "";
}

/** Signed in, and not known to have been refused. */
export function liveAccounts() {
  return allAccounts().filter((a) => !a.expired);
}

/** Point this tab, and the next new one, at an account. */
export function setActive(publicId: string) {
  $sessionStorage.set(ACTIVE_KEY, publicId);
  $localStorage.set(LAST_KEY, publicId);
}

/**
 * Record a token and who it belongs to. Called for a fresh login and again on
 * every ping, which is both how a row stays current and how a token from before
 * the registry existed moves into it.
 */
export function rememberAccount(user: AccountLike, token: string) {
  const list = allAccounts();
  const row: StoredAccount = {
    publicId: user.publicId,
    username: user.username,
    email: user.email ?? undefined,
    plan: user.plan,
    token,
    touchedAt: Date.now()
  };

  const at = list.findIndex((a) => a.publicId === user.publicId);
  if (at === -1) list.push(row);
  // `expired` is cleared rather than kept: this token just worked.
  else list[at] = { ...list[at], ...row, expired: false };

  write(list);
  $localStorage.remove(LEGACY_KEY);
  return row;
}

/** Swap the active account's token, for the one a password change hands back. */
export function replaceActiveToken(token: string) {
  const id = activeId();
  const list = allAccounts();
  const at = list.findIndex((a) => a.publicId === id);
  if (at === -1) return;
  list[at] = { ...list[at], token, touchedAt: Date.now(), expired: false };
  write(list);
}

/** The api refused this token. Kept, so the switcher can say so and offer a way back. */
export function markExpired(publicId: string) {
  const list = allAccounts();
  const at = list.findIndex((a) => a.publicId === publicId);
  if (at === -1) return;
  list[at] = { ...list[at], expired: true };
  write(list);
}

export function forgetAccount(publicId: string) {
  write(allAccounts().filter((a) => a.publicId !== publicId));
}

/** Background accounts that have gone a day without the api being asked about them. */
export function staleAccounts() {
  const now = Date.now();
  // The account in front is excluded on purpose: it is being used, which is
  // the thing that holds a session open. Only the others need the reminder.
  const id = activeId();
  return liveAccounts().filter((a) => a.publicId !== id && now - (a.touchedAt || 0) > TOUCH_AFTER);
}
