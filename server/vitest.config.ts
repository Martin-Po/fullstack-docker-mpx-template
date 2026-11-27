import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    env: {
      // Con NODE_ENV=test la app usa la base <nombre>_test, nunca la de desarrollo
      NODE_ENV: 'test',
      // Un front de prueba chiquito, para no depender de que web/dist esté compilado
      WEB_DIST: fileURLToPath(new URL('./tests/fixtures/web', import.meta.url)),
    },
    // Antes de todos los tests: crea la base de prueba y la migra
    globalSetup: './tests/global-setup.ts',
    // Los tests comparten la base de prueba: de a un archivo por vez para que no se pisen
    // (como el --runInBand de Jest)
    fileParallelism: false,
  },
})
