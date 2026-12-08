import { useCallback, useState } from 'react';
import { ProductPickerDialog } from '@/client/components/editor/ProductPickerDialog';
import { Icon } from '@/client/components/ui/Icon';
import type { ProductCollectionsState } from '@/client/hooks/useProductCollections';
import type { AdminContentListItem } from '@/shared/types/widget';

const SKELETON_ROW_COUNT = 4;

interface BlockCollectionsTabProps {
  ordinal: number;
  groups: ProductCollectionsState;
  addedIds: ReadonlySet<string>;
  full: boolean;
  maxProducts: number;
  readOnly?: boolean;
  onAdd: (item: AdminContentListItem) => void;
}

export function BlockCollectionsTab({ ordinal, groups, addedIds, full, maxProducts, readOnly = false, onAdd }: BlockCollectionsTabProps) {
  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null);
  const closePicker = useCallback(() => setOpenCollectionId(null), []);
  const { collections } = groups;

  if (groups.loading && collections.length === 0) {
    return (
      <div aria-hidden className="flex flex-col gap-2">
        {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-xl bg-subtle" />
        ))}
      </div>
    );
  }

  if (collections.length === 0) {
    return (
      <p role="status" className="rounded-xl bg-subtle px-3 py-6 text-center text-sm text-on-surface-variant">
        Shop chưa có nhóm sản phẩm.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-on-surface-variant">Chọn một nhóm để mở danh sách sản phẩm của nhóm và thêm vào block.</p>
      <ul aria-label="Nhóm sản phẩm" className="flex flex-col gap-2">
        {collections.map((collection) => (
          <li key={collection.id}>
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={readOnly}
              onClick={() => setOpenCollectionId(collection.id)}
              className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-outline-variant bg-surface px-3 text-left transition-colors hover:border-primary hover:bg-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="folder" className="text-[20px] text-primary" />
              <span data-collection-title className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
                {collection.title || collection.handle || collection.id}
              </span>
              <Icon name="open_in_new" className="text-[18px] text-on-surface-variant" />
            </button>
          </li>
        ))}
      </ul>
      {openCollectionId !== null ? (
        <ProductPickerDialog
          ordinal={ordinal}
          addedIds={addedIds}
          full={full}
          maxProducts={maxProducts}
          initialCollectionId={openCollectionId}
          onAdd={onAdd}
          onClose={closePicker}
        />
      ) : null}
    </div>
  );
}
