import express from 'express'
import config from './utils/config.ts'
import middleware from './utils/middleware.ts'
import healthRouter from './controllers/health.ts'
import notasRouter from './controllers/notas.ts'

const app = express()

// No anunciar que es Express en cada respuesta
app.disable('x-powered-by')

app.use(express.json())
app.use(middleware.requestLogger)

// Las rutas viven bajo /<APP_NAME>/api, por ejemplo /demo/api/health
app.use(`${config.BASE_PATH}/api/health`, healthRouter)
app.use(`${config.BASE_PATH}/api/notas`, notasRouter)

app.use(middleware.unknownEndpoint)
app.use(middleware.errorHandler)

export default app
