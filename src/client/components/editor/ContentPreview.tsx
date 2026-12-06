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
import { cn } from '@/client/lib/cn';
import { StepDirection, stepBlockPosition } from '@/client/lib/outlineModel';
import { beginPreviewTitleEdit } from '@/client/lib/previewTitleEdit';
import { useSwiperPreview } from '@/client/hooks/useSwiperPreview';
import '../previewDrag.css';

export const DEFAULT_PREVIEW_COLOR = '#1d9e75';

export interface BlockScrollRequest {
  blockId: string;
  stamp: number;
}

interface ContentPreviewProps {
  bodyHtml: string;
  blocks: WidgetBlockRow[];
  previewFlags: PreviewStorefrontFlags;
  activeBlockId: string | null;
  scrollRequest?: BlockScrollRequest | null;
  onActiveBlock: (id: string) => void;
  positionOptions: PositionOption[];
  onChangeBlock: (id: string, next: WidgetBlockRow) => void;
  onDeleteBlock: (id: string) => void;
  previewAppearance?: { primaryColor: string; fontFamily?: string } | null;
  readOnly?: boolean;
}

/** Bài viết / trang kèm block như trên website — kéo tay nắm ⠿ hoặc ↑/↓ để đổi vị trí block. */
export function ContentPreview({
  bodyHtml,
  blocks,
  previewFlags,
  activeBlockId,
  scrollRequest,
  onActiveBlock,
  positionOptions,
  onChangeBlock,
  onDeleteBlock,
  previewAppearance,
  readOnly = false,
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
      if (readOnly) return;
      const block = blocks.find((b) => b.id === id);
      if (block && block.position !== position) onChangeBlock(id, { ...block, position });
      onActiveBlock(id);
    },
    [blocks, onChangeBlock, onActiveBlock, readOnly],
  );

  usePreviewBlockDrag(previewRef, moveBlockTo);

  const scrollStamp = scrollRequest?.stamp ?? null;
  const scrollBlockId = scrollRequest?.blockId ?? null;
  useEffect(() => {
    if (scrollStamp === null || scrollBlockId === null) return;
    const target = [...(previewRef.current?.querySelectorAll(`[${PREVIEW_ATTR.BLOCK_ID}]`) ?? [])].find(
      (element) => element.getAttribute(PREVIEW_ATTR.BLOCK_ID) === scrollBlockId,
    );
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }, [scrollStamp, scrollBlockId]);

  /** ↑/↓: sang vị trí liền trước / liền sau trong bài (đầu bài → sau đoạn 1 → … → cuối bài). */
  const stepBlock = useCallback(
    (id: string, direction: string) => {
      const block = blocks.find((b) => b.id === id);
      if (!block) return;
      const next = stepBlockPosition(
        positionOptions.map((o) => o.value),
        block.position,
        direction === MoveDirection.Up ? StepDirection.Up : StepDirection.Down,
      );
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

      const deleteBtn = t.closest(`[${PREVIEW_ATTR.DELETE}]`);
      if (deleteBtn && root.contains(deleteBtn)) {
        const id = deleteBtn.closest(`[${PREVIEW_ATTR.BLOCK_ID}]`)?.getAttribute(PREVIEW_ATTR.BLOCK_ID);
        if (id && !readOnly) onDeleteBlock(id);
        return;
      }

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

      const titleLabel = t.closest<HTMLElement>(`[${PREVIEW_ATTR.TITLE_EDIT}]`);
      if (titleLabel && root.contains(titleLabel)) {
        const id = titleLabel.closest(`[${PREVIEW_ATTR.BLOCK_ID}]`)?.getAttribute(PREVIEW_ATTR.BLOCK_ID);
        const block = id ? blocks.find((b) => b.id === id) : undefined;
        if (!id || !block) return;
        onActiveBlock(id);
        if (readOnly) return;
        const ordinal = blockOrdinals[id] ?? 1;
        beginPreviewTitleEdit({
          label: titleLabel,
          saveButton: titleLabel.closest('.wg-admin-block-chrome')?.querySelector<HTMLElement>(`[${PREVIEW_ATTR.TITLE_SAVE}]`) ?? null,
          initial: block.title ?? '',
          placeholder: `Tiêu đề cho block ${ordinal}`,
          inputLabel: `Tiêu đề hiển thị của block ${ordinal}`,
          onCommit: (title) => onChangeBlock(id, { ...block, title }),
        });
        return;
      }

      if (t.closest('a') || t.closest('button') || t.closest('input')) return;
      const id = t.closest(`[${PREVIEW_ATTR.BLOCK_ID}]`)?.getAttribute(PREVIEW_ATTR.BLOCK_ID);
      if (id) onActiveBlock(id);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [previewHtml, blocks, blockOrdinals, onActiveBlock, onChangeBlock, onDeleteBlock, stepBlock, readOnly]);

  const surfaceStyle = useMemo((): CSSProperties => {
    const primary = previewAppearance?.primaryColor?.trim() || DEFAULT_PREVIEW_COLOR;
    const font = previewAppearance?.fontFamily?.trim();
    const style: CSSProperties & Record<string, string> = { '--wg-color': primary };
    if (font) style['--wg-font'] = font;
    return style;
  }, [previewAppearance]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-subtle px-4 py-6 [scrollbar-gutter:stable] md:px-8">
      {blocks.length > 0 && !readOnly ? (
        <p className="mx-auto mb-4 flex w-fit items-center gap-2 rounded-full border border-outline-variant bg-surface px-3.5 py-1.5 text-[13px] text-on-surface-variant">
          <GripVertical className="size-4" aria-hidden />
          Kéo tay nắm để đặt block giữa các đoạn văn, hoặc dùng ↑ ↓
        </p>
      ) : null}
      <div className="w-full overflow-hidden rounded-2xl bg-paper text-on-paper shadow-card">
        <div
          ref={previewRef}
          className={cn('wg-preview wg-preview-root w-full px-6 py-8 text-[15px] leading-relaxed md:px-10 [&_a]:text-paper-link [&_p]:mb-3 [&_p:last-child]:mb-0', readOnly && 'wg-preview-readonly')}
          style={surfaceStyle}
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      </div>
      <p className="mt-3 text-center text-xs text-on-surface-variant">
        Bản xem trước có thể khác giao diện thật một chút — kiểm tra lại bằng “Xem trên website”.
      </p>
    </div>
  );
}
