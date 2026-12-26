/**
 * Runtime API configuration, read from Vite environment variables.
 * See .env.example for available keys.
 */
export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || 20000,
  useMock: import.meta.env.VITE_USE_MOCK === 'true',
  mockDelay: Number(import.meta.env.VITE_MOCK_DELAY ?? 250),
};
