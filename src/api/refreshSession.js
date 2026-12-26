import axios from 'axios';
import { API_CONFIG } from './config';
import { AppError, normalizeError } from './errorHandler';
import { tokenStorage } from './tokenStorage';

let inFlight = null;

async function requestRefresh() {
  const csrf = tokenStorage.getCsrfToken();
  if (!csrf) throw new AppError('Your session has expired. Please sign in again.', { status: 401 });
  try {
    const { data } = await axios.post(`${API_CONFIG.baseURL}/auth/refresh-token`, null, {
      headers: { 'X-CSRF-Token': csrf },
      withCredentials: true,
      timeout: API_CONFIG.timeout,
    });
    tokenStorage.setTokens(data.data);
    return data.data.accessToken;
  } catch (error) {
    throw normalizeError(error);
  }
}

/**
 * Each refresh token works once, and reusing one revokes the session. So only
 * one refresh may run at a time: per tab (shared promise) and across tabs
 * (Web Locks).
 */
export function refreshSession() {
  inFlight ??= (navigator.locks ? navigator.locks.request('rp-refresh', requestRefresh) : requestRefresh()).finally(() => {
    inFlight = null;
  });
  return inFlight;
}
