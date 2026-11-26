import { Router } from 'express'
import { z } from 'zod'
import notas from '../models/notas.ts'

const notasRouter = Router()

// Lo que se acepta al crear o modificar una nota.
// Si el body no cumple, parse() tira un error y el errorHandler responde 400.
const notaSchema = z.object({
  titulo: z.string().trim().min(1, 'el título no puede estar vacío').max(200),
  contenido: z.string().default(''),
  importante: z.boolean().default(false),
})

// El id de la URL tiene que ser un entero positivo que entre en la columna SERIAL
const parseId = (value: string): number | undefined => {
  const id = Number(value)
  return /^[1-9]\d*$/.test(value) && id <= 2147483647 ? id : undefined
}

notasRouter.get('/', async (_request, response) => {
  const lista = await notas.getAll()
  response.json(lista)
})

notasRouter.get('/:id', async (request, response) => {
  const id = parseId(request.params.id)
  if (!id) {
    return response.status(400).json({ error: 'malformatted id' })
  }

  const nota = await notas.getById(id)
  if (!nota) {
    return response.status(404).json({ error: 'nota not found' })
  }

  response.json(nota)
})

notasRouter.post('/', async (request, response) => {
  const data = notaSchema.parse(request.body)
  const nota = await notas.create(data)
  response.status(201).json(nota)
})

notasRouter.put('/:id', async (request, response) => {
  const id = parseId(request.params.id)
  if (!id) {
    return response.status(400).json({ error: 'malformatted id' })
  }

  const data = notaSchema.parse(request.body)
  const nota = await notas.update(id, data)
  if (!nota) {
    return response.status(404).json({ error: 'nota not found' })
  }

  response.json(nota)
})

notasRouter.delete('/:id', async (request, response) => {
  const id = parseId(request.params.id)
  if (!id) {
    return response.status(400).json({ error: 'malformatted id' })
  }

  const deleted = await notas.remove(id)
  if (!deleted) {
    return response.status(404).json({ error: 'nota not found' })
  }

  response.status(204).end()
})

export default notasRouter
