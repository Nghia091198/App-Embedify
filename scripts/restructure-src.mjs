#!/usr/bin/env node
/**
 * Tái cấu trúc src/ → client / server / shared / storefront và gom test về tests/.
 *
 *   node scripts/restructure-src.mjs --dry      # xem trước: bảng phân loại + cảnh báo, KHÔNG ghi gì
 *   node scripts/restructure-src.mjs            # thực hiện (yêu cầu git working tree sạch)
 *   node scripts/restructure-src.mjs --force    # bỏ qua kiểm tra working tree (không khuyến nghị)
 *   thêm --verbose để in từng file sẽ di chuyển
 *
 * Quy tắc:
 *   app/ pages/ components/ hooks/ index.css vite-env.d.ts      → client/
 *   db/ haravan/ widget/ api/ scripts/ server/                   → server/
 *   types/                                                        → shared/types/
 *   lib/**  → phân loại TỰ ĐỘNG theo đồ thị import (value import):
 *             chỉ client dùng → client/lib, chỉ server dùng → server/lib, cả hai → shared/lib,
 *             không ai dùng (chỉ test) → storefront/ nếu là code storefront, ngược lại shared/lib (+ cảnh báo)
 *   src/**\/*.test.ts(x) và tests/**   → tests/<đường dẫn mới tương ứng>
 *
 * Viết lại MỌI import (relative + alias `@/`, kể cả vi.mock / import()) ở src/, tests/, vite.config.ts;
 * cập nhật đường dẫn trong index.html, package.json, docker/Dockerfile.
 * File đã track → `git mv` (giữ lịch sử). Sau khi chạy: tự kiểm tra mọi import đều resolve được.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const TESTS = path.join(ROOT, 'tests');
const ARGS = new Set(process.argv.slice(2));
const DRY = ARGS.has('--dry');
const FORCE = ARGS.has('--force');

const toPosix = (p) => p.split(path.sep).join('/');
const relRoot = (p) => toPosix(path.relative(ROOT, p));
const relSrc = (p) => toPosix(path.relative(SRC, p));
const isCode = (p) => /\.(tsx?|mts|cts)$/.test(p) && !p.endsWith('.d.ts');
const isTest = (p) => /\.test\.tsx?$/.test(p);

if (!fs.existsSync(SRC)) {
  console.error(`Không thấy src/ tại ${ROOT}. Chạy lệnh từ root project.`);
  process.exit(1);
}

// ───────────────────────── 0. Kiểm tra git ─────────────────────────
function git(args, opts = {}) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', ...opts });
}
let tracked = new Set();
try {
  tracked = new Set(
    git(['ls-files', '-z'])
      .split('\0')
      .filter(Boolean)
      .map((f) => path.join(ROOT, f)),
  );
  if (!DRY && !FORCE) {
    const dirty = git(['status', '--porcelain']).trim();
    if (dirty) {
      console.error(
        'Working tree đang có thay đổi chưa commit. Hãy commit (hoặc stash) trước để có thể rollback an toàn:\n' +
          '  git add -A && git commit -m "wip: trước khi tái cấu trúc"\n' +
          'Hoặc chạy với --force nếu chấp nhận rủi ro.',
      );
      process.exit(1);
    }
  }
} catch {
  console.warn('Không đọc được git — sẽ di chuyển file bằng rename thường.');
}

// ───────────────────────── 1. Thu thập file ─────────────────────────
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
const srcFiles = walk(SRC);
const testsFiles = walk(TESTS);
const VITE_CONFIG = path.join(ROOT, 'vite.config.ts');
const allFiles = new Set([...srcFiles, ...testsFiles, ...(fs.existsSync(VITE_CONFIG) ? [VITE_CONFIG] : [])]);

// ───────────────────────── 2. Phân tích import ─────────────────────────
const PATTERNS = [
  // import x from '…'; import type {…} from '…'; export * from '…'; export { a } from '…'
  { re: /\b(import|export)(\s+type)?\s+[^;'"`]*?\bfrom\s*(['"])([^'"\n]+)\3/g, specGroup: 4, typeGroup: 2 },
  // import '…';
  { re: /\bimport\s*(['"])([^'"\n]+)\1/g, specGroup: 2 },
  // import('…'), vi.mock('…'), vi.importActual<T>('…') …
  {
    re: /\b(?:import|vi\.(?:mock|doMock|unmock|doUnmock|importActual|importMock))\s*(?:<[^()]*?>)?\s*\(\s*(['"])([^'"\n]+)\1/g,
    specGroup: 2,
  },
];

/** Trả về danh sách {start, end, spec, typeOnly} — vị trí của chuỗi specifier trong nội dung. */
function findSpecifiers(content) {
  const found = new Map();
  for (const { re, specGroup, typeGroup } of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(content))) {
      const spec = m[specGroup];
      const quoteAt = m.index + m[0].lastIndexOf(spec) - 1;
      const start = quoteAt + 1;
      if (found.has(start)) continue;
      found.set(start, { start, end: start + spec.length, spec, typeOnly: Boolean(typeGroup && m[typeGroup]) });
    }
  }
  return [...found.values()].sort((a, b) => a.start - b.start);
}

