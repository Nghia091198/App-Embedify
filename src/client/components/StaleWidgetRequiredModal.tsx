interface StaleWidgetRequiredModalProps {
  open: boolean;
  saving: boolean;
  onRemove: () => void;
  onClose: () => void;
}

export function StaleWidgetRequiredModal({
  open,
  saving,
  onRemove,
  onClose,
}: StaleWidgetRequiredModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stale-widget-gate-title"
    >
      <div className="w-full max-w-md rounded-xl border border-amber-200 bg-white p-5 shadow-lg">
        <h3 id="stale-widget-gate-title" className="text-base font-bold text-amber-950">
          Cần gỡ mã widget cũ trước
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Haravan vẫn còn placeholder / comment widget trong mô tả, trong khi app không còn block trong
          DB. Bạn cần gỡ mã cũ trên Haravan trước khi thêm block hoặc sản phẩm mới — nếu không, storefront
          có thể hiển thị skin widget trùng lặp.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onRemove}
            disabled={saving}
            className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Đang gỡ…' : 'Gỡ mã widget trên Haravan'}
          </button>
        </div>
      </div>
    </div>
  );
}
