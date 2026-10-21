import { useCallback } from 'react';
import type { WidgetConfigParsed, WidgetContentType } from '@/shared/types/widget';
import { api } from '@/client/lib/apiClient';
import { useSWRResource } from '@/client/hooks/useSWRResource';

export type ReloadConfigOptions = { silent?: boolean };

export interface AdminConfigPayload {
  config: WidgetConfigParsed | null;
  configured_blocks: Record<WidgetContentType, boolean>;
}

const EMPTY_CONFIGURED: Record<WidgetContentType, boolean> = {
  article: false,
  page: false,
  product: false,
};

export function useConfig() {
  const fetchConfig = useCallback(async (): Promise<AdminConfigPayload> => {
    const r = await api.get<{
      config?: WidgetConfigParsed;
      configured_blocks?: Partial<Record<WidgetContentType, boolean>>;
    }>('/api/admin/config', { cache: 'no-store' });
    if (!r.ok || !r.data) return { config: null, configured_blocks: { ...EMPTY_CONFIGURED } };
    const j = r.data;
    const cb = j.configured_blocks ?? {};
    return {
      config: j.config ?? null,
      configured_blocks: {
        article: Boolean(cb.article),
        page: Boolean(cb.page),
        product: Boolean(cb.product),
      },
    };
  }, []);

  const { data, loading, revalidate } = useSWRResource<AdminConfigPayload>({
    key: 'admin:config',
    fetcher: fetchConfig,
    staleTimeMs: 60_000,
    revalidateOnFocus: true,
    enabled: true,
  });

  const reload = useCallback(
    async (opts?: ReloadConfigOptions) => {
      await revalidate({ foreground: opts?.silent !== true, force: true });
    },
    [revalidate],
  );

  return {
    config: data?.config ?? null,
    configuredBlocks: data?.configured_blocks ?? EMPTY_CONFIGURED,
    loading,
    reload,
  };
}
