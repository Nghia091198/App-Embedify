import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/client/components/ui/Icon';
import { useAccountActions } from '@/client/hooks/useAccountActions';
import { cn } from '@/client/lib/cn';

interface AccountMenuProps {
  shopName: string;
  loginEmail?: string | null;
  collapsed: boolean;
}

export function AccountMenu({ shopName, loginEmail = null, collapsed }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const { signOut, switchShop, signingOut, error } = useAccountActions();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative" role="group" aria-label={`Shop ${shopName}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={loginEmail ? `${shopName}\n${loginEmail}` : shopName}
        className={cn(
          'flex min-h-10 w-full items-center gap-2 rounded-xl bg-sidebar-active text-left text-on-sidebar-active hover:opacity-90',
          collapsed ? 'size-10 justify-center' : 'px-3 py-2',
        )}
      >
        <Icon name="storefront" className="shrink-0 text-[20px]" />
        {collapsed ? null : (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{shopName}</span>
              {loginEmail ? (
                <span data-login-email className="truncate text-xs text-on-sidebar">
                  {loginEmail}
                </span>
              ) : null}
            </span>
            <Icon name={open ? 'expand_less' : 'expand_more'} className="shrink-0 text-[20px]" />
          </>
        )}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Tài khoản"
          className={cn(
            'absolute z-[60] flex w-60 flex-col rounded-xl border border-outline-variant bg-surface py-1 text-sm text-on-surface shadow-lg',
            collapsed ? 'left-full top-0 ml-2' : 'left-0 top-full mt-1',
          )}
        >
          <div className="border-b border-outline-variant px-3 pb-2 pt-1">
            <p className="truncate font-medium">{shopName}</p>
            {loginEmail ? <p className="truncate text-xs text-on-surface-variant">{loginEmail}</p> : null}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={switchShop}
            className="flex min-h-11 items-center gap-3 px-3 text-left hover:bg-hover"
          >
            <Icon name="swap_horiz" className="text-[20px]" />
            <span className="flex flex-col">
              <span>Đổi shop</span>
              <span className="text-xs text-on-surface-variant">Chọn shop khác trên Haravan</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="flex min-h-11 items-center gap-3 px-3 text-left text-danger hover:bg-hover disabled:opacity-60"
          >
            <Icon name="logout" className="text-[20px]" />
            <span>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
          </button>
          {error ? (
            <p role="alert" className="px-3 pb-2 pt-1 text-xs text-danger">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
