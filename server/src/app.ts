import express from 'express'
import config from './utils/config.ts'
import middleware from './utils/middleware.ts'
import healthRouter from './controllers/health.ts'
import notasRouter from './controllers/notas.ts'
import frontRouter from './controllers/front.ts'

const app = express()

// No anunciar que es Express en cada respuesta
app.disable('x-powered-by')

app.use(express.json())
app.use(middleware.requestLogger)

// Las rutas viven bajo /<APP_NAME>/api, por ejemplo /demo/api/health
app.use(`${config.BASE_PATH}/api/health`, healthRouter)
app.use(`${config.BASE_PATH}/api/notas`, notasRouter)
// Cualquier otra ruta de la API no existe: 404 en JSON, nunca la página del front
app.use(`${config.BASE_PATH}/api`, middleware.unknownEndpoint)

// En producción (y en los tests) el server también sirve el front: todo va en un solo contenedor.
// En desarrollo el front lo sirve Vite.
if (config.NODE_ENV !== 'development') {
  app.use(config.BASE_PATH, frontRouter)
}

app.use(middleware.unknownEndpoint)
app.use(middleware.errorHandler)

export default app
