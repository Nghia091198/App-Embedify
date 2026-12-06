import type { ReactNode } from 'react';
import { MerchantContext } from '@/client/stores/merchantStore';
import type { AuthMeResponse } from '@/shared/types/adminApi';

interface MerchantProviderProps {
  merchant: AuthMeResponse;
  children: ReactNode;
}

export function MerchantProvider({ merchant, children }: MerchantProviderProps) {
  return <MerchantContext.Provider value={merchant}>{children}</MerchantContext.Provider>;
}
