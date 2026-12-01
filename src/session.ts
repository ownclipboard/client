/**
 * Leaving an account: switching to another one, and ending the one in front.
 *
 * It lives apart from the auth store because `http.ts` needs it too, and the
 * store reaches the api through `http.ts` — importing the store there would
 * close a circle. Nothing here touches anything but storage and the address bar.
 */
import { $localStorage, $sessionStorage } from "./stores/native";
import { activeId, allAccounts, forgetAccount, isAccountListKey, liveAccounts, markExpired, setActive } from "./accounts";

/** Set on the way out so the sign-in page can say why it is being shown. */
const EXPIRED_KEY = "sessionExpired";

/** Where the token lived when a browser could only hold one account. */
const LEGACY_TOKEN = "token";

/** Where a switch lands. The account in front owns the page being left behind. */
const HOME = "/clipboard";

let leaving = false;

/**
 * Every exit goes through here. Requests in flight can each come back 401, and
 * a cross-tab change can arrive alongside one, so the first to leave wins and
 * the rest are ignored while the page is already on its way out.
 */
function leaveTo(url: string) {
  if (leaving) return;
  leaving = true;
  window.location.href = url;
}

/** Which folder a tab is on is per account, so one does not open on another's. */
export function tabKeyFor(publicId: string) {
  return publicId ? `currentTab:${publicId}` : "currentTab";
}

/**
 * Put this tab on another signed-in account.
 *
 * By full page load, not in place. Every store in the app is module state
 * holding one account's clips, folders and spaces, and a reload is the one way
 * to be sure none of it survives into the next account's screen. It costs about
 * what signing in costs, which is the right trade for not showing one account's
 * data under another's name.
 */
export function switchAccount(publicId: string) {
  setActive(publicId);
  leaveTo(HOME);
}

/**
 * Finish with the account in front. `expired` marks the ones the api ended
 * rather than the user: those keep their row, so the switcher can say so and
 * offer a way back, while a deliberate sign-out forgets the account outright.
 *
 * Another account still being signed in changes where this lands. The browser
 * is not signed out, only this account is, so it goes there rather than to the
 * sign-in page.
 */
export function endSession(options: { expired?: boolean } = {}) {
  const id = activeId();

  if (id) {
    if (options.expired) markExpired(id);
    else forgetAccount(id);
  } else {
    // Nothing in the registry: a token from before there was one.
    $localStorage.remove(LEGACY_TOKEN);
  }

  $sessionStorage.remove(tabKeyFor(id));

  // Whichever account is still usable, which the one just finished with is not:
  // forgetting drops its row and expiring marks it. Asking for "another" one
  // instead would skip the obvious candidate, because dropping the active
  // account already rolls `activeId` over to it.
  const next = liveAccounts()[0];
  if (next) {
    setActive(next.publicId);
    return leaveTo(HOME);
  }

  // Session storage survives the reload below, which a toast would not.
  if (options.expired) $sessionStorage.set(EXPIRED_KEY, true);
  leaveTo("/");
}

/**
 * Whether this page load followed a session the api ended. Answers once: the
 * notice belongs to the arrival, not to every later visit in the same tab.
 */
export function tookExpiredSession() {
  const expired = !!$sessionStorage.get(EXPIRED_KEY);
  if (expired) $sessionStorage.remove(EXPIRED_KEY);
  return expired;
}

/**
 * The account list is shared by every tab, so another tab can sign out of the
 * account this one is showing, leaving it holding a token that is gone. Storage
 * events reach only the tabs that did not make the change, which is exactly the
 * set that has to react.
 *
 * A tab that had no account when it loaded never reacts: the sign-in and signup
 * pages are not waiting on a session, and must not be navigated out from under
 * someone halfway through typing.
 */
const startedOn = typeof window === "undefined" ? "" : activeId();

if (typeof window !== "undefined" && startedOn) {
  window.addEventListener("storage", (event) => {
    if (!isAccountListKey(event.key)) return;
    if (allAccounts().some((a) => a.publicId === startedOn && !a.expired)) return;

    const next = liveAccounts()[0];
    if (next) {
      setActive(next.publicId);
      return leaveTo(HOME);
    }
    leaveTo("/");
  });
}
