import { useCallback, useState } from 'react';
import { setApiOrgContext } from '@/client/lib/apiClient';
import { LOGGED_OUT_LANDING, logout, SWITCH_SHOP_URL } from '@/client/services/authService';
import { clearOrgSwitchMemory } from '@/client/utils/orgLanding';

export const LOGOUT_FAILED_MESSAGE = 'Không đăng xuất được, thử lại.';

export function useAccountActions() {
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signOut = useCallback(async () => {
    setSigningOut(true);
    setError(null);
    const r = await logout();
    if (!r.ok) {
      setSigningOut(false);
      setError(LOGOUT_FAILED_MESSAGE);
      return;
    }
    setApiOrgContext(null);
    clearOrgSwitchMemory();
    window.location.replace(LOGGED_OUT_LANDING);
  }, []);

  const switchShop = useCallback(() => {
    clearOrgSwitchMemory();
    window.location.assign(SWITCH_SHOP_URL);
  }, []);

  return { signOut, switchShop, signingOut, error };
}
