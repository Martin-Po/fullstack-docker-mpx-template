import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import config from '../utils/config.ts'

// Sirve el front compilado (web/dist) bajo /<APP_NAME>/. Se usa en producción:
// en desarrollo lo sirve Vite, con recarga en caliente.
const frontRouter = express.Router()

// Los archivos de assets/ llevan un hash en el nombre que cambia con cada build,
// así que el navegador puede guardarlos un año sin volver a pedirlos.
// Si se pide uno que no existe, 404: nunca la página, que el navegador tomaría por JavaScript.
frontRouter.use(
  '/assets',
  express.static(path.join(config.WEB_DIST, 'assets'), {
    maxAge: '1y',
    immutable: true,
    index: false,
    fallthrough: false,
  }),
)

// El resto de lo que está en web/dist, como el favicon.
// Pedir /demo sin la barra final redirige a /demo/.
frontRouter.use(express.static(config.WEB_DIST, { index: false }))

// Cualquier otra ruta es una página del front: siempre se devuelve index.html y
// React Router decide qué mostrar. Así funciona recargar el navegador en cualquier página.
// El navegador lo vuelve a consultar en cada visita: después de un deploy se ve la versión nueva.
frontRouter.get('/{*splat}', (_request, response) => {
  response.set('Cache-Control', 'no-cache')
  response.sendFile(path.join(config.WEB_DIST, 'index.html'))
})

// La versión del front compilado: el comienzo del hash de su index.html. Cambia con cada
// build, porque Vite pone ahí los nombres de los assets, que llevan su propio hash.
// Devuelve undefined si no hay front compilado.
export const versionDelFront = (carpeta = config.WEB_DIST): string | undefined => {
  try {
    const html = fs.readFileSync(path.join(carpeta, 'index.html'))
    return crypto.createHash('sha256').update(html).digest('hex').slice(0, 12)
  } catch {
    return undefined
  }
}

export default frontRouter