/** Resolve specifier → { target, form } (form: cách viết đuôi để giữ nguyên style khi viết lại). */
function resolveSpec(spec, fromFile) {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('./') || spec.startsWith('../')) base = path.resolve(path.dirname(fromFile), spec);
  else return null; // package ngoài
  const cands = [
    [base, 'exact'],
    ...(base.endsWith('.js')
      ? [
          [base.slice(0, -3) + '.ts', 'js'],
          [base.slice(0, -3) + '.tsx', 'js'],
        ]
      : []),
    [base + '.ts', 'noext'],
    [base + '.tsx', 'noext'],
    [base + '.d.ts', 'noext'],
    [path.join(base, 'index.ts'), 'index'],
    [path.join(base, 'index.tsx'), 'index'],
  ];
  for (const [c, form] of cands) if (allFiles.has(c)) return { target: c, form };
  return { target: null, form: null };
}

const fileInfo = new Map(); // file → { content, specs: [{…, target, form}] }
for (const f of allFiles) {
  if (!isCode(f) && f !== VITE_CONFIG) continue;
  const content = fs.readFileSync(f, 'utf8');
  const specs = findSpecifiers(content).map((s) => {
    const r = resolveSpec(s.spec, f);
    return r === null ? { ...s, external: true, target: null, form: null } : { ...s, external: false, ...r };
  });
  fileInfo.set(f, { content, specs });
}

// ───────────────────────── 3. Phân loại ─────────────────────────
const FOLDER_RULES = [
  ['app/', 'client/app/'],
  ['pages/', 'client/pages/'],
  ['components/', 'client/components/'],
  ['hooks/', 'client/hooks/'],
  ['index.css', 'client/index.css'],
  ['vite-env.d.ts', 'client/vite-env.d.ts'],
  ['types/', 'shared/types/'],
  ['db/', 'server/db/'],
  ['haravan/', 'server/haravan/'],
  ['widget/', 'server/widget/'],
  ['api/', 'server/api/'],
  ['scripts/', 'server/scripts/'],
  ['server/', 'server/'],
  ['client/', 'client/'],
  ['shared/', 'shared/'],
  ['storefront/', 'storefront/'],
];
const STOREFRONT_NAME = /(storefront|snippet|widgetFrame)/i;

function folderRule(rel) {
  for (const [from, to] of FOLDER_RULES) {
    if (from.endsWith('/') ? rel.startsWith(from) : rel === from) return to + rel.slice(from.length);
  }
  return null;
}

const libFiles = srcFiles.filter((f) => relSrc(f).startsWith('lib/') && !isTest(f));
const isLib = (f) => libFiles.includes(f);
const sideOf = (f) => {
  const r = folderRule(relSrc(f));
  if (!r) return null;
  if (r.startsWith('client/')) return 'client';
  if (r.startsWith('server/')) return 'server';
  return null;
};

