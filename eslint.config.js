// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // react-three-fiber JSX takes three.js props (args, position-y, metalness, ...) that the DOM rule does not know.
    files: ['src/components/**/*.tsx'],
    rules: {
      'react/no-unknown-property': 'off',
    },
  },
]);
