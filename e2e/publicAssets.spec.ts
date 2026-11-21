import { expect, test } from '@playwright/test';

const PUBLIC_WIDGET_ASSETS = {
  snippet: '/widget-snippet.js',
  frame: '/widget-frame.html',
} as const;

for (const [name, path] of Object.entries(PUBLIC_WIDGET_ASSETS)) {
  test(`serves public widget ${name} at ${path}`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
  });
}