function reach(side, valueOnly) {
  const seeds = srcFiles.filter((f) => !isTest(f) && sideOf(f) === side);
  if (side === 'server' && fileInfo.has(VITE_CONFIG)) seeds.push(VITE_CONFIG);
  const seen = new Set();
  const queue = [...seeds];
  while (queue.length) {
    const f = queue.shift();
    for (const s of fileInfo.get(f)?.specs ?? []) {
      if (!s.target || (valueOnly && s.typeOnly)) continue;
      if (isLib(s.target) && !seen.has(s.target)) {
        seen.add(s.target);
        queue.push(s.target);
      }
    }
  }
  return seen;
}
const CV = reach('client', true);
const SV = reach('server', true);

const warnings = [];
const libClass = new Map();
// Bước 1: theo value import (bắc cầu) — đây là thứ thực sự vào bundle / runtime.
for (const f of libFiles) {
  if (CV.has(f) && SV.has(f)) libClass.set(f, 'shared');
  else if (CV.has(f)) libClass.set(f, 'client');
  else if (SV.has(f)) libClass.set(f, 'server');
}
// Phía của 1 file bất kỳ (folder hoặc lib đã phân loại).
const sideOfAny = (f) => {
  if (isLib(f)) {
    const c = libClass.get(f);
    return c === 'client' || c === 'server' ? c : c === 'shared' ? 'shared' : null;
  }
  return sideOf(f);
};
const nonTestSources = [...fileInfo.keys()].filter((f) => !isTest(f) && !f.startsWith(TESTS + path.sep));
// Bước 2: file chỉ được import TYPE → theo phía của file import TRỰC TIẾP (lặp tới khi ổn định).
for (let changed = true; changed; ) {
  changed = false;
  for (const f of libFiles) {
    if (libClass.has(f)) continue;
    const sides = new Set();
    for (const imp of nonTestSources) {
      if ((fileInfo.get(imp)?.specs ?? []).some((s) => s.target === f)) {
        const sd = sideOfAny(imp) ?? (imp === VITE_CONFIG ? 'server' : null);
        if (sd) sides.add(sd);
      }
    }
    if (sides.size === 0) continue;
    libClass.set(f, sides.has('shared') || sides.size > 1 ? 'shared' : [...sides][0]);
    changed = true;
  }
}
// Bước 3: file không ai import (chỉ test dùng / code chết) → theo chính các file nó import.
for (const f of libFiles) {
  if (libClass.has(f)) continue;
  const deps = new Set(
    (fileInfo.get(f)?.specs ?? []).filter((s) => s.target && !s.typeOnly).map((s) => sideOfAny(s.target)),
  );
  let cls;
  if (deps.has('server')) cls = 'server';
  else if (deps.has('client')) cls = 'client';
  else if (STOREFRONT_NAME.test(path.basename(f))) cls = 'storefront';
  else cls = 'shared';
  warnings.push(`Không module nào import ${relRoot(f)} (code chết hoặc chỉ test dùng?) → xếp ${cls}, nên xem lại.`);
  libClass.set(f, cls);
}
// Cảnh báo vượt ranh giới (chỉ cạnh TRỰC TIẾP).
for (const imp of nonTestSources) {
  const from = sideOfAny(imp);
  for (const s of fileInfo.get(imp)?.specs ?? []) {
    if (!s.target || !isLib(s.target)) continue;
    const to = sideOfAny(s.target);
    if ((from === 'client' && to === 'server') || (from === 'server' && to === 'client')) {
      warnings.push(
        `${relRoot(imp)} (${from}) import ${s.typeOnly ? 'TYPE ' : ''}từ ${relRoot(s.target)} (${to}) → nên tách sang shared.`,
      );
    }
  }
}

function newSrcRel(file) {
  const rel = relSrc(file);
  if (rel.startsWith('lib/')) {
    const sub = rel.slice('lib/'.length);
    let cls = libClass.get(file);
    if (!cls && isTest(file)) {
      const mod = file.replace(/\.test(\.tsx?)$/, '$1');
      cls = libClass.get(mod) ?? libClass.get(mod.replace(/\.ts$/, '.tsx')) ?? 'shared';
    }
    return cls === 'storefront' ? `storefront/${sub}` : `${cls}/lib/${sub}`;
  }
  const r = folderRule(rel);
  if (r) return r;
  warnings.push(`Không có quy tắc cho ${relRoot(file)} → giữ nguyên.`);
  return rel;
}

