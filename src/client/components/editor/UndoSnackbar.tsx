interface UndoSnackbarProps {
  message: string;
  title: string;
  onUndo: () => void;
}

export function UndoSnackbar({ message, title, onUndo }: UndoSnackbarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className="wg-fade-in pointer-events-auto flex max-w-full items-center gap-3 rounded-lg bg-sidebar py-1 pl-4 pr-1 text-sm text-on-sidebar shadow-card"
      >
        <span className="whitespace-nowrap">{message}</span>
        <span className="max-w-[220px] truncate font-medium text-accent" title={title}>
          {title}
        </span>
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex h-10 shrink-0 items-center rounded-full px-3 font-medium text-accent hover:bg-sidebar-active"
        >
          Hoàn tác
        </button>
      </div>
    </div>
  );
}
