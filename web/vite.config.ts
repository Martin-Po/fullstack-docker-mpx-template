import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// El nombre de la app sale de app.env, igual que en el server.
// Define la ruta donde vive todo: /demo/ para el front y /demo/api para la API.
process.loadEnvFile(fileURLToPath(new URL('../app.env', import.meta.url)))
const APP_NAME = process.env.APP_NAME
if (!APP_NAME || !/^[a-z0-9-]+$/.test(APP_NAME)) {
  throw new Error('APP_NAME inválido en app.env: solo minúsculas, números y guiones')
}
const base = `/${APP_NAME}/`

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    host: true, // Para poder entrar desde fuera del contenedor
    port: 5173,
    strictPort: true,
    // En Windows, Docker no avisa de los cambios en los archivos: hay que revisarlos
    watch: { usePolling: true },
    // En desarrollo, las llamadas a la API van al server, que corre en el mismo contenedor
    proxy: {
      [`${base}api`]: 'http://localhost:3000',
    },
  },
  build: {
    // React y MUI ya pesan unos 600 kB (200 kB comprimido) y Vite avisa desde 500 kB.
    // Con este límite, el aviso salta solo si la app crece de más.
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    // Una prueba que llena un formulario entero tarda hasta 4 s; con la máquina cargada, más de 5
    // (el límite de Vitest) y falla sin estar mal. 15 s deja margen y frena una que se cuelga.
    testTimeout: 15000,
  },
})