/** Đích mới của mọi file (src + tests). */
const destOf = new Map();
for (const f of srcFiles) {
  const nr = newSrcRel(f);
  destOf.set(f, isTest(f) ? path.join(TESTS, nr) : path.join(SRC, nr));
}
for (const f of testsFiles) {
  // tests/<rel cũ theo src> → tests/<rel mới>
  const rel = toPosix(path.relative(TESTS, f));
  const pseudo = path.join(SRC, rel);
  const mod = pseudo.replace(/\.test(\.tsx?)$/, '$1');
  let nr;
  if (rel.startsWith('lib/')) {
    const cls =
      libClass.get(mod) ?? libClass.get(mod.replace(/\.ts$/, '.tsx')) ?? (rel.startsWith('lib/http/') || rel.startsWith('lib/omni/') ? 'server' : 'shared');
    nr = cls === 'storefront' ? `storefront/${rel.slice(4)}` : `${cls}/lib/${rel.slice(4)}`;
  } else {
    nr = folderRule(rel) ?? rel;
  }
  destOf.set(f, path.join(TESTS, nr));
}
if (fileInfo.has(VITE_CONFIG)) destOf.set(VITE_CONFIG, VITE_CONFIG);

// ───────────────────────── 4. Viết lại import ─────────────────────────
function formatTarget(newTarget, form) {
  if (form === 'exact') return newTarget;
  if (form === 'js') return newTarget.replace(/\.tsx?$/, '.js');
  if (form === 'noext') return newTarget.replace(/(\.d)?\.tsx?$/, '');
  if (form === 'index') return path.dirname(newTarget);
  return newTarget;
}

const unresolved = [];
const newContent = new Map();
for (const [f, info] of fileInfo) {
  const newFile = destOf.get(f) ?? f;
  const toTests = newFile.startsWith(TESTS + path.sep);
  let out = '';
  let last = 0;
  for (const s of info.specs) {
    if (s.external) continue; // package ngoài
    if (!s.target) {
      unresolved.push(`${relRoot(f)}: '${s.spec}'`);
      continue;
    }
    const newTarget = destOf.get(s.target) ?? s.target;
    const formatted = formatTarget(newTarget, s.form);
    const insideSrc = !path.relative(SRC, formatted).startsWith('..');
    let next;
    if ((s.spec.startsWith('@/') || toTests) && insideSrc) {
      next = `@/${relSrc(formatted)}`;
    } else {
      next = toPosix(path.relative(path.dirname(newFile), formatted));
      if (!next.startsWith('.')) next = `./${next}`;
    }
    if (next !== s.spec) {
      out += info.content.slice(last, s.start) + next;
      last = s.end;
    }
  }
  out += info.content.slice(last);
  if (out !== info.content) newContent.set(f, out);
}

