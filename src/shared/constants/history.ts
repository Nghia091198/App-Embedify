export const HistoryRange = {
  Days7: '7d',
  Days30: '30d',
  Days90: '90d',
  All: 'all',
} as const;

export type HistoryRange = (typeof HistoryRange)[keyof typeof HistoryRange];

export const DEFAULT_HISTORY_RANGE: HistoryRange = HistoryRange.Days7;

export const HISTORY_RANGE_DAYS: Record<Exclude<HistoryRange, 'all'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

export const HISTORY_PAGE_SIZE = 30;
export const HISTORY_MAX_PAGE_SIZE = 100;
export const HISTORY_ACTORS_LIMIT = 1000;
export const HISTORY_CURSOR_MAX_LENGTH = 200;

export const HISTORY_USER_KEY_MAX_LENGTH = 128;
export const UNKNOWN_ACTOR_KEY = 'unknown';
export const ACTOR_SUB_KEY_PREFIX = 'sub:';
export const ACTOR_EMAIL_KEY_PREFIX = 'email:';
export const HISTORY_USER_KEY_PATTERN = /^(unknown|sub:.+|email:.+)$/;

export const BlockSettingField = {
  Title: 'title',
  Position: 'position',
  DisplayType: 'display_type',
  GridDesktopCols: 'grid_desktop_cols',
  GridMobileCols: 'grid_mobile_cols',
  SliderDesktopCount: 'slider_desktop_count',
  SliderMobileCount: 'slider_mobile_count',
  GridGapPx: 'grid_gap_px',
} as const;

export type BlockSettingField = (typeof BlockSettingField)[keyof typeof BlockSettingField];

export const SETTING_CHANGED_TYPE = 'setting_changed';
