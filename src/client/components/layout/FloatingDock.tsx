import { useState } from 'react';
import { TourLauncher } from '@/client/components/onboarding/TourLauncher';
import { SupportChat } from '@/client/components/support/SupportChat';
import { Icon } from '@/client/components/ui/Icon';
import { isFloatingDockHidden, saveFloatingDockHidden } from '@/client/utils/floatingDock';

export function FloatingDock() {
  const [hidden, setHidden] = useState(isFloatingDockHidden);

  const changeHidden = (next: boolean) => {
    setHidden(next);
    saveFloatingDockHidden(next);
  };

  if (hidden) {
    return (
      <button
        type="button"
        aria-label="Hiện nút hướng dẫn và chat"
        title="Hiện nút hướng dẫn và chat"
        onClick={() => changeHidden(false)}
        className="wg-fade-in fixed bottom-6 right-0 z-[60] inline-flex h-11 items-center gap-0.5 rounded-l-full bg-primary pl-2 pr-2.5 text-on-primary shadow-lg transition-[padding] duration-200 hover:pl-3.5 motion-reduce:transition-none"
      >
        <Icon name="chevron_left" className="text-[20px]" />
        <Icon name="support_agent" className="text-[22px]" />
      </button>
    );
  }

  return (
    <SupportChat
      stackedAbove={
        <>
          <button
            type="button"
            aria-label="Ẩn nút hướng dẫn và chat"
            title="Ẩn nút hướng dẫn và chat"
            onClick={() => changeHidden(true)}
            className="mr-3.5 inline-flex size-7 items-center justify-center rounded-full border border-outline-variant bg-surface text-on-surface-variant shadow-md hover:bg-hover hover:text-on-surface"
          >
            <Icon name="close" className="text-[16px]" />
          </button>
          <TourLauncher />
        </>
      }
    />
  );
}
