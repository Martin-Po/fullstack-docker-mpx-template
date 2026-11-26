import { describe, test, expect } from 'vitest'
import supertest from 'supertest'
import app from '../src/app.ts'
import config from '../src/utils/config.ts'

const api = supertest(app)

describe('health', () => {
  test('responde ok bajo la ruta de la app', async () => {
    const response = await api
      .get(`${config.BASE_PATH}/api/health`)
      .expect(200)
      .expect('Content-Type', /application\/json/)

    expect(response.body.status).toBe('ok')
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
