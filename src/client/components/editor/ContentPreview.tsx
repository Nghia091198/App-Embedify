import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { GripVertical } from 'lucide-react';
import type { WidgetBlockRow } from '@/shared/types/widget';
import type { PositionOption } from '@/client/lib/positionParser';
import {
  buildArticleBodyPreviewHtml,
  buildContentPreviewHtml,
  MoveDirection,
  PREVIEW_ATTR,
  type PreviewStorefrontFlags,
} from '@/client/lib/previewContentHtml';
import { usePreviewBlockDrag } from '@/client/hooks/usePreviewBlockDrag';
import { useSwiperPreview } from '@/client/hooks/useSwiperPreview';
import '../previewDrag.css';

const DEFAULT_PREVIEW_COLOR = '#1d9e75';

interface ContentPreviewProps {
  bodyHtml: string;
  blocks: WidgetBlockRow[];
  previewFlags: PreviewStorefrontFlags;
  activeBlockId: string | null;
  onActiveBlock: (id: string) => void;
  positionOptions: PositionOption[];
  onChangeBlock: (id: string, next: WidgetBlockRow) => void;
  previewAppearance?: { primaryColor: string; fontFamily?: string } | null;
}

/** Bài viết / trang kèm block như trên website — kéo tay nắm ⠿ hoặc ↑/↓ để đổi vị trí block. */
export function ContentPreview({
  bodyHtml,
  blocks,
  previewFlags,
  activeBlockId,
  onActiveBlock,
  positionOptions,
  onChangeBlock,
  previewAppearance,
}: ContentPreviewProps) {
  const activeBlock = useMemo(() => {
    if (blocks.length === 0) return null;
    return (activeBlockId ? blocks.find((b) => b.id === activeBlockId) : null) ?? blocks[0] ?? null;
  }, [blocks, activeBlockId]);

  const blockOrdinals = useMemo(() => {
    const m: Record<string, number> = {};
    blocks.forEach((b, i) => {
      m[b.id] = i + 1;
    });
    return m;
  }, [blocks]);

  const previewHtml = useMemo(() => {
    if (!activeBlock) return buildArticleBodyPreviewHtml(bodyHtml, previewFlags);
    return buildContentPreviewHtml(bodyHtml, blocks, previewFlags, { activeBlockId: activeBlock.id, blockOrdinals });
  }, [blocks, activeBlock, bodyHtml, previewFlags, blockOrdinals]);

  const previewRef = useRef<HTMLDivElement>(null);
  useSwiperPreview(previewRef, previewHtml);

  const moveBlockTo = useCallback(
    (id: string, position: string) => {
      const block = blocks.find((b) => b.id === id);
      if (block && block.position !== position) onChangeBlock(id, { ...block, position });
      onActiveBlock(id);
    },
    [blocks, onChangeBlock, onActiveBlock],
  );

  usePreviewBlockDrag(previewRef, moveBlockTo);

  /** ↑/↓: sang vị trí liền trước / liền sau trong bài (đầu bài → sau đoạn 1 → … → cuối bài). */
  const stepBlock = useCallback(
    (id: string, direction: string) => {
      const block = blocks.find((b) => b.id === id);
      if (!block) return;
      const order = positionOptions.map((o) => o.value);
      const current = order.indexOf(block.position);
      const from = current < 0 ? order.length - 1 : current;
      const step = direction === MoveDirection.Up ? -1 : 1;
      const next = order[Math.min(order.length - 1, Math.max(0, from + step))];
      if (next) moveBlockTo(id, next);
    },
    [blocks, positionOptions, moveBlockTo],
  );

  useEffect(() => {
    if (blocks.length === 0) return;
    const root = previewRef.current;
    if (!root) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;

      const moveBtn = t.closest(`[${PREVIEW_ATTR.MOVE}]`);
      if (moveBtn && root.contains(moveBtn)) {
        const id = moveBtn.closest(`[${PREVIEW_ATTR.BLOCK_ID}]`)?.getAttribute(PREVIEW_ATTR.BLOCK_ID);
        if (id) stepBlock(id, moveBtn.getAttribute(PREVIEW_ATTR.MOVE) ?? '');
        return;
      }

      const swatch = t.closest('.wg-variant-swatch');
      if (swatch && root.contains(swatch)) {
        const card = swatch.closest('.wg-product-card');
        const mainImg = card?.querySelector<HTMLImageElement>('.wg-product-image-wrap img');
        const src = swatch.getAttribute('data-src');
        if (mainImg && src) mainImg.src = src;
        card?.querySelectorAll('.wg-variant-swatch').forEach((el) => el.classList.remove('active'));
        swatch.classList.add('active');
        const cartBtn = card?.querySelector<HTMLElement>('.wg-btn-addcart');
        const variantId = swatch.getAttribute('data-variant-id');
        if (cartBtn && variantId) cartBtn.setAttribute('data-variant-id', variantId);
        return;
      }

      const thumb = t.closest('.wg-thumb');
      if (thumb && root.contains(thumb) && !thumb.classList.contains('wg-variant-swatch')) {
        const card = thumb.closest('.wg-product-card');
        const mainImg = card?.querySelector<HTMLImageElement>('.wg-product-image-wrap img');
        const src = thumb.getAttribute('data-src');
        if (mainImg && src) mainImg.src = src;
        card?.querySelectorAll('.wg-thumb').forEach((el) => el.classList.remove('active'));
        thumb.classList.add('active');
        return;
      }

      if (t.closest('a') || t.closest('button') || t.closest('input')) return;
      const id = t.closest(`[${PREVIEW_ATTR.BLOCK_ID}]`)?.getAttribute(PREVIEW_ATTR.BLOCK_ID);
      if (id) onActiveBlock(id);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [previewHtml, blocks.length, onActiveBlock, stepBlock]);

  const surfaceStyle = useMemo((): CSSProperties => {
    const primary = previewAppearance?.primaryColor?.trim() || DEFAULT_PREVIEW_COLOR;
    const font = previewAppearance?.fontFamily?.trim();
    const style: CSSProperties & Record<string, string> = { '--wg-color': primary };
    if (font) style['--wg-font'] = font;
    return style;
  }, [previewAppearance]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-100 px-4 py-6 [scrollbar-gutter:stable] md:px-8">
      {blocks.length > 0 ? (
        <p className="mx-auto mb-4 flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[13px] text-slate-700">
          <GripVertical className="size-4 text-slate-500" aria-hidden />
          Kéo tay nắm để đặt block giữa các đoạn văn, hoặc dùng ↑ ↓
        </p>
      ) : null}
      <div className="mx-auto w-full max-w-[780px] overflow-hidden rounded-2xl bg-white shadow-sm">
        <div
          ref={previewRef}
          className="wg-preview wg-preview-root w-full px-6 py-8 text-[15px] leading-relaxed md:px-10 [&_a]:text-sky-700 [&_p]:mb-3 [&_p:last-child]:mb-0"
          style={surfaceStyle}
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      </div>
      <p className="mx-auto mt-3 max-w-[780px] text-center text-xs text-slate-500">
        Bản xem trước có thể khác giao diện thật một chút — kiểm tra lại bằng “Xem trên website”.
      </p>
    </div>
  );
}
