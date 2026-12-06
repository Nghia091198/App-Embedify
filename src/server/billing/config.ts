const ENV_KEY = 'BILLING_ENABLED';
const ENABLED_VALUE = 'true';

export interface BillingConfig {
  enabled: boolean;
}

export function getBillingConfig(): BillingConfig {
  const raw = process.env[ENV_KEY] ?? '';
  return { enabled: raw.trim().toLowerCase() === ENABLED_VALUE };
}
