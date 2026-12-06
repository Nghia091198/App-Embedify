import { WIDGET_DEFAULTS } from '../../shared/constants/widgetDefaults.js';

/** Phiên bản & liên hệ — đồng bộ `WIDGET_DEFAULTS` (single source). */
export const APP_VERSION = WIDGET_DEFAULTS.APP_VERSION;
export const APP_BUILD_DATE = WIDGET_DEFAULTS.APP_BUILD_DATE;

export const APP_INFO = {
  version: WIDGET_DEFAULTS.APP_VERSION,
  buildDate: WIDGET_DEFAULTS.APP_BUILD_DATE,
  supportEmail: WIDGET_DEFAULTS.APP_SUPPORT_EMAIL,
  supportUrl: WIDGET_DEFAULTS.APP_SUPPORT_URL,
} as const;
