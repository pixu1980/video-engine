/**
 * ESLint configuration (plan step WS8-T5, finding F11).
 *
 * The rule set is deliberately narrow. This repository has its own style guardrails (`rule-styleguide-*`)
 * and a formatter contract in AGENTS.md; ESLint's job here is the class of defect those do not catch:
 * a name that does not exist, a variable nobody reads, a block that cannot be reached.
 *
 * Flat config, ESM, no plugins: `pnpm lint` must run on a fresh clone with one install.
 */

/* ─────────── Scope: the files that run ─────────── */

/** Files linted: the code that runs. Markdown and JSON are covered by their own guardrails. */
const CODE = ['app/**/*.mjs', 'app/**/*.cjs', 'app/**/*.js', 'engine/**/*.js', 'engine/**/*.mjs', 'scripts/**/*.mjs', 'schemas/**/*.mjs', 'tools/**/*.mjs', 'tests/**/*.mjs', 'dashboard/**/*.mjs'];

/* ─────────── Config ─────────── */

export default [
  {
    ignores: [
      'node_modules/**',
      'videos/**',
      'docs/**',
      'examples/**',
      'engine/examples/**',
      '.venv/**',
      'out/**',
      '**/*.min.js',
      // Import attributes are not readable by the installed parser (see the note below).
      'engine/themes/index.js',
      'engine/index.js',
    ],
  },
  {
    files: CODE,
    // Environment globals: declared, so `no-undef` means something.
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: {
        // Browser and Node globals a plain script may use. Declared, not guessed: `no-undef` is the
        // rule that has to stay honest for this list to mean anything.
        window: 'readonly',
        document: 'readonly',
        location: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
        Audio: 'readonly',
        Image: 'readonly',
        FontFace: 'readonly',
        CSSStyleSheet: 'readonly',
        HTMLElement: 'readonly',
        performance: 'readonly',
        requestAnimationFrame: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        addEventListener: 'readonly',
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        __dirname: 'readonly',
        globalThis: 'readonly',
        AbortSignal: 'readonly',
        structuredClone: 'readonly',
        module: 'writable',
        require: 'readonly',
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
    // Rules: the defect class the style guardrails do not cover.
    rules: {
      'no-undef': 'error',
      // A catch binding is documentation: naming the error says what failed even when the body does
      // not read it. Unused arguments and variables still fail.
      'no-unused-vars': [
        'error',
        {
          args: 'after-used',
          ignoreRestSiblings: true,
          caughtErrors: 'none',
        },
      ],
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-fallthrough': 'error',
      'no-const-assign': 'error',
      'no-self-assign': 'error',
      'no-unsafe-negation': 'error',
      'valid-typeof': 'error',
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  // `engine/themes/index.js` and `engine/index.js` use import attributes (`with { type: 'json' }`),
  // which the installed parser does not read yet. They are ignored above, by name, and `node --check`
  // in the suite parses them instead: a skip with a reason, not a silent one.
  {
    // A test may leave a variable for clarity, and a catch may swallow an error on purpose.
    files: ['tests/**/*.mjs', '**/*.test.mjs'],
    rules: {
      'no-unused-vars': [
        'error',
        {
          args: 'none',
          caughtErrors: 'none',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },
];
