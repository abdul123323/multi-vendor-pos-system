import axios from 'axios';
import { API_CONFIG } from './config';
import { normalizeError } from './errorHandler';
import { refreshSession } from './refreshSession';
import { tokenStorage } from './tokenStorage';

/** Shared Axios instance for all real API services. */
const axiosClient = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  withCredentials: true, // refresh-token cookie
  headers: { Accept: 'application/json' },
});

/** Routes the Postman collection marks "Tenant context: required" */
const TENANT_ROUTES = /^\/(businesses\/current|permissions|roles|employees(?!\/accept-invitation)|features|subscriptions|audit-logs)(\/|\?|$)/;
/** A 401 from these means bad input, not an expired access token */
const PUBLIC_AUTH = /^\/auth\/(login|register|refresh-token|forgot-password|reset-password|verify-email|resend-verification)/;

let getBusinessId = () => null;
export const registerTenantProvider = (fn) => {
  getBusinessId = fn;
};

axiosClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const businessId = getBusinessId();
  if (businessId && TENANT_ROUTES.test(config.url)) config.headers['X-Business-Id'] = businessId;
  return config;
});

const endSession = () => {
  tokenStorage.clear();
  window.dispatchEvent(new CustomEvent('rp:unauthorized'));
};

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || !original || original._retry || PUBLIC_AUTH.test(original.url)) {
      return Promise.reject(normalizeError(error));
    }
    original._retry = true;
    try {
      await refreshSession();
    } catch (refreshError) {
      // Network or server trouble must not sign the user out
      if (refreshError.status === 401 || refreshError.status === 403) endSession();
      return Promise.reject(refreshError);
    }
    return axiosClient(original);
  },
);

export default axiosClient;
