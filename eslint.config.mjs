import js from '@eslint/js';

// Flat config for a plain-JS DSH plugin: source, build scripts and tests all run
// on Node >= 20, while lib/client.js is bundled for the browser. Generated
// artifacts (lib/, bdd/ mirrors are authored, dist/ packed output) and local
// scratch data are not linted.
const nodeGlobals = {
  process: 'readonly', console: 'readonly', Buffer: 'readonly', URL: 'readonly',
  URLSearchParams: 'readonly', TextEncoder: 'readonly', TextDecoder: 'readonly',
  setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly',
  clearInterval: 'readonly', setImmediate: 'readonly', queueMicrotask: 'readonly',
  structuredClone: 'readonly', global: 'readonly', globalThis: 'readonly',
  __dirname: 'readonly', __filename: 'readonly', require: 'readonly',
  module: 'readonly', exports: 'writable', AbortController: 'readonly',
  AbortSignal: 'readonly', performance: 'readonly', crypto: 'readonly',
};

const browserGlobals = {
  window: 'readonly', document: 'readonly', navigator: 'readonly',
  location: 'readonly', history: 'readonly', localStorage: 'readonly',
  sessionStorage: 'readonly', fetch: 'readonly', Response: 'readonly',
  Request: 'readonly', Headers: 'readonly', FormData: 'readonly', Blob: 'readonly',
  File: 'readonly', FileReader: 'readonly', Event: 'readonly',
  CustomEvent: 'readonly', HTMLElement: 'readonly', Node: 'readonly',
  MutationObserver: 'readonly', getComputedStyle: 'readonly', requestAnimationFrame: 'readonly',
  cancelAnimationFrame: 'readonly', ResizeObserver: 'readonly', IntersectionObserver: 'readonly',
};

export default [
  {
    ignores: ['node_modules/**', 'lib/**', 'dist/**', '.local/**', 'coverage/**', '.tempscript/**', '**/*.min.js'],
  },
  js.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...nodeGlobals, ...browserGlobals },
    },
    rules: {
      // The legacy tree carries ~30 unused imports/aliases that predate this gate;
      // they surface as warnings so the tree is not rewritten wholesale, while real
      // defects stay errors.
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-control-regex': 'off',
    },
  },
];
