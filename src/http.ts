import axios from "axios";
import config from "./config";
import { $alert } from "./components/ws-alert/ws-alert";
import { activeToken } from "./accounts";
import { endSession } from "./session";

/**
 * Signing in is the one place a 401 is about what was typed rather than the
 * session: these three answer it for a wrong password, a wrong code, or a
 * challenge that has expired. They all run before a token exists, so the token
 * check below would cover them on its own — they are named as well because a
 * rule this broad should not rest on that staying true.
 */
const LOGIN_PATHS = ["auth/login", "auth/2fa", "auth/2fa/recover"];

function isLoginRequest(url: string) {
  return LOGIN_PATHS.includes(url.replace(/^\/+/, ""));
}

export const $http = axios.create({
  baseURL: config.serverUrl,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "oc-token": activeToken()
  }
});

/**
 * Config for a request sent as an account other than the one in front, used to
 * keep a background account's session alive and to find out whose a freshly
 * issued token is. `background` is read by the interceptor below: a 401 for an
 * account the user is not looking at must not sign them out of the one they are.
 */
export function asAccount(token: string) {
  return { headers: { "oc-token": token }, background: true } as any;
}

/**
 * Use this token on every following request. The instance reads the token once
 * at startup, so anything that issues a new one mid-session has to put it here
 * or the next request goes out with the dead one. Storing it against an account
 * is the caller's job: only they know which account it belongs to.
 */
export function setAuthToken(token: string) {
  const headers = $http.defaults.headers as any;
  headers["oc-token"] = token;
  if (headers.common) headers.common["oc-token"] = token;
}

/**
 * Ably connection id of this tab. The api echoes it back on the events it
 * publishes, which is how a tab tells its own changes from another device's.
 */
export function setConnectionId(id: string) {
  const headers = $http.defaults.headers as any;
  if (id) {
    headers["oc-connection"] = id;
    if (headers.common) headers.common["oc-connection"] = id;
  } else {
    delete headers["oc-connection"];
    if (headers.common) delete headers.common["oc-connection"];
  }
}

$http.interceptors.response.use((response) => {
  /**
   * An endpoint this server does not have answers 200 with a body that carries
   * the real status, so a client talking to an older api sees success and
   * assigns an empty payload over its state. Treat a failing status in the body
   * as the failure it describes.
   */
  const bodyStatus = (response.data as any)?.status;
  if (typeof bodyStatus === "number" && bodyStatus >= 400) {
    return Promise.reject({
      response: { status: bodyStatus, data: { error: (response.data as any)?.message || `Request failed (${bodyStatus}).` } }
    });
  }

  if (response.data) {
    if (response.data.message) {
      $alert.success(response.data.message);
    } else if (response.data.info) {
      $alert.info(response.data.info);
    } else if (response.data.warning) {
      $alert.warning(response.data.warning);
    }
  }

  return response.data;
}, (error) => {
  /**
   * Every authenticated endpoint answers 401 for one reason: the token is
   * missing or no longer valid. There is nothing to refresh — the api has no
   * such endpoint and says none is needed — so the session is over and the only
   * way on is a fresh sign-in. Leaving it to the caller instead strands the tab
   * in an app where every later request fails the same way, each one toasting
   * the same refusal.
   *
   * The error carries on to the caller either way: loading buttons still have a
   * rejection to stop on, and swallowing it here would hand them a success.
   */
  const config = error?.config as { url?: string; background?: boolean } | undefined;
  if (
    error?.response?.status === 401 &&
    activeToken() &&
    !config?.background &&
    !isLoginRequest(config?.url ?? "")
  ) {
    endSession({ expired: true });
  }

  return Promise.reject(error);
});

/**
 * Show the API's error message, or a plain explanation when the request never
 * got a response (timeout, offline, server down).
 */
export function alertRequestError(res: any) {
  if (res?.response) {
    const { data, status } = res.response;
    if (typeof data === "object" && data?.error) return $alert.error(data.error);
    return $alert.error(`Request failed (${status}).`);
  }

  if (res?.code === "ECONNABORTED" || res?.code === "ETIMEDOUT") {
    return $alert.error("The server took too long to respond. Please try again.");
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return $alert.error("You're offline.");
  }
  if (res?.request) {
    return $alert.error("Could not reach the server. Please try again.");
  }
}

/**
 * Deleting a file clip, or a folder holding one, takes the object out of the
 * storage server first. When storage is disconnected that step is what fails,
 * so say so instead of repeating the api's generic rejection. A wrong password
 * already explains itself, so that message is left alone.
 */
export function alertDeleteError(res: any, storageConnected: boolean) {
  const apiError = String(res?.response?.data?.error ?? "");
  if (!storageConnected && res?.response && !/password/i.test(apiError)) {
    return $alert.error("File storage is disconnected, so the files could not be removed. Reconnect it in Settings, then try again.");
  }
  return alertRequestError(res);
}
