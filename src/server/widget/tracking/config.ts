const ENV_KEY = 'TRACKING_ENABLED';
const ENABLED_VALUE = 'true';

export interface TrackingConfig {
  enabled: boolean;
}

export function getTrackingConfig(): TrackingConfig {
  const raw = process.env[ENV_KEY] ?? '';
  return { enabled: raw.trim().toLowerCase() === ENABLED_VALUE };
}
