import { describe, test, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'
import intentos from '../src/utils/intentos.ts'
import usuarios from '../src/models/usuarios.ts'
import { hashPassword } from '../src/utils/password.ts'

// La entrada para otro programa de confianza: maneja los usuarios con una clave, sin sesión.
// Las reglas de cada ruta están probadas en usuarios_api.test.ts: son las mismas.
const CLAVE = 'una-clave-interna-de-prueba-bien-larga'
const api = supertest(crearApp({ login: true, claveInterna: CLAVE }))
const interno = `${config.BASE_PATH}/api/interno/usuarios`

const entrar = async (username: string, password: string) =>
  await api.post(`${config.BASE_PATH}/api/login`).send({ username, password })

let hash: string
beforeAll(async () => {
  hash = await hashPassword('una-clave-larga')
})

beforeEach(async () => {
  intentos.reiniciar()
  await pool.query('TRUNCATE usuarios RESTART IDENTITY CASCADE')
  await usuarios.create({ username: 'ana', nombre: 'Ana', apellido: '', rol: 'admin', passwordHash: hash })
})

afterAll(async () => {
  await pool.end()
})

describe('la entrada interna', () => {
  test('sin la clave, o con otra, no deja ni mirar ni cambiar', async () => {
    await api.get(interno).expect(403)
    await api.get(interno).set('X-Clave-Interna', `${CLAVE}x`).expect(403)
    await api.put(`${interno}/ana/baja`).set('X-Clave-Interna', 'otra').send({ baja: true }).expect(403)
    expect((await usuarios.getByUsername('ana'))?.fecha_baja).toBeNull()
  })

  test('la sesión de un admin no la reemplaza', async () => {
    const cookie = (await entrar('ana', 'una-clave-larga')).get('Set-Cookie')?.[0] ?? ''
    await api.get(interno).set('Cookie', cookie).expect(403)
  })

  test('si la app no tiene la clave, o no usa login, la entrada no existe', async () => {
    const sinClave = supertest(crearApp({ login: true, claveInterna: '' }))
    await sinClave.get(interno).set('X-Clave-Interna', '').expect(401)
    const sinLogin = supertest(crearApp({ login: false, claveInterna: CLAVE }))
    await sinLogin.get(interno).set('X-Clave-Interna', CLAVE).expect(404)
  })

  test('la clave sirve solo para los usuarios, no para el resto de la API', async () => {
    await api.get(`${config.BASE_PATH}/api/notas`).set('X-Clave-Interna', CLAVE).expect(401)
    await api.get(`${config.BASE_PATH}/api/usuarios`).set('X-Clave-Interna', CLAVE).expect(401)
  })

  test('crea un usuario, que entra con esa contraseña', async () => {
    const nuevo = { username: 'caro', nombre: 'Caro', apellido: '', rol: 'usuario', password: 'la-de-caro' }
    await api.post(interno).set('X-Clave-Interna', CLAVE).send(nuevo).expect(201)
    expect((await entrar('caro', 'la-de-caro')).status).toBe(200)

    const { body } = await api.get(interno).set('X-Clave-Interna', CLAVE).expect(200)
    expect(body.map((usuario: { username: string }) => usuario.username)).toEqual(['ana', 'caro'])
    expect(JSON.stringify(body)).not.toContain('password')
  })

  test('pisa la contraseña de cualquiera, también la de un admin, y cierra sus sesiones', async () => {
    const cookie = (await entrar('ana', 'una-clave-larga')).get('Set-Cookie')?.[0] ?? ''
    await api.put(`${interno}/ana/clave`).set('X-Clave-Interna', CLAVE).send({ password: 'la-nueva-de-ana' }).expect(204)
    await api.get(`${config.BASE_PATH}/api/notas`).set('Cookie', cookie).expect(401)
    expect((await entrar('ana', 'una-clave-larga')).status).toBe(401)
    expect((await entrar('ana', 'la-nueva-de-ana')).status).toBe(200)
  })
})
