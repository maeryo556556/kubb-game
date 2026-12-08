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
  {
    // Blender-made models (issue #197) are bundled assets too: metro.config.js adds glb to Expo's asset extensions.
    files: ['src/components/thrower/loadModels.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': ['warn', { allow: ['\\.glb$'] }],
    },
  },
]);
