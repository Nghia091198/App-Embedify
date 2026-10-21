import { useCallback } from 'react';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { type AdminConfig, getConfig, NO_CONFIGURED_BLOCKS } from '@/client/services/configService';

export type ReloadConfigOptions = { silent?: boolean };

/** Cấu hình widget của shop, cache 60s, tự làm mới khi quay lại tab. */
export function useConfig() {
  const { data, loading, revalidate } = useSWRResource<AdminConfig>({
    key: 'admin:config',
    fetcher: getConfig,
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
    configuredBlocks: data?.configuredBlocks ?? NO_CONFIGURED_BLOCKS,
    loading,
    reload,
  };
}
