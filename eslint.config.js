import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const TAILWIND_PALETTE_CLASS =
  '\\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|outline|accent|caret|decoration|placeholder|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d{2,3}\\b';
const TAILWIND_WHITE_BLACK_CLASS = '\\b(?:bg|text|border|ring|from|to|via|divide|accent)-(?:white|black)\\b';
const HEX_COLOR = '#[0-9a-fA-F]{3,8}\\b';
const PALETTE_MESSAGE = 'Không dùng class màu mặc định của Tailwind — dùng token (bg-surface, text-on-surface, bg-tone-*…).';
const HEX_MESSAGE = 'Không viết mã màu hex — dùng token màu trong tailwind.config.js / index.css.';

const colorSelectors = (patterns) =>
  patterns.flatMap(({ regex, message }) => [
    { selector: `Literal[value=/${regex}/]`, message },
    { selector: `TemplateElement[value.raw=/${regex}/]`, message },
  ]);

const PALETTE_SELECTORS = colorSelectors([
  { regex: TAILWIND_PALETTE_CLASS, message: PALETTE_MESSAGE },
  { regex: TAILWIND_WHITE_BLACK_CLASS, message: PALETTE_MESSAGE },
]);
const HEX_SELECTORS = colorSelectors([{ regex: HEX_COLOR, message: HEX_MESSAGE }]);
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'public/widget-snippet.js', 'playwright-report', 'test-results', 'blob-report'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  // ── Ranh giới client / server / shared / storefront ──────────────────────
  {
    files: ['src/client/**/*.{ts,tsx}', 'src/storefront/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/server/*', '**/server/**'],
              message: 'Code chạy trên trình duyệt không được import từ src/server — đưa phần dùng chung sang src/shared.',
            },
            { group: ['node:*'], message: 'Không dùng module Node trong code trình duyệt.' },
            {
              group: ['zod', 'zod/*', '@/shared/schemas/*', '**/shared/schemas/**'],
              allowTypeImports: true,
              message: 'Client không chạy zod (+~90KB bundle) — chỉ `import type` từ shared/schemas; kiểm tra dữ liệu ở server.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/client/components/**/*.{ts,tsx}', 'src/client/pages/**/*.{ts,tsx}', 'src/client/lib/previewContentHtml.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...PALETTE_SELECTORS, ...HEX_SELECTORS],
    },
  },
  {
    files: ['src/client/components/editor/ContentPreview.tsx', 'src/client/components/settings/ThemeColorStudio.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...PALETTE_SELECTORS],
    },
  },
  {
    files: ['src/server/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/client/*', '**/client/**', '@/storefront/*', '**/storefront/**'],
              message: 'Server không được import code giao diện — đưa phần dùng chung sang src/shared.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/client/*', '@/server/*', '@/storefront/*', '**/client/**', '**/server/**', '**/storefront/**'],
              message: 'src/shared chỉ được import từ src/shared.',
            },
            { group: ['node:*'], message: 'src/shared phải chạy được cả trên trình duyệt — không dùng module Node.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/constants/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/client/*', '@/server/*', '@/storefront/*', '**/client/**', '**/server/**', '**/storefront/**'],
              message: 'src/shared chỉ được import từ src/shared.',
            },
            { group: ['node:*'], message: 'src/shared phải chạy được cả trên trình duyệt — không dùng module Node.' },
            {
              group: ['zod', 'zod/*', '../schemas/*', '@/shared/schemas/*'],
              allowTypeImports: true,
              message: 'Hằng số được client import — không kéo zod vào; schema import hằng số, không ngược lại.',
            },
          ],
        },
      ],
    },
  },
);
