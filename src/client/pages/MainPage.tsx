import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ConfiguredContentPanel } from '@/client/components/ConfiguredContentPanel';
import { ContentList } from '@/client/components/ContentList';
import { ConfirmDialog } from '@/client/components/ConfirmDialog';
import { BlockInspector } from '@/client/components/editor/BlockInspector';
import { ContentPreview } from '@/client/components/editor/ContentPreview';
import { EditorToolbar } from '@/client/components/editor/EditorToolbar';
import { StaleWidgetRequiredModal } from '@/client/components/StaleWidgetRequiredModal';
import { LoadingOverlay } from '@/client/components/LoadingOverlay';
import { ProductPicker } from '@/client/components/ProductPicker';
import { Toast, type ToastVariant } from '@/client/components/Toast';
import { useConfig } from '@/client/hooks/useConfig';
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue';
import { ContentType, contentTypeLabel, requiresBlogId } from '@/shared/constants/contentType';
import type {
  AdminContentListItem,
  ProductCustomCollectionItem,
  ProductSnapshot,
  WidgetBlockRow,
  WidgetContentType,
} from '@/shared/types/widget';
import {
  findFirstUnsavedExistingBlockStt,
  hasUnsavedChangesOnExistingBlocks,
  serializeBlocksSignature,
} from '@/shared/lib/blockPersistSignature';
import { buildHaravanAdminEditUrl } from '@/client/lib/haravanAdminLinks';
import { hasHaravanWidgetMarkupInHtml } from '@/shared/lib/mergeBodyForHaravan';
import { buildPositionOptions } from '@/client/lib/positionParser';
import { blocksNeedProductHydration } from '@/shared/lib/hydrateBlockProductsCache';
import { hydrateBlocksViaAdminApi } from '@/client/lib/hydrateBlocksClient';
import { getBlocks, saveContentBlocks } from '@/client/services/blocksService';
import { getContentDetail, listContents } from '@/client/services/contentsService';
import { fetchProductSnapshot, listProductCollections, listProducts } from '@/client/services/productsService';
import type { SaveBlocksRequest } from '@/shared/types/adminApi';
import { normalizeHaravanImageUrl } from '@/shared/lib/haravanImageUrl';
import { resolveWidgetFontFamily } from '@/shared/lib/widgetFont';
import {
  parseHaravanAppLinkContext,
  parseWidgetContentTypeFromSearch,
} from '@/client/lib/haravanAppLinkContext';
import { buildHaravanAppLinkSearch } from '@/client/lib/haravanAppLinkQuery';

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

interface StorefrontLiveUrlInput {
  storefrontBase: string | undefined;
  type: WidgetContentType;
  handle: string;
  /** Bắt buộc với bài viết — URL storefront là /blogs/{blogHandle}/{handle}. */
  blogHandle?: string;
}

