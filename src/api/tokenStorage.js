/**
 * Session secrets.
 * - Access token: kept in memory only.
 * - Refresh token: HTTP-only cookie set by the backend (never visible to JS).
 * - CSRF token: required by POST /auth/refresh-token, so it must survive reloads.
 *   localStorage with "Remember me", otherwise sessionStorage.
 */
const CSRF = 'rp-csrf-token';
let accessToken = null;

// Remove tokens written by earlier versions of the app
localStorage.removeItem('rp-access-token');
localStorage.removeItem('rp-refresh-token');

export const tokenStorage = {
  getAccessToken: () => accessToken,
  getCsrfToken: () => sessionStorage.getItem(CSRF) || localStorage.getItem(CSRF),
  setTokens: ({ accessToken: access, csrfToken, remember } = {}) => {
    if (access) accessToken = access;
    if (!csrfToken) return;
    // On refresh `remember` is undefined: stay in whichever storage is in use
    const useSession = remember === undefined ? !!sessionStorage.getItem(CSRF) : !remember;
    (useSession ? localStorage : sessionStorage).removeItem(CSRF);
    (useSession ? sessionStorage : localStorage).setItem(CSRF, csrfToken);
  },
  clear: () => {
    accessToken = null;
    localStorage.removeItem(CSRF);
    sessionStorage.removeItem(CSRF);
  },
};
