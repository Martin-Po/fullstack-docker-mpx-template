import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Con NODE_ENV=test la app usa la base <nombre>_test, nunca la de desarrollo
    env: { NODE_ENV: 'test' },
    // Antes de todos los tests: crea la base de prueba y la migra
    globalSetup: './tests/global-setup.ts',
    // Los tests comparten la base de prueba: de a un archivo por vez para que no se pisen
    // (como el --runInBand de Jest)
    fileParallelism: false,
  },
})
