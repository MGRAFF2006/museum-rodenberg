/**
 * Client-side authentication utilities.
 *
 * Handles login via the server-side `/api/login` endpoint and stores the
 * session token in sessionStorage. Provides `authFetch` as a drop-in
 * replacement for `fetch` that automatically attaches the Bearer token.
 */

const TOKEN_KEY = 'admin-auth-token';

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

let currentLogin = 0;

/** Ignore the answer to a login that is still under way. */
export function cancelLogin(): void {
  currentLogin++;
}

/**
 * Attempt to log in with the given password. Returns true on success.
 */
export async function login(password: string): Promise<boolean> {
  const thisLogin = ++currentLogin;
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });

    if (!response.ok) return false;

    const data = await response.json();
    if (data.token && thisLogin === currentLogin) {
      setToken(data.token);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Log out the current session (server + client).
 */
export async function logout(): Promise<void> {
  cancelLogin();
  const token = getToken();
  if (token) {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Ignore network errors on logout
    }
  }
  clearToken();
}

let askForLogin: (() => Promise<boolean>) | undefined;
let pendingLogin: Promise<boolean> | undefined;

/** Register how to ask for a new login when a session expires during work. */
export function setLoginPrompt(prompt: (() => Promise<boolean>) | undefined): void {
  askForLogin = prompt;
}

/**
 * Wrapper around `fetch` that attaches the auth token automatically.
 * If the server responds with 401, the token is cleared and the request
 * continues after a new login. Without one the caller gets the 401.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const send = () => {
    const token = getToken();
    const headers = new Headers(init?.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(input, { ...init, headers });
  };

  const usedToken = getToken();
  const response = await send();
  if (response.status !== 401) return response;

  // Another request may have renewed the session in the meantime.
  if (getToken() === usedToken) clearToken();
  if (!getToken()) {
    pendingLogin ??= askForLogin?.().finally(() => { pendingLogin = undefined; });
    if (!await pendingLogin) return response;
  }
  return send();
}
