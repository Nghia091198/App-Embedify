import { useCallback, useEffect, useState } from 'react';
import { getThemeStatus } from '@/client/services/themeService';
import type { ThemeStatusResponse } from '@/shared/types/theme';

export interface ThemeStatusState {
  status: ThemeStatusResponse | null;
  loading: boolean;
  /** Đọc lại khai báo (merchant vừa đổi / cập nhật theme). */
  recheck: () => void;
}

export function useThemeStatus(): ThemeStatusState {
  const [status, setStatus] = useState<ThemeStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    void (async () => {
      const r = await getThemeStatus(ctrl.signal);
      if (ctrl.signal.aborted) return;
      setStatus(r.ok && r.data ? r.data : { declaration: null, supported: false, error: 'request_failed' });
      setLoading(false);
    })();
    return () => ctrl.abort();
  }, [attempt]);

  const recheck = useCallback(() => setAttempt((n) => n + 1), []);
  return { status, loading, recheck };
}
