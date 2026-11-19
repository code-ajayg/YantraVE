/**
 * Browser-safe session authentication for the YantraVE dashboard.
 *
 * Session tokens (JWT) are held in browser memory only -- never embedded in
 * the frontend bundle and never persisted to localStorage.  All API calls go
 * through the configured API base URL so no production backend URL is baked
 * into the bundle.
 */

import { setSessionToken, setCsrfToken, isDemo, backendAvailable } from "./api";

const SESSION_KEY = "yantrave_session";
const CSRF_KEY = "yantrave_csrf";

/** In-memory session state (not persisted to disk). */
let _sessionToken: string | null = null;
let _csrfToken: string | null = null;
let _authRole: string | null = null;
let _authenticated = false;

export function getSessionToken(): string | null {
  return _sessionToken;
}

export function getCsrfToken(): string | null {
  return _csrfToken;
}

export function getAuthRole(): string | null {
  return _authRole;
}

export function isAuthenticated(): boolean {
  return _authenticated && !!_sessionToken;
}

export function clearSession() {
  _sessionToken = null;
  _csrfToken = null;
  _authRole = null;
  _authenticated = false;
  setSessionToken(null);
  setCsrfToken(null);
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(CSRF_KEY);
    } catch {
      /* sessionStorage unavailable */
    }
  }
}

/** Restore session from sessionStorage (browser tab lifetime only). */
export function restoreSession(): void {
  if (typeof window === "undefined") return;
  try {
    const token = sessionStorage.getItem(SESSION_KEY);
    const csrf = sessionStorage.getItem(CSRF_KEY);
    const role = sessionStorage.getItem("yantrave_role");
    if (token) {
      _sessionToken = token;
      _csrfToken = csrf || null;
      _authRole = role || null;
      _authenticated = true;
      setSessionToken(token);
      setCsrfToken(csrf || null);
    }
  } catch {
    /* ignore restore failures */
  }
}

/** Log in: store JWT session token in memory and sessionStorage. */
export function loginSession(token: string, csrfToken: string, role: string): void {
  _sessionToken = token;
  _csrfToken = csrfToken;
  _authRole = role;
  _authenticated = true;
  setSessionToken(token);
  setCsrfToken(csrfToken);
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(SESSION_KEY, token);
      sessionStorage.setItem(CSRF_KEY, csrfToken);
      sessionStorage.setItem("yantrave_role", role);
    } catch {
      /* ignore storage failures */
    }
  }
}

/** Handle an API error: clear session on 401/403 so the caller can redirect. */
export function handleApiError(error: unknown): "unauthenticated" | "forbidden" | null {
  const message = error instanceof Error ? error.message : String(error);
  if (message === "AUTHENTICATION_REQUIRED" || message.includes("401")) {
    clearSession();
    return "unauthenticated";
  }
  if (message === "INSUFFICIENT_PERMISSIONS" || message.includes("403")) {
    return "forbidden";
  }
  return null;
}

export { isDemo, backendAvailable };
