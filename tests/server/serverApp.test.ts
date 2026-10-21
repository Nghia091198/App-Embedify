import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerApp } from '@/server/serverApp';
import { HARAVAN_OAUTH_CALLBACK_PATH } from '@/server/haravan/shared/oauthCallbackPaths';

let server: Server;
let base = '';
let distDir = '';

beforeAll(async () => {
  distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>SPA</title>');
  fs.mkdirSync(path.join(distDir, 'assets'));
  fs.writeFileSync(path.join(distDir, 'assets', 'index-abc.js'), 'console.log(1)');
  fs.writeFileSync(path.join(distDir, 'widget-snippet.js'), '/*snippet*/');

  const backend = express();
  backend.get('/api/auth/me', (_req, res) => res.json({ me: true }));
  backend.post(HARAVAN_OAUTH_CALLBACK_PATH, express.text({ type: '*/*' }), (req, res) =>
    res.json({ handled: 'post-callback', body: req.body }),
  );
  backend.post('/hook', (_req, res) => res.json({ hook: true }));

  server = createServerApp({ distDir, backend }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  fs.rmSync(distDir, { recursive: true, force: true });
});

describe('createServerApp', () => {
  it('GET callback OAuth → index.html (SPA), không vào backend', async () => {
    const r = await fetch(`${base}${HARAVAN_OAUTH_CALLBACK_PATH}?code=1&state=2`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('<title>SPA</title>');
  });

  it('POST callback OAuth → backend nhận nguyên body', async () => {
    const r = await fetch(`${base}${HARAVAN_OAUTH_CALLBACK_PATH}`, { method: 'POST', body: 'code=1&id_token=x' });
    expect(await r.json()).toEqual({ handled: 'post-callback', body: 'code=1&id_token=x' });
  });

  it('/api và /hook → backend', async () => {
    expect(await (await fetch(`${base}/api/auth/me`)).json()).toEqual({ me: true });
    expect(await (await fetch(`${base}/hook`, { method: 'POST' })).json()).toEqual({ hook: true });
  });

  it('/api không có route → 404 JSON, không trả HTML', async () => {
    const r = await fetch(`${base}/api/khong-co`);
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: 'not_found' });
  });

  it('widget-snippet.js cache 5 phút, /assets cache 1 năm', async () => {
    const s = await fetch(`${base}/widget-snippet.js`);
    expect(s.headers.get('cache-control')).toBe('public, max-age=300, stale-while-revalidate=60');
    const a = await fetch(`${base}/assets/index-abc.js`);
    expect(a.headers.get('cache-control')).toContain('immutable');
  });

  it('route SPA bất kỳ → index.html; /health → ok', async () => {
    const r = await fetch(`${base}/settings?view=history`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('SPA');
    expect(await (await fetch(`${base}/health`)).json()).toMatchObject({ ok: true });
  });

  it('thiếu dist/index.html → báo lỗi rõ ràng', () => {
    expect(() => createServerApp({ distDir: '/khong-ton-tai', backend: express() })).toThrow(/npm run build/);
  });
});
