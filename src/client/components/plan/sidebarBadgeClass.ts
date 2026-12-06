import { type SidebarBadgeTone, SidebarBadgeTone as BadgeTone } from '@/client/lib/planView';

export const BADGE_CLASS: Readonly<Record<SidebarBadgeTone, string>> = {
  [BadgeTone.Trial]: 'bg-accent text-sidebar',
  [BadgeTone.Ending]: 'bg-sidebar-warning text-sidebar',
  [BadgeTone.Ended]: 'bg-sidebar-danger text-sidebar',
};
