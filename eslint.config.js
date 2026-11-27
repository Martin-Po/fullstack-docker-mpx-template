import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

// Una sola configuración para el server y el front. Se corre con `npm run lint`.
//
// typescript-eslint todavía no funciona con TypeScript 7 (se espera para la 7.1).
// Por eso en la raíz, `typescript` es TypeScript 6, como recomienda el equipo de
// TypeScript, y lo usa solo ESLint. El server y el front compilan con TypeScript 7.

export default defineConfig([
  globalIgnores(['**/dist', 'backend', 'frontend', 'server/tests/fixtures']),

  // Todo el TypeScript, con las reglas que usan los tipos: por ejemplo, avisa si
  // una promesa queda sin await ni catch, y su error se pierde.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Un parámetro que empieza con _ se deja sin usar a propósito, como el
      // next del manejador de errores de Express, que necesita los cuatro
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // En React, un onClick o un onSubmit async es normal: cada uno atrapa sus
      // errores y muestra el aviso. Fuera del JSX la regla sigue igual.
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
    },
  },

  // El server, los scripts sueltos y las configuraciones corren en Node
  {
    files: ['server/**/*.ts', 'scripts/**/*.mjs', '*.js', 'web/vite.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
  },

  // El front corre en el navegador. Las reglas de hooks avisan, por ejemplo,
  // si un useEffect usa algo que falta en su lista de dependencias.
  {
    files: ['web/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },

  // En los tests, las respuestas de supertest y las filas de pg no tienen tipo (any):
  // sin esto, cada línea que lee una respuesta daría error. Y expect(mock.metodo)
  // pasa un método suelto a propósito.
  {
    files: ['**/tests/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },
])
