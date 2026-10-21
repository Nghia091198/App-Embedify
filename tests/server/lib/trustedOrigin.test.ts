import { describe, expect, it } from 'vitest';
import { parseTrustedAppOrigin } from '@/server/lib/trustedOrigin.js';

describe('parseTrustedAppOrigin', () => {
  it('accepts valid https origin and strips path/query/hash', () => {
    expect(parseTrustedAppOrigin('https://app.example.com/some/path?x=1#top')).toBe(
      'https://app.example.com',
    );
  });

  it('rejects non-https origins', () => {
    expect(parseTrustedAppOrigin('http://app.example.com')).toBeNull();
  });

  it('rejects malformed values and empty input', () => {
    expect(parseTrustedAppOrigin('not-a-url')).toBeNull();
    expect(parseTrustedAppOrigin('')).toBeNull();
    expect(parseTrustedAppOrigin(undefined)).toBeNull();
  });

  it('rejects origin with credentials', () => {
    expect(parseTrustedAppOrigin('https://user:pass@app.example.com')).toBeNull();
  });
});
