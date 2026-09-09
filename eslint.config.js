import vueParser from 'vue-eslint-parser'
import pluginVue from 'eslint-plugin-vue'
import tsParser from '@typescript-eslint/parser'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import pluginPrettier from 'eslint-plugin-prettier'
import globals from 'globals'
import autoImport from 'unplugin-auto-import/eslint'

const disablePrettierConflicts = {
  'arrow-body-style': 'off',
  'prefer-arrow-callback': 'off',
  'no-tabs': 'off',
  indent: 'off',
  'max-len': 'off',
  'no-mixed-spaces-and-tabs': 'off',
  quotes: 'off',
  semi: 'off',
  'comma-dangle': 'off',
  'space-before-function-paren': 'off'
}

const baseRules = {
  ...disablePrettierConflicts,
  'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
  'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
  'no-unused-vars': 'warn',
  'no-undef': 'error',
  'no-empty': 'warn',
  'no-extra-semi': 'warn',
  eqeqeq: ['error', 'always'],
  curly: ['error', 'all'],
  'no-var': 'error'
}

const vueCoreRules = {
  'vue/no-dupe-keys': 'error',
  'vue/no-duplicate-attributes': 'error',
  'vue/no-unused-components': 'warn',
  'vue/no-unused-vars': 'error',
  'vue/require-v-for-key': 'error',
  'vue/valid-template-root': 'error',
  'vue/valid-v-for': 'error',
  'vue/valid-v-model': 'error',
  'vue/valid-v-bind': 'error',
  'vue/valid-v-on': 'error',
  'vue/multi-word-component-names': ['error', { ignores: ['index'] }],
  'vue/no-setup-props-destructure': 'off',
  'vue/script-setup-uses-vars': 'off'
}

const tsCoreRules = {
  '@typescript-eslint/no-explicit-any': 'warn',
  '@typescript-eslint/explicit-module-boundary-types': 'off',
  '@typescript-eslint/no-unused-vars': 'warn'
}

const prettierDefaultRules = {
  'prettier/prettier': [
    'warn',
    {
      singleQuote: true,
      semi: false,
      tabWidth: 2,
      trailingComma: 'none',
      printWidth: 80,
      endOfLine: 'auto',
      vueIndentScriptAndStyle: false,
      bracketSameLine: false,
      htmlAttributeWrap: 'force',
      htmlWhitespaceSensitivity: 'ignore',
      attributeGroups: ['*']
    }
  ]
}

export default [
  autoImport({
    imports: ['vue', 'vue-router', 'pinia']
  }),
  {
    ignores: [
      'node_modules/',
      'dist/',
      'build/',
      'coverage/',
      'public/',
      '*.config.js',
      '*.config.ts',
      'src/types/'
    ]
  },
  {
    files: ['**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.vue'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2025,
        defineProps: 'readonly',
        defineEmits: 'readonly',
        defineExpose: 'readonly',
        withDefaults: 'readonly'
      },
      ecmaVersion: 'latest',
      sourceType: 'module'
    },
    rules: { ...baseRules }
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tsParser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        extraFileExtensions: ['.vue'],
        vueFeatures: {
          setupScript: true,
          propsDestructure: true
        }
      }
    },
    plugins: {
      vue: pluginVue,
      prettier: pluginPrettier
    },
    rules: { ...vueCoreRules, ...prettierDefaultRules },
    settings: {
      vue: {
        version: '3.4'
      }
    }
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      prettier: pluginPrettier
    },
    rules: { ...tsCoreRules, ...prettierDefaultRules }
  },
  {
    files: ['**/*.js', '**/*.jsx'],
    plugins: {
      prettier: pluginPrettier
    },
    rules: { ...prettierDefaultRules }
  }
]