// Đường dẫn cứng trong file cấu hình / tài liệu ở root.
const TEXT_FILES = ['index.html', 'package.json', 'docker/Dockerfile', 'rule_config.md'].map((p) => path.join(ROOT, p));
const pathPairs = [];
for (const [from, to] of destOf) {
  if (from === to || !from.startsWith(SRC + path.sep)) continue;
  pathPairs.push([relRoot(from), relRoot(to)]);
}
const textUpdates = new Map();
for (const tf of TEXT_FILES) {
  if (!fs.existsSync(tf)) continue;
  let t = fs.readFileSync(tf, 'utf8');
  const orig = t;
  for (const [a, b] of pathPairs) {
    t = t.split(a).join(b);
    const esc = (s) => s.replace(/\//g, '\\/').replace(/\./g, '\\.');
    t = t.split(esc(a)).join(esc(b));
  }
  if (t !== orig) textUpdates.set(tf, t);
}
// Comment/usage trong chính file code có nhắc đường dẫn cũ (vd. "npx tsx src/scripts/…").
for (const [f, info] of fileInfo) {
  let t = newContent.get(f) ?? info.content;
  const orig = t;
  for (const [a, b] of pathPairs) if (a.startsWith('src/scripts/')) t = t.split(a).join(b);
  if (t !== orig) newContent.set(f, t);
}

// ───────────────────────── 5. Báo cáo ─────────────────────────
const moves = [...destOf].filter(([a, b]) => a !== b);
const group = {};
for (const [a, b] of moves) {
  const key = relRoot(b).split('/').slice(0, 3).join('/');
  (group[key] ??= []).push(`${relRoot(a)} → ${relRoot(b)}`);
}
console.log(`\n${DRY ? '[dry] ' : ''}Di chuyển ${moves.length} file, viết lại import ở ${newContent.size} file, cập nhật ${textUpdates.size} file cấu hình.\n`);
console.log('Phân loại lib/:');
for (const cls of ['client', 'server', 'shared', 'storefront']) {
  const list = libFiles.filter((f) => libClass.get(f) === cls).map((f) => relSrc(f).slice(4));
  console.log(`  ${cls.padEnd(10)} (${list.length}): ${list.join(', ')}`);
}
if (ARGS.has('--verbose')) {
  for (const k of Object.keys(group).sort()) {
    console.log(`\n${k}`);
    for (const l of group[k]) console.log(`  ${l}`);
  }
}
if (unresolved.length) {
  console.log(`\nImport KHÔNG resolve được trước khi chạy (giữ nguyên, cần xem tay):`);
  for (const u of unresolved) console.log(`  ${u}`);
}
if (warnings.length) {
  console.log('\nCảnh báo:');
  for (const w of [...new Set(warnings)]) console.log(`  - ${w}`);
}

if (DRY) {
  console.log('\n[dry] Không ghi gì. Thêm --verbose để xem từng file. Chạy lại không có --dry để thực hiện.');
  process.exit(0);
}

// ───────────────────────── 6. Thực hiện ─────────────────────────
for (const [from, to] of moves) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (tracked.has(from)) git(['mv', from, to], { stdio: 'inherit' });
  else fs.renameSync(from, to);
}
for (const [f, text] of newContent) fs.writeFileSync(destOf.get(f) ?? f, text);
for (const [f, text] of textUpdates) fs.writeFileSync(f, text);

function pruneEmpty(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) pruneEmpty(path.join(dir, e.name));
  }
  if (dir !== SRC && dir !== TESTS && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}
pruneEmpty(SRC);
pruneEmpty(TESTS);

// ───────────────────────── 7. Tự kiểm tra ─────────────────────────
const after = new Set([...walk(SRC), ...walk(TESTS), VITE_CONFIG].filter((f) => fs.existsSync(f)));
allFiles.clear();
for (const f of after) allFiles.add(f);
const broken = [];
const boundary = [];
for (const f of after) {
  if (!isCode(f) && f !== VITE_CONFIG) continue;
  const rel = relRoot(f);
  for (const s of findSpecifiers(fs.readFileSync(f, 'utf8'))) {
    const r = resolveSpec(s.spec, f);
    if (r === null) continue;
    if (!r.target) {
      broken.push(`${rel}: '${s.spec}'`);
      continue;
    }
    const tRel = relRoot(r.target);
    const crosses =
      (rel.startsWith('src/client/') && tRel.startsWith('src/server/')) ||
      (rel.startsWith('src/server/') && tRel.startsWith('src/client/')) ||
      (rel.startsWith('src/shared/') && /^src\/(client|server)\//.test(tRel));
    if (crosses) boundary.push(`${rel} → ${tRel}${s.typeOnly ? ' (type)' : ''}`);
  }
}
const leftoverTests = walk(SRC).filter(isTest);

console.log('\nKiểm tra sau khi chạy:');
console.log(`  Import hỏng: ${broken.length}`);
for (const b of broken) console.log(`    ${b}`);
console.log(`  Test còn trong src/: ${leftoverTests.length}`);
console.log(`  Import vượt ranh giới client/server/shared: ${boundary.length}`);
for (const b of boundary) console.log(`    ${b}`);
fs.writeFileSync(
  path.join(ROOT, 'scripts', 'restructure-report.json'),
  JSON.stringify({ moves: moves.map(([a, b]) => [relRoot(a), relRoot(b)]), warnings, broken, boundary }, null, 2),
);
console.log('\nĐã ghi chi tiết vào scripts/restructure-report.json. Tiếp theo: npm run build && npm test');
if (broken.length) process.exitCode = 1;
