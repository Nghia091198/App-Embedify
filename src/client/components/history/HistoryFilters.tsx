import { DEFAULT_HISTORY_FILTER, hasActiveHistoryFilter, type HistoryFilter } from '@/client/app/historyQuery';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { Select, SelectVariant, type SelectOption } from '@/client/components/ui/Select';
import { userOptionsOf } from '@/client/lib/historyUserOptions';
import { CONTENT_TYPES, contentTypeLabel, parseContentType } from '@/shared/constants/contentType';
import { daysLabel } from '@/client/content/planBenefits';
import { DEFAULT_HISTORY_RANGE, HistoryRange } from '@/shared/constants/history';
import { PLAN_LIMITS } from '@/shared/constants/plans';
import type { HistoryActor } from '@/shared/types/widget';

const RANGE_OPTIONS: readonly SelectOption[] = [
  { value: HistoryRange.Days7, label: '7 ngày qua' },
  { value: HistoryRange.Days30, label: '30 ngày qua' },
  { value: HistoryRange.Days90, label: '90 ngày qua' },
  { value: HistoryRange.All, label: `${daysLabel(PLAN_LIMITS.historyDays)} qua` },
];

const ALL_VALUE = '';

const TYPE_OPTIONS: readonly SelectOption[] = [
  { value: ALL_VALUE, label: 'Tất cả' },
  ...CONTENT_TYPES.map((type) => ({ value: type, label: contentTypeLabel(type) })),
];

interface HistoryFiltersProps {
  filter: HistoryFilter;
  actors: HistoryActor[];
  onChange: (filter: HistoryFilter) => void;
}

export function HistoryFilters({ filter, actors, onChange }: HistoryFiltersProps) {
  const userOptions: SelectOption[] = [
    { value: ALL_VALUE, label: 'Tất cả' },
    ...userOptionsOf(actors, filter.user).map((option) => ({ value: option.key, label: option.label })),
  ];

  const changeRange = (value: string) => {
    const range = RANGE_OPTIONS.find((option) => option.value === value)?.value as HistoryRange | undefined;
    if (range) onChange({ ...filter, range });
  };
  const changeType = (value: string) => onChange({ ...filter, type: parseContentType(value) ?? undefined });
  const changeUser = (value: string) => onChange({ ...filter, user: value === ALL_VALUE ? undefined : value });

  return (
    <div role="group" aria-label="Bộ lọc lịch sử" className="flex flex-wrap items-center gap-2">
      <Icon name="filter_list" className="mr-1 text-[22px] text-on-surface-variant" />
      <Select
        variant={SelectVariant.Chip}
        label="Thời gian"
        value={filter.range}
        options={RANGE_OPTIONS}
        active={filter.range !== DEFAULT_HISTORY_RANGE}
        onChange={changeRange}
      />
      <Select
        variant={SelectVariant.Chip}
        label="Loại"
        value={filter.type ?? ALL_VALUE}
        options={TYPE_OPTIONS}
        active={filter.type !== undefined}
        onChange={changeType}
      />
      <Select
        variant={SelectVariant.Chip}
        label="Người sửa"
        value={filter.user ?? ALL_VALUE}
        options={userOptions}
        active={filter.user !== undefined}
        onChange={changeUser}
      />
      {hasActiveHistoryFilter(filter) ? (
        <Button variant={ButtonVariant.Text} onClick={() => onChange(DEFAULT_HISTORY_FILTER)}>
          Xoá bộ lọc
        </Button>
      ) : null}
    </div>
  );
}
