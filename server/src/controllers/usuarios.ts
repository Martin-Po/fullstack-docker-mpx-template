import { Router } from 'express'
import { z } from 'zod'
import usuarios from '../models/usuarios.ts'
import sesiones from '../models/sesiones.ts'
import { hashPassword, passwordSchema } from '../utils/password.ts'

// Los usuarios de la app, para el admin: lo mismo que el comando usuarios (ver
// usuarios-cli.ts), desde la pantalla. Solo el admin (ver app.ts).
const usuariosRouter = Router()

// Las mismas reglas que el comando
const nuevoSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,50}$/, 'el usuario lleva de 3 a 50 caracteres: letras sin acento, números, punto, guion o guion bajo'),
  nombre: z.string().trim().min(1, 'falta el nombre').max(100, 'el nombre puede tener hasta 100 caracteres'),
  apellido: z.string().trim().max(100, 'el apellido puede tener hasta 100 caracteres').default(''),
  rol: z.enum(['admin', 'usuario']),
  password: passwordSchema,
})
const claveSchema = z.object({ password: passwordSchema })
const bajaSchema = z.object({ baja: z.boolean() })

usuariosRouter.get('/', async (_request, response) => {
  response.json(await usuarios.getAll())
})

usuariosRouter.post('/', async (request, response) => {
  const { password, ...datos } = nuevoSchema.parse(request.body)
  if (await usuarios.getByUsername(datos.username)) {
    return response.status(409).json({ error: `el usuario ${datos.username} ya existe` })
  }
  const usuario = await usuarios.create({ ...datos, passwordHash: await hashPassword(password) })
  response.status(201).json(usuario)
})

// Una contraseña nueva, para el que se la olvidó. Cierra sus sesiones abiertas: tiene
// que volver a entrar con la nueva. La propia se cambia desde el menú de la cuenta,
// que pide la actual.
usuariosRouter.put('/:username/clave', async (request, response) => {
  const usuario = await usuarios.getByUsername(request.params.username)
  if (!usuario) {
    return response.status(404).json({ error: 'ese usuario no existe' })
  }
  if (usuario.id === request.usuario?.id) {
    return response.status(409).json({ error: 'tu contraseña se cambia desde el menú de tu cuenta' })
  }

  const { password } = claveSchema.parse(request.body)
  await usuarios.setPassword(usuario.username, await hashPassword(password))
  await sesiones.borrarDeUsuario(usuario.id)
  response.status(204).end()
})

// Dar de baja (ya no puede entrar: se cierran sus sesiones) o de alta
usuariosRouter.put('/:username/baja', async (request, response) => {
  const usuario = await usuarios.getByUsername(request.params.username)
  if (!usuario) {
    return response.status(404).json({ error: 'ese usuario no existe' })
  }
  const { baja } = bajaSchema.parse(request.body)
  // Si el admin se diera de baja, la app podría quedar sin nadie que maneje los usuarios
  if (baja && usuario.id === request.usuario?.id) {
    return response.status(409).json({ error: 'no te podés dar de baja a vos mismo' })
  }

  // undefined: ya estaba así, y se devuelve como está
  const cambiado = baja ? await usuarios.darDeBaja(usuario.username) : await usuarios.darDeAlta(usuario.username)
  if (baja) {
    await sesiones.borrarDeUsuario(usuario.id)
  }
  response.json(cambiado ?? usuario)
})

export default usuariosRouter
