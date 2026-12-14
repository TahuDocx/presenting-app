import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importX from 'eslint-plugin-import-x';

export default tseslint.config(
  {
    ignores: [
      'out/**',
      'dist/**',
      'release/**',
      'node_modules/**',
      'test-results/**',
      'playwright-report/**',
      'coverage/**',
      '.tools/**',
      'design/**'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    plugins: {
      'import-x': importX
    },
    settings: {
      'import-x/resolver': {
        typescript: {
          project: ['./tsconfig.node.json', './tsconfig.web.json']
        }
      }
    },
    rules: {
      'import-x/no-cycle': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' }
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'variable',
          format: ['snake_case', 'UPPER_CASE'],
          leadingUnderscore: 'allow'
        },
        {
          selector: 'variable',
          types: ['function'],
          format: ['camelCase', 'PascalCase'],
          leadingUnderscore: 'allow'
        },
        {
          selector: 'variable',
          modifiers: ['destructured'],
          format: null
        },
        {
          selector: 'parameter',
          format: ['snake_case'],
          leadingUnderscore: 'allow'
        },
        {
          selector: 'parameter',
          modifiers: ['destructured'],
          format: null
        },
        {
          selector: 'function',
          format: ['camelCase', 'PascalCase']
        },
        {
          selector: 'typeLike',
          format: ['PascalCase']
        }
      ]
    }
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['electron', 'node:*', 'fs', 'path', 'better-sqlite3', '../main/*', '../preload/*', '../renderer/*', '../remote/*']
        }
      ]
    }
  },
  {
    files: ['src/main/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['../renderer/*', '../../renderer/*', '../remote/*', '../../remote/*', 'react', 'react-dom', 'zustand']
        }
      ]
    }
  },
  {
    files: ['src/main/services/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['electron', '../infra/state*', '../ipc/*', '../renderer/*', '../remote/*']
        }
      ]
    }
  },
  {
    files: ['src/preload/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['fs', 'path', 'better-sqlite3', '../main/*', '../renderer/*', '../remote/*']
        }
      ]
    }
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['electron', 'fs', 'node:*', 'better-sqlite3', '../main/*', '../../main/*', '../../../main/*']
        }
      ]
    }
  },
  {
    files: ['src/renderer/views/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['../../model/*', '@/model/*', 'electron', 'fs', 'node:*']
        }
      ]
    }
  },
  {
    files: ['src/renderer/render/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['../model/stores/*', '../../model/stores/*', '@/model/stores/*']
        }
      ]
    }
  },
  {
    files: ['src/renderer/model/data/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['../stores/*', '@/model/stores/*']
        }
      ]
    }
  },
  {
    files: ['src/remote/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'electron',
            'fs',
            'path',
            'node:*',
            'better-sqlite3',
            '../main/*',
            '../../main/*',
            '../preload/*',
            '../../preload/*',
            '../renderer/model/*',
            '../renderer/views/*',
            '../renderer/render/*',
            '../renderer/lib/*',
            '@/*'
          ]
        }
      ]
    }
  }
);
