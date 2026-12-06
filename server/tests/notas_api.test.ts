import { describe, test, expect, beforeEach, afterAll } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'

// Acá se prueban las notas en sí, sin login. Con login, ver login_api.test.ts.
const api = supertest(crearApp({ login: false }))
const url = `${config.BASE_PATH}/api/notas`

// Cada test arranca con la tabla vacía y sin historial de notas
beforeEach(async () => {
  await pool.query('TRUNCATE notas RESTART IDENTITY')
  await pool.query("DELETE FROM historial_cambios WHERE tabla = 'notas'")
})

afterAll(async () => {
  await pool.end()
})

const crearNota = async (titulo: string) => {
  const response = await api.post(url).send({ titulo }).expect(201)
  return response.body
}

describe('GET /notas', () => {
  test('sin notas devuelve una lista vacía', async () => {
    const response = await api.get(url).expect(200).expect('Content-Type', /application\/json/)
    expect(response.body).toEqual([])
  })

  test('devuelve todas, la más nueva primero', async () => {
    await crearNota('Primera')
    await crearNota('Segunda')

    const response = await api.get(url).expect(200)
    expect(response.body.map((nota: { titulo: string }) => nota.titulo)).toEqual(['Segunda', 'Primera'])
  })
})

describe('POST /notas', () => {
  test('crea una nota con los valores por defecto', async () => {
    const response = await api.post(url).send({ titulo: 'Comprar pan' }).expect(201)

    expect(response.body).toMatchObject({
      id: 1,
      titulo: 'Comprar pan',
      contenido: '',
      importante: false,
      fecha_modificacion: null,
    })
    expect(response.body.fecha_alta).toBeDefined()
  })

  test('sin título devuelve 400, dice qué campo falló y no crea nada', async () => {
    const response = await api.post(url).send({ contenido: 'algo' }).expect(400)

    expect(response.body.error).toBe('validation failed')
    expect(response.body.details[0].field).toBe('titulo')

    const lista = await api.get(url)
    expect(lista.body).toHaveLength(0)
  })

  test('un título con solo espacios no vale', async () => {
    const response = await api.post(url).send({ titulo: '   ' }).expect(400)
    expect(response.body.details[0].message).toBe('el título no puede estar vacío')
  })

  test('importante tiene que ser true o false', async () => {
    await api.post(url).send({ titulo: 'Algo', importante: 'si' }).expect(400)
  })
})

describe('GET /notas/:id', () => {
  test('devuelve la nota', async () => {
    const nota = await crearNota('Buscar esta')

    const response = await api.get(`${url}/${nota.id}`).expect(200)
    expect(response.body.titulo).toBe('Buscar esta')
  })

  test('si no existe devuelve 404', async () => {
    await api.get(`${url}/999`).expect(404)
  })

  test('si el id no es un número devuelve 400', async () => {
    const response = await api.get(`${url}/abc`).expect(400)
    expect(response.body.error).toBe('malformatted id')
  })
})

describe('PUT /notas/:id', () => {
  test('modifica la nota y marca la fecha de modificación', async () => {
    const nota = await crearNota('Original')

    const response = await api
      .put(`${url}/${nota.id}`)
      .send({ titulo: 'Cambiada', contenido: 'nuevo', importante: true })
      .expect(200)

    expect(response.body).toMatchObject({ titulo: 'Cambiada', contenido: 'nuevo', importante: true })
    expect(response.body.fecha_modificacion).not.toBeNull()
  })

  test('si no existe devuelve 404', async () => {
    await api.put(`${url}/999`).send({ titulo: 'Nada' }).expect(404)
  })

  test('con datos inválidos devuelve 400 y no cambia nada', async () => {
    const nota = await crearNota('Original')

    await api.put(`${url}/${nota.id}`).send({ titulo: '' }).expect(400)

    const response = await api.get(`${url}/${nota.id}`)
    expect(response.body.titulo).toBe('Original')
  })
})

describe('DELETE /notas/:id', () => {
  test('borra la nota', async () => {
    const nota = await crearNota('Para borrar')

    await api.delete(`${url}/${nota.id}`).expect(204)
    await api.get(`${url}/${nota.id}`).expect(404)
  })

  test('si no existe devuelve 404', async () => {
    await api.delete(`${url}/999`).expect(404)
  })
})

// La tabla notas está conectada a la auditoría (migraciones 004 y 005)
describe('auditoría de notas', () => {
  const historial = async (id: number) => {
    const result = await pool.query<{ accion: string }>(
      "SELECT accion FROM historial_cambios WHERE tabla = 'notas' AND registro_id = $1 ORDER BY id",
      [String(id)],
    )
    return result.rows.map((cambio) => cambio.accion)
  }

  test('el alta, el cambio y el borrado quedan en el historial', async () => {
    const { id } = (await crearNota('Original')) as { id: number }
    await api.put(`${url}/${id}`).send({ titulo: 'Cambiada' }).expect(200)
    await api.delete(`${url}/${id}`).expect(204)

    expect(await historial(id)).toEqual(['alta', 'cambio', 'borrado'])
  })

  test('guardar sin cambios no deja registro ni fecha de modificación', async () => {
    const { id } = (await crearNota('Original')) as { id: number }

    const response = await api.put(`${url}/${id}`).send({ titulo: 'Original' }).expect(200)

    expect(response.body.fecha_modificacion).toBeNull()
    expect(await historial(id)).toEqual(['alta'])
  })
})
