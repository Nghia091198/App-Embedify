import { createContext, useContext } from 'react';
import type { AuthMeResponse } from '@/shared/types/adminApi';

export const MerchantContext = createContext<AuthMeResponse | null>(null);

export function useMerchant(): AuthMeResponse {
  const merchant = useContext(MerchantContext);
  if (!merchant) throw new Error('useMerchant phải nằm trong MerchantProvider');
  return merchant;
}
