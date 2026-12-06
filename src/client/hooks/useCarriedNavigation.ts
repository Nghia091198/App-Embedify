import { useCallback, useMemo } from 'react';
import { type NavigateOptions, type To, useLocation, useNavigate } from 'react-router';
import { carryHaravanSearch } from '@/client/app/routes';

export function useCarriedNavigation() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const carriedSearch = useMemo(() => carryHaravanSearch(search), [search]);

  const toLocation = useCallback(
    (pathname: string): To => ({ pathname, search: carriedSearch }),
    [carriedSearch],
  );

  const go = useCallback(
    (pathname: string, options?: NavigateOptions) => {
      void navigate(toLocation(pathname), options);
    },
    [navigate, toLocation],
  );

  return { toLocation, go };
}
