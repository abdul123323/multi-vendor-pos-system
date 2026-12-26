/**
 * Centralised error normalisation. Every error thrown by a service — real or
 * mock — is converted into an AppError so UI code can rely on one shape:
 *   { message, status, code, fieldErrors }
 *
 * When the backend error format is documented, adjust `extractMessage` and
 * `extractFieldErrors` to match it.
 */
export class AppError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', fieldErrors = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

// The backend's error format is not documented; these cover the common shapes.
// Confirm against the output of scripts/capture-api-shapes.mjs.
const asText = (v) => (typeof v === 'string' && v && !v.startsWith('<') ? v : null);
const extractMessage = (data) => asText(data?.message) || asText(data?.error?.message) || asText(data?.error) || asText(data?.detail);

const extractFieldErrors = (data) => {
  const errors = data?.errors || data?.error?.details || data?.fieldErrors;
  if (!errors) return null;
  if (!Array.isArray(errors)) return errors;
  return Object.fromEntries(
    errors.map((e) => [String(e.field ?? e.path ?? '').replace(/^body\./, ''), e.message]).filter(([k, m]) => k && m),
  );
};

export function normalizeError(error) {
  if (error instanceof AppError) return error;
  if (error?.isAxiosError) {
    if (error.code === 'ECONNABORTED') return new AppError('The request timed out. Please try again.', { code: 'TIMEOUT' });
    if (!error.response) return new AppError('Network error — check your connection.', { code: 'NETWORK' });
    const { status, data } = error.response;
    const fallback = {
      400: 'The request was invalid.',
      401: 'Your session has expired. Please sign in again.',
      403: 'You do not have permission to perform this action.',
      404: 'The requested resource was not found.',
      422: 'Please correct the highlighted fields.',
      500: 'Server error. Please try again later.',
    }[status];
    return new AppError(extractMessage(data) || fallback || 'Something went wrong.', {
      status,
      code: `HTTP_${status}`,
      fieldErrors: extractFieldErrors(data),
    });
  }
  return new AppError(error?.message || 'Something went wrong.');
}

export const getErrorMessage = (error) => normalizeError(error).message;
