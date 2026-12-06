import { Icon } from '@/client/components/ui/Icon';
import { IconSize, IconTone } from '@/client/components/ui/iconTones';
import { cn } from '@/client/lib/cn';

const TONE_CLASS: Readonly<Record<IconTone, string>> = {
  [IconTone.Blue]: 'bg-tone-blue-bg text-tone-blue-fg',
  [IconTone.Plum]: 'bg-tone-plum-bg text-tone-plum-fg',
  [IconTone.Teal]: 'bg-tone-teal-bg text-tone-teal-fg',
  [IconTone.Gold]: 'bg-tone-gold-bg text-tone-gold-fg',
  [IconTone.Amber]: 'bg-tone-amber-bg text-tone-amber-fg',
  [IconTone.Coral]: 'bg-tone-coral-bg text-tone-coral-fg',
  [IconTone.Green]: 'bg-tone-green-bg text-tone-green-fg',
  [IconTone.Brand]: 'bg-tone-brand-bg text-tone-brand-fg',
};

const SIZE_CLASS: Readonly<Record<IconSize, { box: string; icon: string }>> = {
  [IconSize.Small]: { box: 'size-8', icon: 'text-[19px]' },
  [IconSize.Medium]: { box: 'size-10', icon: 'text-[22px]' },
};

interface IconBadgeProps {
  icon: string;
  tone: IconTone;
  size?: IconSize;
  className?: string;
}

export function IconBadge({ icon, tone, size = IconSize.Medium, className }: IconBadgeProps) {
  const sizing = SIZE_CLASS[size];
  return (
    <span
      aria-hidden
      data-tone={tone}
      className={cn('flex shrink-0 items-center justify-center rounded-xl', sizing.box, TONE_CLASS[tone], className)}
    >
      <Icon name={icon} filled className={sizing.icon} />
    </span>
  );
}
