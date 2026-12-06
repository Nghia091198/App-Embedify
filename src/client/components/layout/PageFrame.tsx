import type { ReactNode, Ref } from 'react';
import { cn } from '@/client/lib/cn';
import { PAGE_SCROLL_CLASS, PAGE_WIDTH_CLASS } from '@/client/lib/pageLayout';

interface PageFrameProps {
  children: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
}

export function PageFrame({ children, scrollRef }: PageFrameProps) {
  return (
    <div ref={scrollRef} className={PAGE_SCROLL_CLASS}>
      <div className={cn(PAGE_WIDTH_CLASS, 'flex flex-col gap-4')}>{children}</div>
    </div>
  );
}
