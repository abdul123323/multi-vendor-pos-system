import { useCallback, useEffect, useState } from 'react';
import { API_CONFIG } from '@/api/config';
import { tokenStorage } from '@/api/tokenStorage';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { ErrorState, PageSkeleton } from './ui';

/**
 * After a reload the access token is gone, so the saved session is verified
 * with the backend (refresh cookie → /auth/me) before any page renders.
 */
export function SessionGate({ children }) {
  const [state, setState] = useState({ ready: API_CONFIG.useMock, error: null });

  const restore = useCallback(async () => {
    const store = useAuthStore.getState();
    if (!tokenStorage.getCsrfToken()) {
      store.logout();
      return setState({ ready: true, error: null });
    }
    setState({ ready: false, error: null });
    try {
      store.setSession(await authService.me());
      setState({ ready: true, error: null });
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        tokenStorage.clear();
        store.logout();
        setState({ ready: true, error: null });
      } else setState({ ready: false, error });
    }
  }, []);

  useEffect(() => {
    if (!API_CONFIG.useMock) restore();
  }, [restore]);

  if (state.error) return <div className="p-6"><ErrorState error={state.error} onRetry={restore} /></div>;
  if (!state.ready) return <div className="p-6"><PageSkeleton /></div>;
  return children;
}
