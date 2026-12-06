import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { APP_LISTING_URL } from '@/client/content/links';

interface RegisterPlanLinkProps {
  label: string;
  withArrow?: boolean;
  className?: string;
}

export function RegisterPlanLink({ label, withArrow = false, className }: RegisterPlanLinkProps) {
  return (
    <a
      href={APP_LISTING_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[20px] bg-danger px-5 text-sm font-bold text-on-danger ring-4 ring-danger/25 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-danger/50',
        className,
      )}
    >
      {label}
      {withArrow ? <Icon name="arrow_outward" className="text-[18px]" /> : null}
    </a>
  );
}
