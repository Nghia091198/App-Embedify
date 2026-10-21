#!/usr/bin/env node
/**
 * Di chuyển toàn bộ src/**\/*.test.ts(x) → tests/** (giữ nguyên cấu trúc thư mục con)
 * và viết lại đường dẫn import tương đối sang alias `@/`.
 *
 *   node scripts/move-tests-to-root.mjs --dry   # xem trước, không ghi gì
 *   node scripts/move-tests-to-root.mjs         # thực hiện
 *
 * - File đã được git track → `git mv` (giữ lịch sử), file chưa track → di chuyển thường.
 * - Viết lại: import/export ... from '...', import '...', import('...'),
 *   vi.mock / vi.doMock / vi.unmock / vi.doUnmock / vi.importActual<T> / vi.importMock.
 * - Chạy lại nhiều lần an toàn: không còn test trong src/ thì không làm gì.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const TESTS = path.join(ROOT, 'tests');
const DRY = process.argv.includes('--dry');
const TEST_FILE = /\.test\.tsx?$/;

if (!fs.existsSync(SRC)) {
  console.error(`Không thấy thư mục src/ tại ${ROOT}. Hãy chạy lệnh từ root project.`);
  process.exit(1);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (TEST_FILE.test(entry.name)) out.push(full);
  }
  return out;
}

const toPosix = (p) => p.split(path.sep).join('/');

/** Đổi 1 specifier tương đối (tính từ file cũ) sang specifier hợp lệ ở vị trí mới. */
function rewriteSpecifier(spec, oldFile, newFile) {
  if (!spec.startsWith('./') && !spec.startsWith('../')) return spec;
  const target = path.resolve(path.dirname(oldFile), spec);
  const relToSrc = path.relative(SRC, target);
  if (!relToSrc.startsWith('..') && !path.isAbsolute(relToSrc)) {
    return `@/${toPosix(relToSrc)}`;
  }
  // Trỏ ra ngoài src/ (vd. public/, package.json) → giữ tương đối, tính lại từ vị trí mới.
  let rel = toPosix(path.relative(path.dirname(newFile), target));
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return rel;
}

const PATTERNS = [
  // import x from '...';  export { x } from '...';  import type { T } from '...'
  /(\bfrom\s*)(['"])([^'"]+)\2/g,
  // import '...';
  /(\bimport\s+)(['"])([^'"]+)\2/g,
  // import('...')  vi.mock('...')  vi.doMock('...')  vi.importActual<T>('...') ...
  /(\b(?:import|vi\.(?:mock|doMock|unmock|doUnmock|importActual|importMock))\s*(?:<[^()]*?>)?\s*\(\s*)(['"])([^'"]+)\2/g,
];

function rewriteContent(content, oldFile, newFile) {
  const changes = [];
  let out = content;
  for (const re of PATTERNS) {
    out = out.replace(re, (m, prefix, quote, spec) => {
      const next = rewriteSpecifier(spec, oldFile, newFile);
      if (next === spec) return m;
      changes.push(`${spec} → ${next}`);
      return `${prefix}${quote}${next}${quote}`;
    });
  }
  return { out, changes };
}

function isTracked(file) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', file], { cwd: ROOT, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const files = walk(SRC).sort();
if (files.length === 0) {
  console.log('Không còn file test nào trong src/ — có thể đã di chuyển rồi.');
  process.exit(0);
}

let moved = 0;
const conflicts = [];
for (const oldFile of files) {
  const newFile = path.join(TESTS, path.relative(SRC, oldFile));
  const label = `${toPosix(path.relative(ROOT, oldFile))} → ${toPosix(path.relative(ROOT, newFile))}`;
  if (fs.existsSync(newFile)) {
    conflicts.push(label);
    continue;
  }
  const { out, changes } = rewriteContent(fs.readFileSync(oldFile, 'utf8'), oldFile, newFile);
  const tracked = isTracked(oldFile);
  console.log(`${DRY ? '[dry] ' : ''}${tracked ? 'git mv' : 'mv    '} ${label}`);
  for (const c of changes) console.log(`         ${c}`);

  if (DRY) continue;
  fs.mkdirSync(path.dirname(newFile), { recursive: true });
  if (tracked) execFileSync('git', ['mv', oldFile, newFile], { cwd: ROOT, stdio: 'inherit' });
  else fs.renameSync(oldFile, newFile);
  fs.writeFileSync(newFile, out);
  moved += 1;
}

if (conflicts.length) {
  console.warn(`\nBỏ qua ${conflicts.length} file vì đích đã tồn tại:`);
  for (const c of conflicts) console.warn(`  ${c}`);
}
console.log(
  DRY
    ? `\n[dry] Sẽ di chuyển ${files.length - conflicts.length} file. Chạy lại không có --dry để thực hiện.`
    : `\nĐã di chuyển ${moved} file vào tests/. Tiếp theo: npm test`,
);
