const ENV_KEY = 'API_DOCS_ENABLED';
const ENABLED_VALUE = 'true';
const DISABLED_VALUE = 'false';
const PRODUCTION_ENV = 'production';

export function isApiDocsEnabled(): boolean {
  const flag = (process.env[ENV_KEY] ?? '').trim().toLowerCase();
  if (flag === ENABLED_VALUE) return true;
  if (flag === DISABLED_VALUE) return false;
  return process.env.NODE_ENV !== PRODUCTION_ENV;
}
