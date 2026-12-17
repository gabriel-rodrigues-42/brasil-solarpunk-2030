// @ts-check
import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    // desktop/ is the Electron wrapper with its own package.json; it is linted separately (for now: not at all).
    ignores: ['dist/', 'coverage/', 'playtest-out/', 'node_modules/', '.wrangler/', 'desktop/', 'docs/', 'public/'],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          // `const { omitted, ...rest } = obj` is the idiomatic way to drop keys.
          ignoreRestSiblings: true,
        },
      ],
    },
  },

  // Type-aware promise rules for all TypeScript sources (uses the nearest tsconfig via the project service).
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: {
      parserOptions: {
        // Each folder's nearest tsconfig.json is used (src → ./tsconfig.json, worker/, tests/);
        // root tool configs aren't in a directory project, so they fall back to tsconfig.node.json.
        projectService: {
          allowDefaultProject: ['*.config.ts'],
          defaultProject: 'tsconfig.node.json',
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
    },
  },

  // Browser game (React + Phaser).
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-refresh': reactRefresh },
    rules: {
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat.recommended,
  },

  // Cloudflare Worker.
  {
    files: ['worker/**/*.ts'],
    languageOptions: { globals: { ...globals.worker, ...globals.serviceworker } },
  },

  // Node: playtest scripts, tests and tool configs.
  {
    files: ['scripts/**/*.{js,mjs,cjs}', 'tests/**/*.ts', '*.config.{js,ts,mjs}'],
    languageOptions: { globals: { ...globals.node } },
  },

  // Must stay last: turns off stylistic rules that conflict with Prettier.
  eslintConfigPrettier,
);
