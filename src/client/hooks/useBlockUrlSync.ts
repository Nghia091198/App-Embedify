import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { applyBlockParam, normalizeBlockNumber, parseBlockNumber } from '@/client/app/routes';

interface UseBlockUrlSyncInput {
  ready: boolean;
  blockCount: number;
  activeBlockIndex: number;
}

export function useBlockUrlSync({ ready, blockCount, activeBlockIndex }: UseBlockUrlSyncInput): void {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready) return;
    const wanted = normalizeBlockNumber(blockCount > 0 ? activeBlockIndex + 1 : null, blockCount);
    if (parseBlockNumber(search) === wanted) return;
    void navigate({ pathname, search: applyBlockParam(search, wanted) }, { replace: true });
  }, [ready, blockCount, activeBlockIndex, pathname, search, navigate]);
}