/** Link xem nội dung trên storefront. Thiếu domain / handle / blog handle (bài viết) → null. */
function buildStorefrontLiveUrl({ storefrontBase, type, handle, blogHandle }: StorefrontLiveUrlInput): string | null {
  const base = storefrontBase?.trim().replace(/\/$/, '');
  if (!base || !handle) return null;
  const h = encodeURIComponent(handle);
  switch (type) {
    case ContentType.Page:
      return `${base}/pages/${h}`;
    case ContentType.Article:
      return blogHandle ? `${base}/blogs/${encodeURIComponent(blogHandle)}/${h}` : null;
    case ContentType.Product:
      return `${base}/products/${h}`;
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

function emptyBlock(index: number, contentType: WidgetContentType, contentId: string): WidgetBlockRow {
  const now = new Date().toISOString();
  return {
    id: `local-${crypto.randomUUID()}`,
    org_id: '',
    content_type: contentType,
    content_id: contentId,
    block_index: index,
    title: null,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: [],
    products_cache: [],
    created_at: now,
    updated_at: now,
  };
}

function itemToSnapshot(it: AdminContentListItem): ProductSnapshot {
  return {
    id: it.id,
    title: it.title,
    handle: it.handle,
    url: it.handle ? `/products/${it.handle}` : '',
    description: '',
    body_html: null,
    vendor: null,
    type: null,
    tags: [],
    options: [],
    price: null,
    price_min: null,
    price_max: null,
    price_varies: false,
    compare_at_price: null,
    compare_at_price_min: null,
    compare_at_price_max: null,
    compare_at_price_varies: false,
    formatted_price: it.price ?? null,
    formatted_compare_at_price: null,
    available: it.available ?? true,
    published: it.published ?? true,
    published_at: null,
    created_at: null,
    updated_at: null,
    featured_image: it.thumbnail ?? null,
    images: [],
    variants: [],
    sku: it.sku ?? null,
  };
}

interface MainPageProps {
  shopDomain: string | null;
  /** Chỉ sync URL khi tab Nội dung đang active (tránh ghi đè `view=history`). */
  urlSyncActive?: boolean;
  /** true khi đang soạn 1 nội dung (màn toàn trang) — App ẩn sidebar. */
  onEditorModeChange?: (editing: boolean) => void;
}

function ensureSelectedInItems(
  baseItems: AdminContentListItem[],
  selected: Selected | null,
  contentType: WidgetContentType,
): AdminContentListItem[] {
  if (!selected || selected.type !== contentType || !selected.id.trim()) {
    return baseItems;
  }

  const next: AdminContentListItem[] = [];
  const seen = new Set<string>();
  let hasSelected = false;

  for (const it of baseItems) {
    if (seen.has(it.id)) continue;
    seen.add(it.id);
    if (it.id === selected.id) hasSelected = true;
    next.push(it);
  }

  if (!hasSelected) {
    next.unshift({
      id: selected.id,
      title: selected.title?.trim() || `#${selected.id}`,
      handle: selected.handle ?? '',
      blog_id: selected.blog_id,
      blog_handle: selected.blog_handle,
      thumbnail: selected.thumbnail ?? undefined,
    });
  }

  return next;
}

export function MainPage({ shopDomain, urlSyncActive = true, onEditorModeChange }: MainPageProps) {
  const [pendingDeepLink, setPendingDeepLink] = useState(() => {
    if (typeof window === 'undefined') return null;
    return parseHaravanAppLinkContext(window.location.search);
  });

  /** Sau OAuth redirect URL có product_id/… — đồng bộ lại (tránh state cũ null). */
  useEffect(() => {
    const ctx = parseHaravanAppLinkContext(window.location.search);
    if (!ctx) return;
    setPendingDeepLink((prev) => {
      if (prev?.type === ctx.type && prev.id === ctx.id && prev.blog_id === ctx.blog_id) return prev;
      return ctx;
    });
  }, []);

  const { config, configuredBlocks, reload: reloadConfig } = useConfig();
  const maxBlocks = config?.max_blocks_per_content ?? 5;
  const maxProducts = config?.max_products_per_block ?? 15;

  const [contentType, setContentType] = useState<WidgetContentType>(() => {
    if (typeof window === 'undefined') return ContentType.Article;
    return parseWidgetContentTypeFromSearch(window.location.search) ?? ContentType.Article;
  });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [items, setItems] = useState<AdminContentListItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [configuredListOpen, setConfiguredListOpen] = useState(false);
  const [configuredBlocksHint, setConfiguredBlocksHint] = useState(false);
  const [configuredRefreshToken, setConfiguredRefreshToken] = useState(0);

  const hasConfiguredBlocks = configuredBlocks[contentType] || configuredBlocksHint;

  const [selected, setSelected] = useState<Selected | null>(null);
  const selectedRef = useRef<Selected | null>(null);

  const [blocks, setBlocks] = useState<WidgetBlockRow[]>([]);
  /** DB trống nhưng Haravan body_html vẫn còn placeholder/comment widget. */
  const [haravanHasStaleWidget, setHaravanHasStaleWidget] = useState(false);
  const [staleWidgetGateOpen, setStaleWidgetGateOpen] = useState(false);
  const staleCleanPendingRef = useRef<
    { kind: 'addBlock' } | { kind: 'addProduct'; item: AdminContentListItem } | null
  >(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [persistedSig, setPersistedSig] = useState('');
  const [addBlockGate, setAddBlockGate] = useState<{ stt: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [globalLoading, setGlobalLoading] = useState(false);

  const storefrontBase = shopDomain
    ? `https://${shopDomain.replace(/^https?:\/\//i, '').replace(/\/$/, '')}`
    : undefined;

  const [productSearch, setProductSearch] = useState('');
  const debouncedProductSearch = useDebouncedValue(productSearch, 300);
  const [products, setProducts] = useState<AdminContentListItem[]>([]);
  const [productPage, setProductPage] = useState(1);
  const [productHasMore, setProductHasMore] = useState(true);
  const [productLoading, setProductLoading] = useState(false);
  const [productCollections, setProductCollections] = useState<ProductCustomCollectionItem[]>([]);
  const [productCollectionsLoading, setProductCollectionsLoading] = useState(false);
  const [productCollectionId, setProductCollectionId] = useState('');

  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    onOk: () => void;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');
  const [pickerFlashProductId, setPickerFlashProductId] = useState<string | null>(null);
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

  /** Layout: reset page/items trước passive effects của con (IntersectionObserver), tránh fetch sai `page` và sentinel kích hoạt load-more khi `page` còn stale. */
  useLayoutEffect(() => {
    setPage(1);
    setItems([]);
    setHasMore(true);
  }, [contentType, debouncedSearch]);

  useEffect(() => {
    setConfiguredListOpen(false);
    setConfiguredBlocksHint(false);
  }, [contentType]);

  const contentListScrollEnabled = items.length > 0 && !listLoading;
  const productPickerScrollEnabled = products.length > 0 && !productLoading;

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      setListLoading(true);
      const r = await listContents({ type: contentType, page, q: debouncedSearch, signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      if (r.ok && r.data) {
        const fetched = r.data.items;
        setItems((prev) =>
          ensureSelectedInItems(page === 1 ? fetched : [...prev, ...fetched], selectedRef.current, contentType),
        );
        setHasMore(Boolean(r.data.has_more));
      } else {
        if (page === 1) setItems([]);
        setHasMore(false);
      }
      setListLoading(false);
    })();
    return () => ctrl.abort();
  }, [contentType, debouncedSearch, page]);

  useLayoutEffect(() => {
    setProductPage(1);
    setProducts([]);
    setProductHasMore(true);
  }, [debouncedProductSearch, productCollectionId]);

  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      setProductCollectionsLoading(true);
      const r = await listProductCollections(ctrl.signal);
      if (ctrl.signal.aborted) return;
      setProductCollections(r.ok && Array.isArray(r.data?.items) ? r.data.items : []);
      setProductCollectionsLoading(false);
    })();
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      setProductLoading(true);
      const r = await listProducts({
        page: productPage,
        q: debouncedProductSearch,
        collectionId: productCollectionId,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      if (r.ok && r.data) {
        const fetched = r.data.items;
        setProducts((prev) => (productPage === 1 ? fetched : [...prev, ...fetched]));
        setProductHasMore(Boolean(r.data.has_more));
      } else {
        if (productPage === 1) setProducts([]);
        setProductHasMore(false);
      }
      setProductLoading(false);
    })();
    return () => ctrl.abort();
  }, [debouncedProductSearch, productPage, productCollectionId]);

  const loadDetail = useCallback(
    async (item: AdminContentListItem) => {
      const r = await getContentDetail({ type: contentType, id: item.id, blogId: item.blog_id });
      return r.ok ? (r.data ?? null) : null;
    },
    [contentType],
  );

  const loadBlocks = useCallback(async (sel: Selected) => {
    const r = await getBlocks({ type: sel.type, id: sel.id, blogId: sel.blog_id });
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
    }
    if (list.length === 0) {
      setEmpty(Boolean(j.haravan_has_widget_markup));
    } else {
      setHaravanHasStaleWidget(false);
      setBlocks(list);
      setActiveBlockId(list[0]?.id ?? null);
      setPersistedSig(serializeBlocksSignature(list));
      setConfiguredBlocksHint(true);
    }
  }, []);

  const onSelectContent = useCallback(
    async (item: AdminContentListItem) => {
      setAddBlockGate(null);
      setStaleWidgetGateOpen(false);
      staleCleanPendingRef.current = null;
      setBlocks([]);
      setHaravanHasStaleWidget(false);
      setPersistedSig(serializeBlocksSignature([]));
      const detail = await loadDetail(item);
      const sel: Selected = {
        type: contentType,
        id: item.id,
        blog_id: item.blog_id ?? detail?.blog_id,
        blog_handle: detail?.blog_handle ?? item.blog_handle,
        handle: detail?.handle ?? item.handle,
        title: detail?.title ?? item.title,
        body_html: detail?.body_html ?? '',
        thumbnail: item.thumbnail ?? null,
      };
      setSelected(sel);
      await loadBlocks(sel);
    },
    [contentType, loadDetail, loadBlocks],
  );

  useEffect(() => {
    if (!pendingDeepLink) return;
    if (contentType !== pendingDeepLink.type) {
      setContentType(pendingDeepLink.type);
      return;
    }

    setPendingDeepLink(null);
    void onSelectContent({
      id: pendingDeepLink.id,
      title: '',
      handle: '',
      ...(pendingDeepLink.blog_id ? { blog_id: pendingDeepLink.blog_id } : {}),
    });
  }, [contentType, pendingDeepLink, onSelectContent]);

  useEffect(() => {
    if (!urlSyncActive || typeof window === 'undefined') return;
    const contentPayload = selected
      ? {
          type: selected.type,
          id: selected.id,
          blog_id: selected.blog_id,
        }
      : parseHaravanAppLinkContext(window.location.search);
    if (!contentPayload?.id) return;
    const nextSearch = buildHaravanAppLinkSearch(window.location.search, {
      type: contentPayload.type,
      id: contentPayload.id,
      blog_id: 'blog_id' in contentPayload ? contentPayload.blog_id : undefined,
    });
    if (nextSearch === window.location.search) return;
    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [urlSyncActive, contentType, selected]);

  useEffect(() => {
    if (!selected) return;
    const allowed = new Set(positionOptions.map((o) => o.value));
    setBlocks((prev) =>
      prev.map((b) => (allowed.has(b.position) ? b : { ...b, position: 'end' })),
    );
  }, [positionOptions, selected]);

  const changeBlock = useCallback((id: string, next: WidgetBlockRow) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? next : b)));
  }, []);

  const applyStaleCleanPending = useCallback(
    async (list: WidgetBlockRow[]) => {
      const pending = staleCleanPendingRef.current;
      if (!pending || !selected) return;
      staleCleanPendingRef.current = null;
      setStaleWidgetGateOpen(false);

      if (pending.kind === 'addBlock') {
        const nb = emptyBlock(list.length, selected.type, selected.id);
        setBlocks([...list, nb]);
        setActiveBlockId(nb.id);
        return;
      }

      setGlobalLoading(true);
      try {
        const snapFull = await fetchProductSnapshot(pending.item.id);
        const snap = snapFull ?? itemToSnapshot(pending.item);
        const nb: WidgetBlockRow = {
          ...emptyBlock(0, selected.type, selected.id),
          product_ids: [pending.item.id],
          products_cache: [snap],
        };
        setBlocks([nb]);
        setActiveBlockId(nb.id);
        setPickerFlashProductId(pending.item.id);
        window.setTimeout(() => setPickerFlashProductId(null), 900);
      } finally {
        setGlobalLoading(false);
      }
    },
    [selected],
  );

  const tryAddBlock = useCallback(() => {
    if (!selected || blocks.length >= maxBlocks) return;
    if (blocks.length === 0 && haravanHasStaleWidget) {
      staleCleanPendingRef.current = { kind: 'addBlock' };
      setStaleWidgetGateOpen(true);
      return;
    }
    if (hasUnsavedChangesOnExistingBlocks(blocks, persistedSig)) {
      setAddBlockGate({ stt: findFirstUnsavedExistingBlockStt(blocks, persistedSig) });
      return;
    }
    const nb = emptyBlock(blocks.length, selected.type, selected.id);
    setBlocks((prev) => [...prev, nb]);
    setActiveBlockId(nb.id);
  }, [selected, blocks, maxBlocks, persistedSig, haravanHasStaleWidget]);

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
      if (!selected) return;
      const blocksToSave = opts?.blocksOverride ?? blocks;
      setSaving(true);
      setGlobalLoading(true);
      try {
        const payload: SaveBlocksRequest = {
          content_type: selected.type,
          content_id: selected.id,
          content_title: selected.title,
          content_thumbnail: normalizeHaravanImageUrl(selected.thumbnail) ?? undefined,
          blog_id: requiresBlogId(selected.type) ? selected.blog_id : undefined,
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
        const r = await saveContentBlocks(payload);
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
            const detail = await loadDetail({
              id: selected.id,
              title: selected.title,
              handle: selected.handle,
              blog_id: selected.blog_id,
              blog_handle: selected.blog_handle,
            });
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
          setAddBlockGate(null);
          if (!markupStillOnHaravan && staleCleanPendingRef.current) {
            await applyStaleCleanPending(list);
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
          if (opts?.thenAddBlock) {
            const nb = emptyBlock(list.length, selected.type, selected.id);
            setBlocks([...list, nb]);
            setActiveBlockId(nb.id);
          } else {
            setBlocks(list);
            setActiveBlockId(list[0]?.id ?? null);
          }
          setConfiguredBlocksHint(list.length > 0);
          setConfiguredRefreshToken((t) => t + 1);
          void reloadConfig({ silent: true });
        } else {
          showToast('Lưu thất bại.', 'error');
        }
      } finally {
        setSaving(false);
        setGlobalLoading(false);
      }
    },
    [selected, blocks, showToast, loadDetail, applyStaleCleanPending, reloadConfig],
  );

  const deleteBlock = useCallback(
    (id: string) => {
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
    [selected, blocks, saveBlocks],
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
    async (it: AdminContentListItem) => {
      if (!selected) {
        showToast('Chọn một nội dung ở cột trái trước.', 'warning');
        return;
      }
      if (blocks.length === 0 && haravanHasStaleWidget) {
        staleCleanPendingRef.current = { kind: 'addProduct', item: it };
        setStaleWidgetGateOpen(true);
        return;
      }
      let targetBlockId: string | null = null;
      if (blocks.length > 0) {
        const bid = activeBlock?.id;
        if (!bid) {
          showToast('Chọn block (dropdown Block 1 / 2… hoặc nhấn vào block trong xem trước).', 'warning');
          return;
        }
        if ((activeBlock?.product_ids.length ?? 0) >= maxProducts) {
          showToast('Block đã đủ số sản phẩm tối đa.', 'warning');
          return;
        }
        if (activeBlock?.product_ids.includes(it.id)) {
          showToast('Sản phẩm đã có trong block.', 'warning');
          return;
        }
        targetBlockId = bid;
      }

      setGlobalLoading(true);
      try {
        const snapFull = await fetchProductSnapshot(it.id);
        const snap = snapFull ?? itemToSnapshot(it);

        if (blocks.length === 0) {
          const nb: WidgetBlockRow = {
            ...emptyBlock(0, selected.type, selected.id),
            product_ids: [it.id],
            products_cache: [snap],
          };
          setBlocks([nb]);
          setActiveBlockId(nb.id);
          setPickerFlashProductId(it.id);
          window.setTimeout(() => setPickerFlashProductId(null), 900);
          return;
        }
        if (!targetBlockId) return;
        const bid = targetBlockId;
        let added = false;
        setBlocks((prev) =>
          prev.map((b) => {
            if (b.id !== bid) return b;
            if (b.product_ids.includes(it.id) || b.product_ids.length >= maxProducts) return b;
            added = true;
            return {
              ...b,
              product_ids: [...b.product_ids, it.id],
              products_cache: [...b.products_cache, snap],
            };
          }),
        );
        if (added) {
          setPickerFlashProductId(it.id);
          window.setTimeout(() => setPickerFlashProductId(null), 900);
        }
      } finally {
        setGlobalLoading(false);
      }
    },
    [selected, blocks, activeBlock, maxProducts, showToast, haravanHasStaleWidget],
  );

  const removeProductFromBlock = useCallback((blockId: string, productId: string) => {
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
  }, []);

  const reorderProductsInBlock = useCallback((blockId: string, from: number, to: number) => {
    if (from === to) return;
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const ids = [...b.product_ids];
        const caches = [...b.products_cache];
        const [pid] = ids.splice(from, 1);
        ids.splice(to, 0, pid);
        const [snap] = caches.splice(from, 1);
        caches.splice(to, 0, snap);
        return { ...b, product_ids: ids, products_cache: caches };
      }),
    );
  }, []);

  const clearBlockProducts = useCallback(
    (blockId: string) => {
      setConfirm({
        title: 'Xóa tất cả',
        message:
          'Xóa block này khỏi nội dung? Toàn bộ sản phẩm trong block sẽ bị xóa và thay đổi được lưu ngay lên hệ thống.',
        onOk: () => {
          setConfirm(null);
          if (!selected) return;
          const remaining = blocks.filter((b) => b.id !== blockId);
          setBlocks(remaining);
          setActiveBlockId((cur) => {
            if (cur !== blockId) return cur;
            return remaining[0]?.id ?? null;
          });
          void saveBlocks({ blocksOverride: remaining });
        },
      });
    },
    [selected, blocks, saveBlocks],
  );

  const blockProductIds = useMemo(() => new Set(activeBlock?.product_ids ?? []), [activeBlock]);

  /** Map productId → list block_index chứa SP — dùng để render badge "Block N" trong picker. */
  const productBlockMap = useMemo<Map<string, number[]>>(() => {
    const map = new Map<string, number[]>();
    blocks.forEach((b, i) => {
      const bi = b.block_index ?? i;
      b.product_ids.forEach((pid) => {
        const cur = map.get(pid);
        if (cur) cur.push(bi);
        else map.set(pid, [bi]);
      });
    });
    return map;
  }, [blocks]);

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

  const activeBlockIndex = useMemo(() => {
    if (!activeBlock) return 0;
    return Math.max(0, blocks.findIndex((b) => b.id === activeBlock.id));
  }, [blocks, activeBlock]);

  useEffect(() => {
    onEditorModeChange?.(selected != null);
  }, [selected, onEditorModeChange]);

  /** Về danh sách: bỏ nội dung đang soạn khỏi state + URL (giữ loại nội dung) — tải lại trang không mở lại nội dung. */
  const leaveEditor = useCallback(() => {
    setSelected(null);
    setBlocks([]);
    setActiveBlockId(null);
    setAddBlockGate(null);
    setHaravanHasStaleWidget(false);
    setPersistedSig(serializeBlocksSignature([]));
    const nextSearch = buildHaravanAppLinkSearch(window.location.search, { type: contentType });
    window.history.replaceState(null, '', `${window.location.pathname}${nextSearch}${window.location.hash}`);
  }, [contentType]);

  const closeEditor = useCallback(() => {
    if (!blocksDirty) {
      leaveEditor();
      return;
    }
    setConfirm({
      title: 'Rời màn soạn?',
      message: 'Các thay đổi chưa lưu trên nội dung này sẽ bị mất.',
      onOk: () => {
        setConfirm(null);
        leaveEditor();
      },
    });
  }, [blocksDirty, leaveEditor]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <LoadingOverlay show={saving || globalLoading} />
      {selected ? (
        <>
          <EditorToolbar
            title={selected.title}
            typeLabel={contentTypeLabel(selected.type)}
            dirty={blocksDirty}
            saving={saving}
            onSave={() => void saveBlocks()}
            onBack={closeEditor}
            liveStorefrontUrl={liveStorefrontUrl}
            haravanAdminEditUrl={haravanAdminEditUrl}
          />
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
            <ContentPreview
              bodyHtml={selected.body_html}
              blocks={blocks}
              previewFlags={contentPreviewFlags}
              activeBlockId={activeBlockId}
              onActiveBlock={setActiveBlockId}
              positionOptions={positionOptions}
              onChangeBlock={changeBlock}
              previewAppearance={
                config
                  ? {
                      primaryColor: config.primary_color?.trim() || '#1d9e75',
                      fontFamily: resolveWidgetFontFamily(config.font_import_url, config.font_family) || undefined,
                    }
                  : null
              }
            />
            <div className="flex min-h-0 flex-col border-slate-200 bg-white lg:overflow-y-auto lg:border-l">
              <BlockInspector
                blocks={blocks}
                activeBlock={activeBlock}
                onActiveBlock={setActiveBlockId}
                maxBlocks={maxBlocks}
                onAddBlock={tryAddBlock}
                onChangeBlock={changeBlock}
                onDeleteBlock={deleteBlock}
                positionOptions={positionOptions}
                saving={saving}
                canSave={blocksDirty}
                addBlockGate={addBlockGate}
                onSaveUnsavedBeforeAdd={() => void saveBlocks({ thenAddBlock: true })}
                onReviewUnsavedBeforeAdd={onReviewUnsavedBeforeAdd}
                haravanHasStaleWidget={haravanHasStaleWidget}
                onCleanHaravanStaleWidget={cleanHaravanStaleWidget}
              />
              <div className="flex min-h-[480px] flex-1 flex-col">
                <ProductPicker
                  search={productSearch}
                  onSearchChange={setProductSearch}
                  collections={productCollections}
                  collectionId={productCollectionId}
                  onCollectionChange={setProductCollectionId}
                  collectionsLoading={productCollectionsLoading}
                  items={products}
                  loading={productLoading}
                  hasMore={productHasMore}
                  infiniteScrollEnabled={productPickerScrollEnabled}
                  onLoadMore={() => {
                    if (!productLoading && productHasMore) setProductPage((p) => p + 1);
                  }}
                  onAdd={addProductToActive}
                  blockProductIds={blockProductIds}
                  blockFull={(activeBlock?.product_ids.length ?? 0) >= maxProducts}
                  flashProductId={pickerFlashProductId}
                  productBlockMap={productBlockMap}
                  showSelectedProducts={blocks.length > 0}
                  selectedBlockIndex1={activeBlockIndex + 1}
                  selectedInBlock={activeBlock?.products_cache ?? []}
                  maxProductsPerBlock={maxProducts}
                  onRemoveFromBlock={(pid) => {
                    if (activeBlock) removeProductFromBlock(activeBlock.id, pid);
                  }}
                  onReorderInBlock={(from, to) => {
                    if (activeBlock) reorderProductsInBlock(activeBlock.id, from, to);
                  }}
                  onClearBlockProducts={() => {
                    if (activeBlock) clearBlockProducts(activeBlock.id);
                  }}
                />
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col px-4 py-6 md:px-8">
          <h1 className="mb-4 text-2xl font-bold text-slate-900">Nội dung</h1>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            {configuredListOpen ? (
              <ConfiguredContentPanel
                contentType={contentType}
                selectedId={null}
                refreshToken={configuredRefreshToken}
                onSelect={(it) => {
                  setConfiguredListOpen(false);
                  void onSelectContent(it);
                }}
                onClose={() => setConfiguredListOpen(false)}
                onEmpty={() => {
                  setConfiguredListOpen(false);
                  setConfiguredBlocksHint(false);
                  void reloadConfig({ silent: true });
                }}
              />
            ) : (
              <ContentList
                contentType={contentType}
                onContentTypeChange={(t) => {
                  setContentType(t);
                  setPage(1);
                }}
                search={search}
                onSearchChange={setSearch}
                items={items}
                loading={listLoading}
                hasMore={hasMore}
                infiniteScrollEnabled={contentListScrollEnabled}
                onLoadMore={() => {
                  if (!listLoading && hasMore) setPage((p) => p + 1);
                }}
                selectedId={null}
                onSelect={(it) => void onSelectContent(it)}
                showConfiguredLink={hasConfiguredBlocks}
                onViewAllConfigured={() => setConfiguredListOpen(true)}
              />
            )}
          </div>
        </div>
      )}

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
          staleCleanPendingRef.current = null;
        }}
        onRemove={() => void saveBlocks({ blocksOverride: [] })}
      />
      <Toast message={toast} onDismiss={dismissToast} variant={toastVariant} />
    </div>
  );
}
