import fs from 'node:fs';
import path from 'node:path';

/**
 * Nạp file .env theo đúng thứ tự ưu tiên của Vite (`loadEnv`):
 *   .env  <  .env.local  <  .env.[mode]  <  .env.[mode].local
 * Biến đã có sẵn trong process.env (Docker / CI / shell) LUÔN thắng file.
 * Không phụ thuộc thư viện ngoài; trả về danh sách file đã nạp để log.
 */
export function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1]!;
    let value = m[2] ?? '';
    const quote = value[0];
    if ((quote === '"' || quote === "'" || quote === '`') && value.length >= 2) {
      const end = value.indexOf(quote, 1);
      value = end > 0 ? value.slice(1, end) : value.slice(1);
      if (quote === '"') value = value.replace(/\\n/g, '\n').replace(/\\r/g, '\r');
    } else {
      const hash = value.search(/\s#/);
      if (hash >= 0) value = value.slice(0, hash);
      value = value.trim();
    }
    out[key] = value;
  }
  return out;
}

export function loadEnvFiles(rootDir: string, mode: string, target: NodeJS.ProcessEnv = process.env): string[] {
  const preset = new Set(Object.keys(target));
  const files = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];
  const merged: Record<string, string> = {};
  const loaded: string[] = [];
  for (const name of files) {
    const file = path.join(rootDir, name);
    if (!fs.existsSync(file)) continue;
    Object.assign(merged, parseEnvFile(fs.readFileSync(file, 'utf8')));
    loaded.push(name);
  }
  for (const [k, v] of Object.entries(merged)) {
    if (!preset.has(k)) target[k] = v;
  }
  return loaded;
}
