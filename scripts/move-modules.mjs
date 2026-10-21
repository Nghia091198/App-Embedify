#!/usr/bin/env node
/**
 * Dời file theo bảng ánh xạ JSON và viết lại MỌI import trỏ tới chúng (src/, tests/, vite.config.ts).
 *
 *   node scripts/move-modules.mjs scripts/moves/<tên>.json --dry
 *   node scripts/move-modules.mjs scripts/moves/<tên>.json
 *
 * JSON: { "src/a/old.ts": "src/b/new.ts", ... }  (đường dẫn tính từ root project)
 * - File đã git track → `git mv` (giữ lịch sử).
 * - Giữ nguyên kiểu viết import: relative vẫn relative, `@/` vẫn `@/`, giữ đuôi `.js` / không đuôi.
 * - Sau khi chạy: tự kiểm tra mọi import tương đối / alias đều resolve được.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const TESTS = path.join(ROOT, 'tests');
const VITE_CONFIG = path.join(ROOT, 'vite.config.ts');
const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const mapFile = args.find((a) => !a.startsWith('--'));
if (!mapFile) {
  console.error('Thiếu file JSON ánh xạ.');
  process.exit(1);
}

const toPosix = (p) => p.split(path.sep).join('/');
const rel = (p) => toPosix(path.relative(ROOT, p));
const isCode = (p) => /\.(tsx?|mts|cts)$/.test(p) && !p.endsWith('.d.ts');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const mapping = new Map(
  Object.entries(JSON.parse(fs.readFileSync(path.resolve(ROOT, mapFile), 'utf8'))).map(([a, b]) => [
    path.resolve(ROOT, a),
    path.resolve(ROOT, b),
  ]),
);
for (const [from, to] of mapping) {
  if (!fs.existsSync(from)) {
    console.error(`Không thấy file nguồn: ${rel(from)}`);
    process.exit(1);
  }
  if (fs.existsSync(to)) {
    console.error(`Đích đã tồn tại: ${rel(to)}`);
    process.exit(1);
  }
}

let allFiles = new Set([...walk(SRC), ...walk(TESTS), ...(fs.existsSync(VITE_CONFIG) ? [VITE_CONFIG] : [])]);

const PATTERNS = [
  { re: /\b(import|export)(\s+type)?\s+[^;'"`]*?\bfrom\s*(['"])([^'"\n]+)\3/g, g: 4 },
  { re: /\bimport\s*(['"])([^'"\n]+)\1/g, g: 2 },
  {
    re: /\b(?:import|vi\.(?:mock|doMock|unmock|doUnmock|importActual|importMock))\s*(?:<[^()]*?>)?\s*\(\s*(['"])([^'"\n]+)\1/g,
    g: 2,
  },
];

function findSpecifiers(content) {
  const found = new Map();
  for (const { re, g } of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(content))) {
      const spec = m[g];
      const start = m.index + m[0].lastIndexOf(spec);
      if (!found.has(start)) found.set(start, { start, end: start + spec.length, spec });
    }
  }
  return [...found.values()].sort((a, b) => a.start - b.start);
}

function resolveSpec(spec, fromFile) {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('./') || spec.startsWith('../')) base = path.resolve(path.dirname(fromFile), spec);
  else return null;
  const cands = [
    [base, 'exact'],
    ...(base.endsWith('.js') ? [[base.slice(0, -3) + '.ts', 'js'], [base.slice(0, -3) + '.tsx', 'js']] : []),
    [base + '.ts', 'noext'],
    [base + '.tsx', 'noext'],
    [path.join(base, 'index.ts'), 'index'],
    [path.join(base, 'index.tsx'), 'index'],
  ];
  for (const [c, form] of cands) if (allFiles.has(c)) return { target: c, form };
  return { target: undefined, form: undefined };
}

function formatTarget(t, form) {
  if (form === 'js') return t.replace(/\.tsx?$/, '.js');
  if (form === 'noext') return t.replace(/\.tsx?$/, '');
  if (form === 'index') return path.dirname(t);
  return t;
}

const newContent = new Map();
for (const f of allFiles) {
  if (!isCode(f) && f !== VITE_CONFIG) continue;
  const content = fs.readFileSync(f, 'utf8');
  const newFile = mapping.get(f) ?? f;
  let out = '';
  let last = 0;
  for (const s of findSpecifiers(content)) {
    const r = resolveSpec(s.spec, f);
    if (!r || !r.target) continue;
    if (!mapping.has(r.target) && !mapping.has(f)) continue;
    const formatted = formatTarget(mapping.get(r.target) ?? r.target, r.form);
    let next;
    if (s.spec.startsWith('@/')) next = `@/${toPosix(path.relative(SRC, formatted))}`;
    else {
      next = toPosix(path.relative(path.dirname(newFile), formatted));
      if (!next.startsWith('.')) next = `./${next}`;
    }
    if (next !== s.spec) {
      out += content.slice(last, s.start) + next;
      last = s.end;
    }
  }
  out += content.slice(last);
  if (out !== content) newContent.set(f, out);
}

console.log(`${DRY ? '[dry] ' : ''}Dời ${mapping.size} file, viết lại import ở ${newContent.size} file:`);
for (const [a, b] of mapping) console.log(`  ${rel(a)} → ${rel(b)}`);
for (const f of newContent.keys()) if (!mapping.has(f)) console.log(`  ~ ${rel(f)}`);
if (DRY) process.exit(0);

let tracked = new Set();
try {
  tracked = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean).map((f) => path.join(ROOT, f)));
} catch {
  /* không có git → rename thường */
}
for (const [from, to] of mapping) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (tracked.has(from)) execFileSync('git', ['mv', from, to], { cwd: ROOT });
  else fs.renameSync(from, to);
}
for (const [f, text] of newContent) fs.writeFileSync(mapping.get(f) ?? f, text);

function pruneEmpty(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) pruneEmpty(path.join(dir, e.name));
  if (dir !== SRC && dir !== TESTS && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}
pruneEmpty(SRC);
pruneEmpty(TESTS);

allFiles = new Set([...walk(SRC), ...walk(TESTS), VITE_CONFIG].filter((f) => fs.existsSync(f)));
const broken = [];
for (const f of allFiles) {
  if (!isCode(f) && f !== VITE_CONFIG) continue;
  for (const s of findSpecifiers(fs.readFileSync(f, 'utf8'))) {
    const r = resolveSpec(s.spec, f);
    if (r && !r.target) broken.push(`${rel(f)}: '${s.spec}'`);
  }
}
console.log(`\nImport hỏng: ${broken.length}`);
for (const b of broken) console.log(`  ${b}`);
if (broken.length) process.exitCode = 1;
