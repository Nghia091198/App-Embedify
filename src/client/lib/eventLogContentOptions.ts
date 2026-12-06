import type { SelectOption } from '@/client/components/ui/Select';
import { contentTypeLabel } from '@/shared/constants/contentType';
import type { TrackingContentOption } from '@/shared/types/trackingReport';

const ALL_CONTENTS_LABEL = 'Tất cả nội dung';

export function contentOptionValue(option: Pick<TrackingContentOption, 'content_type' | 'content_id'>): string {
  return `${option.content_type}:${option.content_id}`;
}

export function contentSelectOptions(contents: readonly TrackingContentOption[], selected: string): SelectOption[] {
  const options: SelectOption[] = [{ value: '', label: ALL_CONTENTS_LABEL }];
  for (const option of contents) {
    const label = `${option.title ?? `Nội dung #${option.content_id}`} · ${contentTypeLabel(option.content_type)}`;
    options.push({ value: contentOptionValue(option), label });
  }
  if (selected && !options.some((option) => option.value === selected)) {
    options.push({ value: selected, label: `Nội dung #${selected.split(':')[1] ?? selected}` });
  }
  return options;
}
