import express from 'express'
import config from './utils/config.ts'
import middleware from './utils/middleware.ts'
import healthRouter from './controllers/health.ts'
import internoRouter from './controllers/interno.ts'
import loginRouter from './controllers/login.ts'
import notasRouter from './controllers/notas.ts'
import usuariosRouter from './controllers/usuarios.ts'
import frontRouter, { versionDelFront } from './controllers/front.ts'

// Arma la app. login dice si usa el login propio: por defecto, lo que diga LOGIN en
// app.env. claveInterna abre la entrada para otro programa (ver más abajo): por defecto, el
// secreto, si está. Los tests eligen una cosa u otra.
export const crearApp = ({ login = config.LOGIN, claveInterna = config.CLAVE_INTERNA } = {}) => {
  const app = express()

  // No anunciar que es Express en cada respuesta
  app.disable('x-powered-by')

  // Cada respuesta de la API lleva la versión del front que sirve este server. Después de
  // un deploy cambia, y el front que quedó abierto avisa que hay una nueva (ver
  // web/src/components/NuevaVersion.tsx). Se calcula una vez, al arrancar. En desarrollo
  // el front lo sirve Vite y no hay versión. El front está en el mismo origen, así que
  // puede leer el header sin configurar nada más.
  const version = config.NODE_ENV !== 'development' ? versionDelFront() : undefined
  if (version) {
    app.use(`${config.BASE_PATH}/api`, (_request, response, next) => {
      response.set('X-Version', version)
      next()
    })
  }

  app.use(express.json())
  app.use(middleware.requestLogger)

  // Las rutas viven bajo /<APP_NAME>/api, por ejemplo /demo/api/health.
  // El health queda siempre libre: lo consulta Docker.
  app.use(`${config.BASE_PATH}/api/health`, healthRouter)

  // La entrada para otro programa de confianza de la misma red, por ejemplo un panel que
  // maneja los usuarios de varias apps: las mismas rutas que usa el admin, con una clave en
  // vez de una sesión, y además un pase para entrar (ver controllers/interno.ts). Sin la clave,
  // o sin login, no se monta.
  if (login && claveInterna) {
    app.use(
      `${config.BASE_PATH}/api/interno/usuarios`,
      middleware.requerirClaveInterna(claveInterna),
      internoRouter,
      usuariosRouter,
    )
  }

  if (login) {
    // Se lee la sesión y se atienden login, entrar, logout y sesion
    app.use(`${config.BASE_PATH}/api`, middleware.sesionExtractor)
    app.use(`${config.BASE_PATH}/api`, loginRouter)
  } else {
    // Sin login la app anda abierta. El front pregunta igual, para saber que no tiene que pedir usuario.
    app.get(`${config.BASE_PATH}/api/sesion`, (_request, response) => {
      response.json({ login: false, usuario: null })
    })
  }

  // Las rutas públicas van acá: se usan sin sesión aunque haya login, y si alguien entró,
  // tienen igual su usuario en request.usuario. Por ejemplo, la API de una página pública
  // de resultados:
  //   app.use(`${config.BASE_PATH}/api/resultados`, resultadosRouter)

  if (login) {
    // Desde acá, toda la API pide sesión: una ruta nueva nace protegida
    app.use(`${config.BASE_PATH}/api`, middleware.requerirSesion)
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
