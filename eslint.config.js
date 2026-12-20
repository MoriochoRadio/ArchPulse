import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // NFR-004: Enforce Pure Domain Core isolation (zero React/DOM/browser dependencies)
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-dom', 'zustand', 'lucide-react'],
              message: 'src/core must remain pure TypeScript with zero UI/framework dependencies (NFR-004).',
            },
            {
              group: ['**/canvas/*', '**/store/*', '**/features/*', '**/components/*'],
              message: 'src/core cannot depend on outer presentation/application layers (NFR-004).',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/core cannot access window (NFR-004).' },
        { name: 'document', message: 'src/core cannot access document (NFR-004).' },
        { name: 'localStorage', message: 'src/core cannot access localStorage (NFR-004).' },
        { name: 'requestAnimationFrame', message: 'src/core cannot access requestAnimationFrame (NFR-004).' },
      ],
    },
  },
);
