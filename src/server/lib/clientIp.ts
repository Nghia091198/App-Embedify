import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';

const UNKNOWN_IP = 'unknown';
const MAX_IP_LENGTH = 45;
const IP_CHARS_RE = /^[0-9a-fA-F:.]+$/;

function cleanIp(raw: string | undefined | null): string | null {
  const value = (raw ?? '').trim();
  if (!value || value.length > MAX_IP_LENGTH || !IP_CHARS_RE.test(value)) return null;
  return value;
}

function lastForwardedFor(raw: string | undefined): string | null {
  if (!raw) return null;
  const parts = raw.split(',');
  return cleanIp(parts[parts.length - 1]);
}

function socketIp(c: Context): string | null {
  try {
    return cleanIp(getConnInfo(c).remote.address);
  } catch {
    return null;
  }
}

export function clientIpOf(c: Context): string {
  return (
    cleanIp(c.req.header('x-real-ip')) ??
    lastForwardedFor(c.req.header('x-forwarded-for')) ??
    socketIp(c) ??
    UNKNOWN_IP
  );
}
