import crypto from 'node:crypto'
import { Router, type Response } from 'express'
import { z } from 'zod'
import usuarios from '../models/usuarios.ts'
import type { Usuario } from '../models/usuarios.ts'
import sesiones, { seRecuerda } from '../models/sesiones.ts'
import cookie from '../utils/cookie.ts'
import config from '../utils/config.ts'
import intentos from '../utils/intentos.ts'
import logger from '../utils/logger.ts'
import pases from '../utils/pases.ts'
import { hashPassword, passwordSchema, verifyPassword } from '../utils/password.ts'

// Entrar, salir y preguntar quién soy. Se monta en /<APP_NAME>/api solo si LOGIN=si.
const loginRouter = Router()

// Al entrar no se aplican las reglas de una contraseña nueva: si cambian, las viejas siguen sirviendo
const loginSchema = z.object({
  username: z.string().trim().toLowerCase().max(50),
  password: z.string().max(200),
})

// Lo que el front necesita saber del usuario
const datosPublicos = (usuario: Usuario) => ({
  username: usuario.username,
  nombre: usuario.nombre,
  apellido: usuario.apellido,
  rol: usuario.rol,
})

// Si el usuario no existe, la contraseña se verifica igual contra este hash de mentira:
// así la respuesta tarda lo mismo y no se puede averiguar qué usuarios existen midiendo el tiempo
const hashFalso = hashPassword(crypto.randomUUID())

// Si el usuario está bloqueado por demasiados intentos fallidos, responde 429 y devuelve true.
// Lo usan el login y el cambio de contraseña, que comparten la misma cuenta de intentos.
const bloqueado = (username: string, response: Response, mensajeLog: string) => {
  const espera = intentos.espera(username)
  if (espera === 0) {
    return false
  }
  const segundos = Math.ceil(espera / 1000)
  logger.warn(mensajeLog, { username })
  response.set('Retry-After', String(segundos))
  response.status(429).json({ error: 'too many attempts', retryAfter: segundos })
  return true
}

loginRouter.post('/login', async (request, response) => {
  const { username, password } = loginSchema.parse(request.body)

  // Bloqueado por demasiados intentos fallidos: ni se mira la contraseña
  if (bloqueado(username, response, 'Login bloqueado por intentos fallidos')) {
    return
  }

  const usuario = await usuarios.getForLogin(username)
  const passwordOk = await verifyPassword(password, usuario?.password_hash ?? (await hashFalso))

  // El mismo mensaje para todo: no dice si el usuario existe
  if (!usuario || usuario.fecha_baja || !passwordOk) {
    intentos.fallo(username)
    logger.warn('Login fallido', { username })
    response.status(401).json({ error: 'invalid username or password' })
    return
  }

  intentos.exito(username)
  await sesiones.limpiarVencidas()
  const token = await sesiones.crear(usuario.id)
  cookie.poner(request, response, token)
  cookie.avisar(request, response, token, usuario.username)
  logger.info('Login', { username: usuario.username })
  response.json(datosPublicos(usuario))
})

// Entrar con un pase, sin escribir la contraseña: acá manda al navegador otro programa de
// confianza, que lo pidió por la entrada interna (ver controllers/interno.ts). Termina siempre en
// el inicio de la app: si el pase no sirve, ahí está el login.
const entrarSchema = z.object({ pase: z.string().max(100) })

loginRouter.get('/entrar', async (request, response) => {
  const { data } = entrarSchema.safeParse(request.query)
  const pase = data && pases.gastar(data.pase)
  const usuario = pase && (await usuarios.getByUsername(pase.username))
  if (usuario && !usuario.fecha_baja) {
    let token = request.sesionToken
    // Si ya había entrado, sigue con la misma sesión. Si era otro usuario, o esa sesión se iba a
    // borrar al cerrar el navegador y ahora no, se cambia.
    if (!token || request.usuario?.id !== usuario.id || (pase.recordar && !seRecuerda(token))) {
      if (token) {
        await sesiones.borrar(token)
      }
      await sesiones.limpiarVencidas()
      token = await sesiones.crear(usuario.id, pase.recordar)
    }
    cookie.poner(request, response, token)
    cookie.avisar(request, response, token, usuario.username)
    logger.info('Login con un pase', { username: usuario.username })
  }
  response.set('Cache-Control', 'no-store')
  response.redirect(`${config.BASE_PATH}/`)
})

// Cierra la sesión de este dispositivo. Responde 204 aunque no hubiera sesión.
loginRouter.post('/logout', async (request, response) => {
  if (request.sesionToken) {
    await sesiones.borrar(request.sesionToken)
  }
  cookie.borrar(request, response)
  cookie.borrarAviso(request, response)
  response.status(204).end()
})

// Cambiar la propia contraseña, con la sesión iniciada. Pide la actual.
// Cierra las sesiones de los otros dispositivos y deja abierta la de este.
// Si la actual no coincide responde 400, no 401: un 401 haría que el front vuelva al login.
// Los errores con la actual cuentan para el mismo límite que el login: si no, quien use
// una sesión que quedó abierta podría probar contraseñas sin freno.
const cambiarClaveSchema = z.object({
  actual: z.string().max(200),
  nueva: passwordSchema,
})

loginRouter.post('/clave', async (request, response) => {
  if (!request.usuario) {
    response.status(401).json({ error: 'login required' })
    return
  }
  const { actual, nueva } = cambiarClaveSchema.parse(request.body)
  const { username } = request.usuario

  if (bloqueado(username, response, 'Cambio de contraseña bloqueado por intentos fallidos')) {
    return
  }

  const usuario = await usuarios.getForLogin(username)
  if (!usuario || !(await verifyPassword(actual, usuario.password_hash))) {
    intentos.fallo(username)
    logger.warn('Cambio de contraseña con la actual equivocada', { username })
    response.status(400).json({ error: 'la contraseña actual no es correcta' })
    return
  }

  intentos.exito(username)
  await usuarios.setPassword(usuario.username, await hashPassword(nueva))
  await sesiones.borrarDeUsuario(usuario.id)
  const token = await sesiones.crear(usuario.id, seRecuerda(request.sesionToken ?? ''))
  cookie.poner(request, response, token)
  cookie.avisar(request, response, token, usuario.username)
  logger.info('Contraseña cambiada', { username: usuario.username })
  response.status(204).end()
})

// El front pregunta al abrir: si hay login y quién es el usuario (null si no entró)
loginRouter.get('/sesion', (request, response) => {
  response.json({ login: true, usuario: request.usuario ? datosPublicos(request.usuario) : null })
})

export default loginRouter
