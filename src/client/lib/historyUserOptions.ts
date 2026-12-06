import { UNKNOWN_ACTOR_LABEL } from '@/client/lib/historyTree';
import type { HistoryActor } from '@/shared/types/widget';

export interface HistoryUserOption {
  key: string;
  label: string;
}

export function userOptionsOf(actors: HistoryActor[], selected: string | undefined): HistoryUserOption[] {
  const options = actors.map((actor) => ({
    key: actor.key,
    label: actor.name?.trim() || actor.email?.trim() || UNKNOWN_ACTOR_LABEL,
  }));
  if (selected && !options.some((option) => option.key === selected)) {
    options.push({ key: selected, label: UNKNOWN_ACTOR_LABEL });
  }
  return options;
}
