import express from 'express'
import config from './utils/config.ts'
import middleware from './utils/middleware.ts'
import healthRouter from './controllers/health.ts'
import loginRouter from './controllers/login.ts'
import notasRouter from './controllers/notas.ts'
import usuariosRouter from './controllers/usuarios.ts'
import frontRouter from './controllers/front.ts'

// Arma la app. login dice si usa el login propio: por defecto, lo que diga LOGIN en
// app.env. Los tests eligen uno u otro.
export const crearApp = ({ login = config.LOGIN } = {}) => {
  const app = express()

  // No anunciar que es Express en cada respuesta
  app.disable('x-powered-by')

  app.use(express.json())
  app.use(middleware.requestLogger)

  // Las rutas viven bajo /<APP_NAME>/api, por ejemplo /demo/api/health.
  // El health queda siempre libre: lo consulta Docker.
  app.use(`${config.BASE_PATH}/api/health`, healthRouter)

  if (login) {
    // Se lee la sesión, se atienden login, logout y sesion, y desde ahí toda la API
    // pide sesión: una ruta nueva nace protegida.
    app.use(`${config.BASE_PATH}/api`, middleware.sesionExtractor)
    app.use(`${config.BASE_PATH}/api`, loginRouter)
    app.use(`${config.BASE_PATH}/api`, middleware.requerirSesion)
  } else {
    // Sin login la app anda abierta. El front pregunta igual, para saber que no tiene que pedir usuario.
    app.get(`${config.BASE_PATH}/api/sesion`, (_request, response) => {
      response.json({ login: false, usuario: null })
    })
  }

  app.use(`${config.BASE_PATH}/api/notas`, notasRouter)
  // Los usuarios de la app: solo el admin. Sin login no hay admin, así que nadie entra.
  app.use(`${config.BASE_PATH}/api/usuarios`, middleware.soloAdmin, usuariosRouter)
  // Cualquier otra ruta de la API no existe: 404 en JSON, nunca la página del front
  app.use(`${config.BASE_PATH}/api`, middleware.unknownEndpoint)

  // En producción (y en los tests) el server también sirve el front: todo va en un solo contenedor.
  // En desarrollo el front lo sirve Vite.
  if (config.NODE_ENV !== 'development') {
    app.use(config.BASE_PATH, frontRouter)
  }

  app.use(middleware.unknownEndpoint)
  app.use(middleware.errorHandler)

  return app
}

export default crearApp()
