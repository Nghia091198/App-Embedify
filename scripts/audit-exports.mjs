#!/usr/bin/env node
/**
 * Báo cáo export của một thư mục: được dùng ở src/ (ngoài chính file đó), chỉ ở tests/, hay không ai dùng.
 *   node scripts/audit-exports.mjs src/server/lib
 * Chỉ đọc, không sửa file nào.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const target = path.resolve(ROOT, process.argv[2] ?? 'src/server/lib');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(e.name)) out.push(full);
  }
  return out;
}

const srcFiles = walk(path.join(ROOT, 'src'));
const testFiles = fs.existsSync(path.join(ROOT, 'tests')) ? walk(path.join(ROOT, 'tests')) : [];
const read = new Map([...srcFiles, ...testFiles].map((f) => [f, fs.readFileSync(f, 'utf8')]));

const EXPORT_RE =
  /export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_LIST_RE = /export\s+(?:type\s+)?\{([^}]+)\}(?!\s*from)/g;

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const rows = [];
for (const file of walk(target)) {
  const text = read.get(file);
  const names = new Set();
  for (const m of text.matchAll(EXPORT_RE)) names.add(m[1]);
  for (const m of text.matchAll(EXPORT_LIST_RE)) {
    for (const part of m[1].split(',')) {
      const n = part.trim().split(/\s+as\s+/).pop()?.replace(/^type\s+/, '').trim();
      if (n) names.add(n);
    }
  }
  for (const name of names) {
    const re = new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`);
    const inSrc = srcFiles.filter((f) => f !== file && re.test(read.get(f))).map(rel);
    const inTests = testFiles.filter((f) => re.test(read.get(f))).map(rel);
    rows.push({ file: rel(file), name, inSrc, inTests });
  }
}

const group = (label, list) => {
  console.log(`\n=== ${label} (${list.length})`);
  for (const r of list) {
    console.log(`  ${r.file} :: ${r.name}${r.inTests.length ? `   [tests: ${r.inTests.length}]` : ''}`);
  }
};
group('KHÔNG AI DÙNG', rows.filter((r) => !r.inSrc.length && !r.inTests.length));
group('CHỈ TEST DÙNG', rows.filter((r) => !r.inSrc.length && r.inTests.length));
console.log('\n=== NƠI DÙNG TRONG src (theo file)');
const byFile = new Map();
for (const r of rows.filter((x) => x.inSrc.length)) {
  const s = byFile.get(r.file) ?? new Set();
  r.inSrc.forEach((u) => s.add(u.replace(/^src\//, '')));
  byFile.set(r.file, s);
}
for (const [f, users] of byFile) console.log(`  ${f}\n      ← ${[...users].sort().join('\n      ← ')}`);
