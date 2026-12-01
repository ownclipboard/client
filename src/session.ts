/**
 * Ending a session, from the two places that can end one: the user asking to
 * sign out, and the api answering 401 to a request that carried a token.
 *
 * It lives apart from the auth store because `http.ts` needs it too, and the
 * store reaches the api through `http.ts` — importing the store there would
 * close a circle. Nothing here touches anything but storage and the address bar.
 */
import { $localStorage, $sessionStorage } from "./stores/native";

/** Set on the way out so the sign-in page can say why it is being shown. */
const EXPIRED_KEY = "sessionExpired";

let ending = false;

/**
 * Drop this browser's session and go back to the sign-in page. `expired` marks
 * the sessions the api ended rather than the user, which reads differently on
 * arrival: one of them the user did not ask for.
 */
export function endSession(options: { expired?: boolean } = {}) {
  // Requests in flight can each come back 401. The first one wins; the rest
  // would otherwise re-enter this while the page is already on its way out.
  if (ending) return;
  ending = true;

  $localStorage.remove("token");
  $localStorage.remove("tabs");
  $sessionStorage.remove("currentTab");

  // Session storage survives the reload below, which a toast would not.
  if (options.expired) $sessionStorage.set(EXPIRED_KEY, true);

  window.location.href = "/";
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
