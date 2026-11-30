import { describe, test, expect, afterAll, vi } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'

// Sin login: con login, una ruta desconocida de la API da 401 sin sesión (ver login_api.test.ts)
const api = supertest(crearApp({ login: false }))

afterAll(async () => {
  await pool.end()
})

describe('health', () => {
  test('responde ok y llega a la base', async () => {
    const response = await api
      .get(`${config.BASE_PATH}/api/health`)
      .expect(200)
      .expect('Content-Type', /application\/json/)

    expect(response.body).toEqual({ status: 'ok', db: 'ok' })
  })

  test('si la base no responde, devuelve 503', async () => {
    // Simula que la base no contesta solo en esta consulta
    vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('sin base'))

    const response = await api.get(`${config.BASE_PATH}/api/health`).expect(503)

    expect(response.body).toEqual({ status: 'error', db: 'unreachable' })
  })

  test('una ruta desconocida devuelve 404 en JSON', async () => {
    const response = await api
      .get(`${config.BASE_PATH}/api/no-existe`)
      .expect(404)
      .expect('Content-Type', /application\/json/)

    expect(response.body.error).toBe('unknown endpoint')
  })

  test('fuera de la ruta de la app no responde nada', async () => {
    await api.get('/api/health').expect(404)
  })

  test('un JSON mal formado devuelve 400, no 500', async () => {
    await api
      .post(`${config.BASE_PATH}/api/health`)
      .set('Content-Type', 'application/json')
      .send('{ esto no es json')
      .expect(400)
  })
})
