// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'public/stockfish/*', 'supabase/functions/*'],
  },
  {
    // These three rules prepare code for the React Compiler, which this app
    // does not use. The board and the bot game deliberately keep the live
    // game in a ref and read it while rendering, so they are reported as
    // warnings rather than errors.
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]);
