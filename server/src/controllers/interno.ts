import { Router } from 'express'
import { z } from 'zod'
import usuarios from '../models/usuarios.ts'
import pases from '../utils/pases.ts'

// Lo que puede pedir solo otro programa de confianza, con la clave interna (ver app.ts). Un
// admin no: entraría como cualquier otro usuario.
const internoRouter = Router()

const paseSchema = z.object({ recordar: z.boolean() })

// Un pase para que ese usuario entre sin escribir la contraseña: el navegador lo usa en
// /api/entrar?pase=... (ver controllers/login.ts)
internoRouter.post('/:username/pase', async (request, response) => {
  const { recordar } = paseSchema.parse(request.body)
  const usuario = await usuarios.getByUsername(request.params.username)
  if (!usuario || usuario.fecha_baja) {
    return response.status(404).json({ error: 'ese usuario no existe' })
  }
  response.status(201).json({ pase: pases.crear({ username: usuario.username, recordar }) })
})

export default internoRouter
