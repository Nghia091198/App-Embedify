import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type BlockerFunction, useBlocker } from 'react-router';
import { contentListPath, type ContentEditorState, type ContentTarget } from '@/client/app/routes';
import { ConfirmDialog } from '@/client/components/ConfirmDialog';
import { BlockDetailPanel } from '@/client/components/editor/BlockDetailPanel';
import { BlockList } from '@/client/components/editor/BlockList';
import { type BlockScrollRequest, ContentPreview, DEFAULT_PREVIEW_COLOR } from '@/client/components/editor/ContentPreview';
import { EditorTopBar } from '@/client/components/editor/EditorTopBar';
import { LoadingOverlay } from '@/client/components/LoadingOverlay';
import { StaleWidgetRequiredModal } from '@/client/components/StaleWidgetRequiredModal';
import { Toast, type ToastVariant } from '@/client/components/Toast';
import { useBlockUrlSync } from '@/client/hooks/useBlockUrlSync';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { useConfig } from '@/client/hooks/useConfig';
import { CONTENT_COUNTS_KEY } from '@/client/hooks/useContentCounts';
import { CONTENT_LIST_KEY_PREFIX } from '@/client/hooks/useContentList';
import { DASHBOARD_KEY } from '@/client/hooks/useDashboard';
import { HISTORY_KEY_PREFIX } from '@/client/hooks/useHistory';
import { useProductSuggestions } from '@/client/hooks/useProductSuggestions';
import { invalidateSWR } from '@/client/hooks/useSWRResource';
import { buildStorefrontLiveUrl, emptyBlock, firstFreePosition, itemToSnapshot } from '@/client/lib/blockDraft';
import { buildHaravanAdminEditUrl } from '@/client/lib/haravanAdminLinks';
import { hydrateBlocksViaAdminApi } from '@/client/lib/hydrateBlocksClient';
import { buildPositionOptions } from '@/client/lib/positionParser';
import { remainingProductSlots } from '@/client/lib/productSelection';
import { isPlanLocked } from '@/client/lib/planView';
import { moveItem } from '@/client/lib/verticalDrag';
import { getBlocks, saveContentBlocks } from '@/client/services/blocksService';
import { getContentDetail } from '@/client/services/contentsService';
import { fetchProductSnapshots } from '@/client/services/productsService';
import { usePlan } from '@/client/stores/planStore';
import { ApiErrorCode } from '@/shared/constants/apiErrors';
import { contentTypeLabel, requiresBlogId } from '@/shared/constants/contentType';
import {
  findFirstUnsavedExistingBlockStt,
  hasUnsavedChangesOnExistingBlocks,
  serializeBlocksSignature,
} from '@/shared/lib/blockPersistSignature';
import { blocksNeedProductHydration } from '@/shared/lib/hydrateBlockProductsCache';
import { hasHaravanWidgetMarkupInHtml } from '@/shared/lib/mergeBodyForHaravan';
import { resolveWidgetFontFamily } from '@/shared/lib/widgetFont';
import { WIDGET_DEFAULTS } from '@/shared/constants/widgetDefaults';
import type { SaveBlocksRequest } from '@/shared/types/adminApi';
import type { AdminContentListItem, WidgetBlockRow, WidgetContentType } from '@/shared/types/widget';

interface Selected {
  type: WidgetContentType;
  id: string;
  blog_id?: string;
  blog_handle?: string;
  handle: string;
  title: string;
  body_html: string;
  thumbnail?: string | null;
}

interface MainPageProps {
  shopDomain: string | null;
  contentType: WidgetContentType;
  target: Pick<ContentTarget, 'id' | 'blogId'>;
  initialBlockNumber?: number | null;
  editorState?: ContentEditorState;
}

