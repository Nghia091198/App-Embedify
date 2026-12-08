import { TourTarget } from '@/client/content/onboardingTour';
import type { ReactNode } from 'react';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { ListRowThumbnail } from '@/client/components/ListRowThumbnail';
import { cn } from '@/client/lib/cn';
import { ContentType } from '@/shared/constants/contentType';
import type { AdminContentRow } from '@/shared/types/adminApi';

const SKELETON_ROW_COUNT = 8;

const TagTone = {
  Ok: 'ok',
  Warning: 'warning',
  Neutral: 'neutral',
} as const;

type TagTone = (typeof TagTone)[keyof typeof TagTone];

const TAG_CLASS: Record<TagTone, string> = {
  [TagTone.Ok]: 'bg-tone-green-bg text-on-surface',
  [TagTone.Warning]: 'bg-tone-amber-bg text-on-surface',
  [TagTone.Neutral]: 'bg-subtle text-on-surface-variant',
};

function StatusTag({ tone, children }: { tone: TagTone; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium', TAG_CLASS[tone])}>
      {children}
    </span>
  );
}

function subtitleOf(type: ContentType, row: AdminContentRow): string {
  switch (type) {
    case ContentType.Article:
      return row.blog_handle ? `Blog: ${row.blog_handle}` : '';
    case ContentType.Page:
      return row.handle ? `/pages/${row.handle}` : '';
    case ContentType.Product:
      return [row.price, row.published === false ? 'Ẩn' : ''].filter(Boolean).join(' · ');
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

interface ContentTableProps {
  contentType: ContentType;
  rows: readonly AdminContentRow[] | null;
  onOpen: (row: AdminContentRow) => void;
}

export function ContentTable({ contentType, rows, onOpen }: ContentTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-outline-variant text-left text-xs uppercase tracking-wide text-on-surface-variant">
            <th scope="col" className="px-4 py-3 font-medium">
              Nội dung
            </th>
            <th scope="col" className="px-3 py-3 font-medium">
              Block / sản phẩm
            </th>
            <th scope="col" className="px-3 py-3 font-medium">
              Trạng thái
            </th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody aria-busy={rows === null}>
          {rows === null
            ? Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => <SkeletonRow key={index} />)
            : rows.map((row) => <ContentRow key={`${contentType}-${row.id}`} contentType={contentType} row={row} onOpen={onOpen} />)}
        </tbody>
      </table>
    </div>
  );
}

function ContentRow({ contentType, row, onOpen }: { contentType: ContentType; row: AdminContentRow; onOpen: (row: AdminContentRow) => void }) {
  const configured = row.block_count > 0;
  const subtitle = subtitleOf(contentType, row);
  return (
    <tr className="border-b border-outline-variant last:border-b-0 hover:bg-hover">
      <td className="px-4 py-3">
        <button type="button" onClick={() => onOpen(row)} className="flex w-full items-center gap-3 text-left">
          <ListRowThumbnail src={row.thumbnail} />
          <span className="min-w-0">
            <span className="line-clamp-2 font-medium text-on-surface">{row.title}</span>
            {subtitle ? <span className="mt-0.5 block truncate text-xs text-on-surface-variant">{subtitle}</span> : null}
          </span>
        </button>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-on-surface-variant">
        {configured ? `${row.block_count} block · ${row.product_count} SP` : '—'}
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-wrap gap-1">
          <StatusTag tone={configured ? TagTone.Ok : TagTone.Neutral}>{configured ? 'Đã có block' : 'Chưa có block'}</StatusTag>
          {row.out_of_stock_count > 0 ? <StatusTag tone={TagTone.Warning}>{row.out_of_stock_count} hết hàng</StatusTag> : null}
        </div>
      </td>
      <td className="px-4 py-3 text-right">
        <Button variant={configured ? ButtonVariant.Outlined : ButtonVariant.Tonal} data-tour={TourTarget.ContentOpen} onClick={() => onOpen(row)}>
          {configured ? 'Chỉnh sửa' : '+ Gắn block'}
        </Button>
      </td>
    </tr>
  );
}

function SkeletonRow() {
  return (
    <tr aria-hidden className="border-b border-outline-variant last:border-b-0">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="size-12 shrink-0 animate-pulse rounded-md bg-subtle" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-subtle" />
        </div>
      </td>
      <td className="px-3 py-3">
        <div className="h-4 w-24 animate-pulse rounded bg-subtle" />
      </td>
      <td className="px-3 py-3">
        <div className="h-6 w-24 animate-pulse rounded-md bg-subtle" />
      </td>
      <td className="px-4 py-3" />
    </tr>
  );
}
