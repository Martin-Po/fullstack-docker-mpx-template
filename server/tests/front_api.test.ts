import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, test, expect } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import { versionDelFront } from '../src/controllers/front.ts'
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

describe('versión del front', () => {
  test('es el comienzo del hash de index.html: cambia solo si cambia index.html', () => {
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'front-'))
    try {
      const html = path.join(carpeta, 'index.html')
      fs.writeFileSync(html, '<script src="/demo/assets/index-aaa.js"></script>')
      const primera = versionDelFront(carpeta)
      expect(primera).toMatch(/^[0-9a-f]{12}$/)
      expect(versionDelFront(carpeta)).toBe(primera)

      // Otro build: Vite cambia el nombre de los assets
      fs.writeFileSync(html, '<script src="/demo/assets/index-bbb.js"></script>')
      expect(versionDelFront(carpeta)).not.toBe(primera)
    } finally {
      fs.rmSync(carpeta, { recursive: true })
    }
  })

  test('sin front compilado no hay versión', () => {
    expect(versionDelFront(path.join(os.tmpdir(), 'no-existe'))).toBeUndefined()
  })

  test('cada respuesta de la API la lleva en X-Version, también las de error', async () => {
    const version = versionDelFront()
    expect(version).toMatch(/^[0-9a-f]{12}$/)

    const sesion = await api.get(`${base}/api/sesion`).expect(200)
    expect(sesion.get('X-Version')).toBe(version)
    const noExiste = await api.get(`${base}/api/no-existe`).expect(404)
    expect(noExiste.get('X-Version')).toBe(version)

    // Con login y sin sesión también: así se entera aunque la sesión haya vencido
    const conLogin = await supertest(crearApp({ login: true })).get(`${base}/api/notas`).expect(401)
    expect(conLogin.get('X-Version')).toBe(version)
  })

  test('la página no la lleva: es solo para la API', async () => {
    const response = await api.get(`${base}/`).expect(200)
    expect(response.get('X-Version')).toBeUndefined()
  })
})
