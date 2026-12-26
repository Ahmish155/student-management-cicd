const js = require('@eslint/js');
const globals = require('globals');

const rules = {
  eqeqeq: 'error',
  'no-var': 'error',
  'prefer-const': 'error',
  semi: ['error', 'always'],
  quotes: ['error', 'single', { avoidEscape: true, allowTemplateLiterals: true }],
  'no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
};

module.exports = [
  { ignores: ['node_modules/', 'dist/', 'reports/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    ignores: ['public/**'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules
  },
  {
    files: ['public/**/*.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
    rules
  }
];
