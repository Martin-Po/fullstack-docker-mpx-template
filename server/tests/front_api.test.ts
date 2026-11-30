import { describe, test, expect } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'

// Usa el front de prueba de tests/fixtures/web (ver vitest.config.ts).
// Sin login: acá se prueba cómo se sirve el front. Con login, ver login_api.test.ts.
const api = supertest(crearApp({ login: false }))
const base = config.BASE_PATH

describe('front compilado', () => {
  test('la página principal devuelve index.html y el navegador la vuelve a consultar siempre', async () => {
    const response = await api
      .get(`${base}/`)
      .expect(200)
      .expect('Content-Type', /text\/html/)

    expect(response.text).toContain('Front de prueba')
    expect(response.headers['cache-control']).toBe('no-cache')
  })

  test('recargar en una página del front también devuelve index.html', async () => {
    const response = await api
      .get(`${base}/notas/42`)
      .expect(200)
      .expect('Content-Type', /text\/html/)

    expect(response.text).toContain('Front de prueba')
  })

  test('sin la barra final redirige a la ruta con barra', async () => {
    await api.get(base).expect(301).expect('Location', `${base}/`)
  })

  test('los archivos de assets se guardan un año en el navegador', async () => {
    const response = await api
      .get(`${base}/assets/index-abc123.js`)
      .expect(200)
      .expect('Content-Type', /javascript/)

    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable')
  })

  test('un asset que no existe da 404, no la página', async () => {
    const response = await api.get(`${base}/assets/no-existe.js`).expect(404)

    expect(response.headers['content-type']).not.toMatch(/text\/html/)
  })

  test('sirve los demás archivos de web/dist, como el favicon', async () => {
    await api
      .get(`${base}/favicon.svg`)
      .expect(200)
      .expect('Content-Type', /image\/svg\+xml/)
  })

  test('una ruta desconocida de la API sigue dando 404 en JSON', async () => {
    const response = await api
      .get(`${base}/api/no-existe/tampoco`)
      .expect(404)
      .expect('Content-Type', /application\/json/)

    expect(response.body.error).toBe('unknown endpoint')
  })
})
