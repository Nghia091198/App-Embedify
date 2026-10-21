import type { Response } from 'express';
import { updateSessionTokens } from '../../db/sessionStore.js';
import { haravanTokenRequest } from '../../lib/http/haravanClient.js';
import { logger } from '../../lib/logger.js';
import type { HaravanRequest } from '../authMiddleware.js';

type TokenResponse = {
  access_token?: unknown;
  refresh_token?: unknown;
  id_token?: unknown;
  expires_in?: unknown;
};

async function exchangeRefresh(refreshToken: string): Promise<{
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
} | null> {
  const clientId = process.env.HARAVAN_CLIENT_ID?.trim();
  const clientSecret = process.env.HARAVAN_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    logger.error('refresh token: missing HARAVAN_CLIENT_ID/SECRET');
    return null;
  }
  const form = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });
  // POST: chỉ retry khi 429 (mặc định của httpClient) — tránh dùng refresh_token 2 lần.
  const res = await haravanTokenRequest<TokenResponse>(form);
  const data = res.data;
  if (!res.ok || !data?.access_token) {
    logger.warn('refresh token failed', { status: res.status, error: res.error });
    return null;
  }
  return {
    access_token: String(data.access_token),
    refresh_token: data.refresh_token != null ? String(data.refresh_token) : undefined,
    id_token: data.id_token != null ? String(data.id_token) : undefined,
    expires_in: Number(data.expires_in ?? 86400),
  };
}

export async function refreshHandler(req: HaravanRequest, res: Response): Promise<void> {
  const s = req.haravanSession;
  if (!s?.refresh_token) {
    res.status(400).json({ error: 'no_refresh_token' });
    return;
  }
  const tokens = await exchangeRefresh(s.refresh_token);
  if (!tokens) {
    res.status(401).json({ error: 'refresh_failed' });
    return;
  }
  const exp = new Date(Date.now() + tokens.expires_in * 1000);
  try {
    await updateSessionTokens(s.id, {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token ?? s.refresh_token,
      id_token: tokens.id_token ?? s.id_token,
      token_expires_at: exp,
    });
    res.json({ ok: true, expires_at: exp.toISOString() });
  } catch (err) {
    logger.error('refresh: session update failed', { err });
    res.status(500).json({ error: 'session_update_failed' });
  }
}