export function MainPage({ shopDomain, contentType, target, initialBlockNumber = null, editorState }: MainPageProps) {
  const { go } = useCarriedNavigation();
  const openHintRef = useRef({ editorState, initialBlockNumber });
  const [opening, setOpening] = useState(true);

  const { config, reload: reloadConfig } = useConfig();
  const { plan, reload: reloadPlan } = usePlan();
  const readOnly = isPlanLocked(plan);
  const maxBlocks = config?.max_blocks_per_content ?? WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT;
  const maxProducts = config?.max_products_per_block ?? WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK;

  const [selected, setSelected] = useState<Selected | null>(null);

  const [blocks, setBlocks] = useState<WidgetBlockRow[]>([]);
  /** DB trống nhưng Haravan body_html vẫn còn placeholder/comment widget. */
  const [haravanHasStaleWidget, setHaravanHasStaleWidget] = useState(false);
  const [staleWidgetGateOpen, setStaleWidgetGateOpen] = useState(false);
  const staleCleanPendingRef = useRef(false);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [scrollRequest, setScrollRequest] = useState<BlockScrollRequest | null>(null);
  const [persistedSig, setPersistedSig] = useState('');
  const [addBlockGate, setAddBlockGate] = useState<{ stt: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [globalLoading, setGlobalLoading] = useState(false);

  const storefrontBase = shopDomain
    ? `https://${shopDomain.replace(/^https?:\/\//i, '').replace(/\/$/, '')}`
    : undefined;

  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    onOk: () => void;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');
  const dismissToast = useCallback(() => {
    setToast(null);
    setToastVariant('info');
  }, []);
  const showToast = useCallback((msg: string, variant: ToastVariant = 'info') => {
    setToast(msg);
    setToastVariant(variant);
  }, []);

  const positionOptions = useMemo(
    () => buildPositionOptions(selected?.body_html ?? ''),
    [selected?.body_html],
  );

  const blocksDirty = useMemo(
    () => serializeBlocksSignature(blocks) !== persistedSig,
    [blocks, persistedSig],
  );

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === activeBlockId) ?? blocks[0] ?? null,
    [blocks, activeBlockId],
  );

  const activeBlockIndex = useMemo(
    () => (activeBlock ? Math.max(0, blocks.findIndex((b) => b.id === activeBlock.id)) : 0),
    [blocks, activeBlock],
  );

  const usedProductIds = useMemo(() => new Set(blocks.flatMap((b) => b.product_ids)), [blocks]);

  const suggestionContent = useMemo(
    () => (selected ? { type: selected.type, id: selected.id, blogId: requiresBlogId(selected.type) ? selected.blog_id : undefined } : null),
    [selected],
  );

  const suggestions = useProductSuggestions({
    enabled: !opening && selected != null && activeBlock != null && activeBlock.product_ids.length === 0,
    content: suggestionContent,
    excludeIds: usedProductIds,
    refreshKey: persistedSig,
  });

  useBlockUrlSync({ ready: !opening && selected != null, blockCount: blocks.length, activeBlockIndex });

  const loadDetail = useCallback(
    async ({ id, blogId }: { id: string; blogId?: string }) => {
      const r = await getContentDetail({ type: contentType, id, blogId });
      return r.ok ? (r.data ?? null) : null;
    },
    [contentType],
  );

  const loadBlocks = useCallback(
    async (sel: Selected, { preferredBlockNumber, isStale }: { preferredBlockNumber: number | null; isStale: () => boolean }) => {
    const r = await getBlocks({ type: sel.type, id: sel.id, blogId: sel.blog_id });
    if (isStale()) return;
    const setEmpty = (staleOnHaravan?: boolean) => {
      setBlocks([]);
      setActiveBlockId(null);
      setPersistedSig(serializeBlocksSignature([]));
      if (staleOnHaravan !== undefined) setHaravanHasStaleWidget(staleOnHaravan);
    };
    if (!r.ok || !r.data) {
      setEmpty(false);
      return;
    }
    const j = r.data;
    let list = j.blocks ?? [];
    if (list.length > 0) {
      list = await hydrateBlocksViaAdminApi(list);
      if (isStale()) return;
    }
    if (list.length === 0) {
      setEmpty(Boolean(j.haravan_has_widget_markup));
    } else {
      setHaravanHasStaleWidget(false);
      setBlocks(list);
      const preferred = preferredBlockNumber != null ? list[preferredBlockNumber - 1] : undefined;
      setActiveBlockId((preferred ?? list[0])?.id ?? null);
      setPersistedSig(serializeBlocksSignature(list));
    }
    },
    [],
  );

  const targetId = target.id;
  const targetBlogId = target.blogId;

  useEffect(() => {
    let stale = false;
    const isStale = () => stale;
    const hint = openHintRef.current;
    void (async () => {
      const detail = await loadDetail({ id: targetId, blogId: targetBlogId });
      if (stale) return;
      const sel: Selected = {
        type: contentType,
        id: targetId,
        blog_id: targetBlogId ?? detail?.blog_id,
        blog_handle: detail?.blog_handle ?? hint.editorState?.blogHandle,
        handle: detail?.handle ?? hint.editorState?.handle ?? '',
        title: detail?.title ?? hint.editorState?.title ?? '',
        body_html: detail?.body_html ?? '',
        thumbnail: hint.editorState?.thumbnail ?? null,
      };
      setSelected(sel);
      await loadBlocks(sel, { preferredBlockNumber: hint.initialBlockNumber, isStale });
      if (!stale) setOpening(false);
    })();
    return () => {
      stale = true;
    };
  }, [targetId, targetBlogId, contentType, loadDetail, loadBlocks]);

  useEffect(() => {
    if (!selected) return;
    const allowed = new Set(positionOptions.map((o) => o.value));
    setBlocks((prev) =>
      prev.map((b) => (allowed.has(b.position) ? b : { ...b, position: 'end' })),
    );
  }, [positionOptions, selected]);

  const changeBlock = useCallback((id: string, next: WidgetBlockRow) => {
    if (readOnly) return;
    setBlocks((prev) => prev.map((b) => (b.id === id ? next : b)));
  }, [readOnly]);

  const tryAddBlock = useCallback(() => {
    if (!selected || readOnly || blocks.length >= maxBlocks) return;
    if (blocks.length === 0 && haravanHasStaleWidget) {
      staleCleanPendingRef.current = true;
      setStaleWidgetGateOpen(true);
      return;
    }
    if (hasUnsavedChangesOnExistingBlocks(blocks, persistedSig)) {
      setAddBlockGate({ stt: findFirstUnsavedExistingBlockStt(blocks, persistedSig) });
      return;
    }
    const position = firstFreePosition({ positions: positionOptions.map((option) => option.value), taken: blocks.map((block) => block.position) });
    const nb = { ...emptyBlock(blocks.length, selected.type, selected.id), position };
    setBlocks((prev) => [...prev, nb]);
    setActiveBlockId(nb.id);
    setScrollRequest({ blockId: nb.id, stamp: Date.now() });
  }, [selected, readOnly, blocks, maxBlocks, persistedSig, haravanHasStaleWidget, positionOptions]);

  const onReviewUnsavedBeforeAdd = useCallback(() => {
    if (!addBlockGate) return;
    const idx = addBlockGate.stt - 1;
    const bid = blocks[idx]?.id;
    if (!bid) return;
    setActiveBlockId(bid);
    window.requestAnimationFrame(() => {
      document.getElementById('block-config-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [addBlockGate, blocks]);

  const saveBlocks = useCallback(
    async (opts?: { thenAddBlock?: boolean; blocksOverride?: WidgetBlockRow[]; silent?: boolean }) => {
      if (!selected || readOnly) return;
      const blocksToSave = opts?.blocksOverride ?? blocks;
      const content = { type: selected.type, id: selected.id, blogId: requiresBlogId(selected.type) ? selected.blog_id : undefined };
      setSaving(true);
      setGlobalLoading(true);
      try {
        const body: SaveBlocksRequest = {
          content_title: selected.title,
          blocks: blocksToSave.map((b, i) => ({
            block_index: i,
            title: b.title,
            position: b.position,
            display_type: b.display_type,
            grid_desktop_cols: b.grid_desktop_cols,
            grid_mobile_cols: b.grid_mobile_cols,
            grid_gap_px: b.grid_gap_px,
            slider_desktop_count: b.slider_desktop_count,
            slider_mobile_count: b.slider_mobile_count,
            product_ids: b.product_ids,
          })),
        };
        const r = await saveContentBlocks({ content, body });
        if (r.ok && r.data) {
          const j = r.data;
          let list = j.blocks ?? [];
          list = await hydrateBlocksViaAdminApi(list);

          if (blocksNeedProductHydration(list) && selected) {
            const reloaded = await getBlocks(
              { type: selected.type, id: selected.id, blogId: selected.blog_id },
              { fresh: true },
            );
            const reloadedBlocks = reloaded.ok ? (reloaded.data?.blocks ?? []) : [];
            if (reloadedBlocks.length) {
              list = await hydrateBlocksViaAdminApi(reloadedBlocks);
            }
          }

          /** Body Haravan đã chèn placeholder (hoặc iframe cũ) — refetch để strip/inject preview khớp. */
          let refreshedBodyHtml: string | undefined;
          try {
            const detail = await loadDetail({ id: selected.id, blogId: selected.blog_id });
            if (detail) {
              refreshedBodyHtml = detail.body_html;
              setSelected((s) =>
                s && s.id === selected.id
                  ? { ...s, body_html: detail.body_html, title: detail.title, handle: detail.handle ?? s.handle }
                  : s,
              );
            }
          } catch {
            /* ignore */
          }

          const markupStillOnHaravan =
            list.length === 0 &&
            hasHaravanWidgetMarkupInHtml(refreshedBodyHtml ?? selected.body_html);
          if (list.length === 0) {
            setHaravanHasStaleWidget(markupStillOnHaravan);
          } else {
            setHaravanHasStaleWidget(false);
          }

          setPersistedSig(serializeBlocksSignature(list));
          for (const prefix of [CONTENT_LIST_KEY_PREFIX, CONTENT_COUNTS_KEY, DASHBOARD_KEY, HISTORY_KEY_PREFIX]) invalidateSWR(prefix);
          setAddBlockGate(null);
          const addAfterCleaning = !markupStillOnHaravan && staleCleanPendingRef.current;
          if (addAfterCleaning) {
            staleCleanPendingRef.current = false;
            setStaleWidgetGateOpen(false);
          }
          if (j.history_error && !opts?.silent) {
            showToast(
              `Đã lưu block nhưng chưa ghi lịch sử (${j.history_error}). Kiểm tra bảng widget_block_history trên Supabase.`,
              'warning',
            );
          }
          if (!opts?.silent) {
            if (list.length === 0 && j.haravan_touched) {
              showToast('Đã gỡ mã widget trên Haravan.', 'success');
            } else if (list.length === 0 && j.haravan_touch_error) {
              showToast(`Không gỡ được trên Haravan: ${j.haravan_touch_error}`, 'warning');
            } else if (j.haravan_touched) {
              const emb = j.haravan_embed;
              if (list.length > 0 && emb && !emb.iframe_in_body) {
                showToast(
                  'Đã lưu HTML tĩnh lên Haravan nhưng không chèn placeholder widget (thiếu APP_ORIGIN / Host). Trên shop cần URL app public + snippet.',
                  'warning',
                );
              } else if (emb?.iframe_in_body && emb.app_origin_source === 'request') {
                showToast(
                  'Đã lưu placeholder widget lên Haravan (origin từ request — nên set APP_ORIGIN production). Storefront: snippet thay placeholder bằng iframe.',
                  'success',
                );
              } else {
                showToast('Đã lưu widget và cập nhật lên Haravan.', 'success');
              }
            } else if (j.haravan_touch_error) {
              showToast(`Đã lưu widget. Haravan: ${j.haravan_touch_error}`, 'warning');
            } else {
              showToast('Đã lưu widget.', 'success');
            }
            if (blocksNeedProductHydration(list)) {
              showToast(
                'Đã lưu nhưng chưa tải đủ ảnh/tên sản phẩm — thử mở lại nội dung hoặc lưu lại sau vài giây.',
                'warning',
              );
            }
          }
          if (opts?.thenAddBlock || addAfterCleaning) {
            const nb = emptyBlock(list.length, selected.type, selected.id);
            setBlocks([...list, nb]);
            setActiveBlockId(nb.id);
          } else {
            setBlocks(list);
            const keepIndex = opts?.blocksOverride ? 0 : activeBlockIndex;
            setActiveBlockId((list[keepIndex] ?? list[0])?.id ?? null);
          }
          void reloadConfig({ silent: true });
        } else if (r.serverError === ApiErrorCode.PlanLocked) {
          showToast('Đang khoá chỉnh sửa. Thanh toán để tiếp tục.', 'warning');
          void reloadPlan();
        } else {
          showToast('Lưu thất bại.', 'error');
        }
      } finally {
        setSaving(false);
        setGlobalLoading(false);
      }
    },
    [selected, readOnly, blocks, activeBlockIndex, showToast, loadDetail, reloadConfig, reloadPlan],
  );

  const deleteBlock = useCallback(
    (id: string) => {
      if (readOnly) return;
      setConfirm({
        title: 'Xóa block',
        message: 'Khi xóa block, tất cả sản phẩm trong block cũng sẽ mất. Bạn có chắc không?',
        onOk: () => {
          setConfirm(null);
          if (!selected) return;
          const remaining = blocks.filter((b) => b.id !== id);
          setBlocks(remaining);
          setActiveBlockId((cur) => {
            if (cur !== id) return cur;
            return remaining[0]?.id ?? null;
          });
          void saveBlocks({ blocksOverride: remaining });
        },
      });
    },
    [selected, readOnly, blocks, saveBlocks],
  );

  const cleanHaravanStaleWidget = useCallback(() => {
    if (!selected || blocks.length > 0) return;
    setConfirm({
      title: 'Gỡ mã widget trên Haravan',
      message:
        'Thao tác này xóa placeholder và comment widget trong mô tả Haravan. Block trong app vẫn trống (không khôi phục sản phẩm đã xóa khỏi DB).',
      onOk: () => {
        setConfirm(null);
        void saveBlocks({ blocksOverride: [] });
      },
    });
  }, [selected, blocks.length, saveBlocks]);

  useEffect(() => {
    if (!selected || blocks.length > 0) return;
    if (hasHaravanWidgetMarkupInHtml(selected.body_html)) {
      setHaravanHasStaleWidget(true);
    }
  }, [selected, blocks.length, selected?.body_html]);

  const addProductToActive = useCallback(
    (item: AdminContentListItem) => {
      if (readOnly) return;
      if (!activeBlock) {
        showToast('Chọn một block ở dàn bài hoặc trong xem trước.', 'warning');
        return;
      }
      const blockId = activeBlock.id;
      const canAdd = (b: WidgetBlockRow) =>
        !b.product_ids.includes(item.id) && remainingProductSlots(maxProducts, b.product_ids.length) > 0;
      if (!canAdd(activeBlock)) return;

      setBlocks((prev) =>
        prev.map((b) =>
          b.id !== blockId || !canAdd(b)
            ? b
            : {
                ...b,
                product_ids: [...b.product_ids, item.id],
                products_cache: [...b.products_cache, itemToSnapshot(item)],
              },
        ),
      );

      void (async () => {
        const [snapshot] = await fetchProductSnapshots([item.id]);
        if (!snapshot) return;
        setBlocks((prev) =>
          prev.map((b) =>
            b.id !== blockId
              ? b
              : { ...b, products_cache: b.products_cache.map((p) => (String(p.id) === item.id ? snapshot : p)) },
          ),
        );
      })();
    },
    [activeBlock, readOnly, maxProducts, showToast],
  );

  const removeProductFromBlock = useCallback((blockId: string, productId: string) => {
    if (readOnly) return;
    setBlocks((prev) =>
      prev.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              product_ids: b.product_ids.filter((id) => id !== productId),
              products_cache: b.products_cache.filter((p) => p.id !== productId),
            },
      ),
    );
  }, [readOnly]);

  const reorderProductsInBlock = useCallback((blockId: string, from: number, to: number) => {
    if (readOnly) return;
    setBlocks((prev) =>
      prev.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              product_ids: moveItem(b.product_ids, from, to),
              products_cache: moveItem(b.products_cache, from, to),
            },
      ),
    );
  }, [readOnly]);

  const contentPreviewFlags = useMemo(
    () => ({
      enable_add_to_cart: config?.enable_add_to_cart ?? true,
      enable_quick_view: config?.enable_quick_view ?? false,
      show_price: config?.show_price ?? true,
      show_variants: config?.show_variants ?? false,
      show_quantity: config?.show_quantity ?? false,
      show_product_thumbs: config?.show_product_thumbs ?? true,
      product_thumb_count: config?.product_thumb_count ?? 4,
      enable_contact: config?.enable_contact ?? false,
      contact_label: config?.contact_label ?? 'Liên hệ',
      contact_url: config?.contact_url ?? '',
      product_link_base: storefrontBase ?? null,
    }),
    [
      config?.enable_add_to_cart,
      config?.enable_quick_view,
      config?.show_price,
      config?.show_variants,
      config?.show_quantity,
      config?.show_product_thumbs,
      config?.product_thumb_count,
      config?.enable_contact,
      config?.contact_label,
      config?.contact_url,
      storefrontBase,
    ],
  );

  const liveStorefrontUrl = useMemo(
    () =>
      selected
        ? buildStorefrontLiveUrl({
            storefrontBase,
            type: selected.type,
            handle: selected.handle,
            blogHandle: selected.blog_handle,
          })
        : null,
    [selected, storefrontBase],
  );

  const haravanAdminEditUrl = useMemo(
    () =>
      selected
        ? buildHaravanAdminEditUrl({
            shopHost: shopDomain,
            content: { type: selected.type, id: selected.id, blogId: selected.blog_id },
          })
        : null,
    [shopDomain, selected],
  );

  const closeEditor = useCallback(() => {
    go(contentListPath(contentType));
  }, [contentType, go]);

  const shouldBlockLeave = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) => !opening && blocksDirty && currentLocation.pathname !== nextLocation.pathname,
    [opening, blocksDirty],
  );
  const leaveBlocker = useBlocker(shouldBlockLeave);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <LoadingOverlay show={saving || globalLoading || opening} />
      {selected ? (
        <>
          <EditorTopBar
            title={selected.title}
            subtitle={[contentTypeLabel(selected.type), selected.blog_handle].filter(Boolean).join(' / ')}
            dirty={blocksDirty}
            saving={saving}
            onSave={() => void saveBlocks()}
            onBack={closeEditor}
            liveStorefrontUrl={liveStorefrontUrl}
            haravanAdminEditUrl={haravanAdminEditUrl}
            readOnly={readOnly}
          />
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[260px_minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
          <BlockList
            blocks={blocks}
            activeBlockId={activeBlock?.id ?? null}
            maxBlocks={maxBlocks}
            saving={saving}
            canSave={blocksDirty}
            addBlockGate={addBlockGate}
            haravanHasStaleWidget={haravanHasStaleWidget}
            readOnly={readOnly}
            onSelectBlock={setActiveBlockId}
            onDeleteBlock={deleteBlock}
            onAddBlock={tryAddBlock}
            onSaveBeforeAdd={() => void saveBlocks({ thenAddBlock: true })}
            onReviewBeforeAdd={onReviewUnsavedBeforeAdd}
            onCleanStaleWidget={cleanHaravanStaleWidget}
          />
            <ContentPreview
              bodyHtml={selected.body_html}
              blocks={blocks}
              scrollRequest={scrollRequest}
              previewFlags={contentPreviewFlags}
              activeBlockId={activeBlockId}
              onActiveBlock={setActiveBlockId}
              positionOptions={positionOptions}
              onChangeBlock={changeBlock}
              onDeleteBlock={deleteBlock}
              readOnly={readOnly}
              previewAppearance={
                config
                  ? {
                      primaryColor: config.primary_color?.trim() || DEFAULT_PREVIEW_COLOR,
                      fontFamily: resolveWidgetFontFamily(config.font_import_url, config.font_family) || undefined,
                    }
                  : null
              }
            />
            <BlockDetailPanel
              block={activeBlock}
              ordinal={activeBlockIndex + 1}
              positionOptions={positionOptions}
              maxProducts={maxProducts}
              suggestions={suggestions}
              onAddItem={addProductToActive}
              readOnly={readOnly}
              onChange={(next) => activeBlock && changeBlock(activeBlock.id, next)}
              onDelete={() => activeBlock && deleteBlock(activeBlock.id)}
              onRemoveProduct={(productId) => activeBlock && removeProductFromBlock(activeBlock.id, productId)}
              onReorderProducts={(from, to) => activeBlock && reorderProductsInBlock(activeBlock.id, from, to)}
            />
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={leaveBlocker.state === 'blocked'}
        title="Rời màn soạn?"
        message="Các thay đổi chưa lưu trên nội dung này sẽ bị mất."
        onCancel={() => {
          if (leaveBlocker.state === 'blocked') leaveBlocker.reset();
        }}
        onConfirm={() => {
          if (leaveBlocker.state === 'blocked') leaveBlocker.proceed();
        }}
      />
      <ConfirmDialog
        open={confirm != null}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm?.onOk()}
      />
      <StaleWidgetRequiredModal
        open={staleWidgetGateOpen}
        saving={saving}
        onClose={() => {
          setStaleWidgetGateOpen(false);
          staleCleanPendingRef.current = false;
        }}
        onRemove={() => void saveBlocks({ blocksOverride: [] })}
      />
      <Toast message={toast} onDismiss={dismissToast} variant={toastVariant} />
    </div>
  );
}
