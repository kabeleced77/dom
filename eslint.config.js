const js = require('@eslint/js')
const tseslint = require('typescript-eslint')
const prettier = require('eslint-plugin-prettier/recommended')
const globals = require('globals')
const { defineConfig } = require('eslint/config')

module.exports = defineConfig(
  // never lint installed packages or build output
  { ignores: ['node_modules/', 'dist/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.mocha },
    },
  },
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      // interface names start with "I"
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'interface', format: ['PascalCase'], prefix: ['I'] },
      ],
    },
  },
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  // keep last: disables rules conflicting with Prettier
  prettier,
)
