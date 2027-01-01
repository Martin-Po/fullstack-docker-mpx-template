import { describe, test, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'
import intentos from '../src/utils/intentos.ts'
import usuarios from '../src/models/usuarios.ts'
import { hashPassword } from '../src/utils/password.ts'

// Entrar con un pase, sin escribir la contraseña: lo pide otro programa con la clave interna y
// lo usa el navegador
const CLAVE = 'una-clave-interna-de-prueba-bien-larga'
const api = supertest(crearApp({ login: true, claveInterna: CLAVE }))
const ruta = (resto: string) => `${config.BASE_PATH}/api${resto}`
const AVISO = `recuerda_${config.APP_NAME}`

const pedirPase = async (username: string, recordar = true): Promise<string> => {
  const response = await api
    .post(ruta(`/interno/usuarios/${username}/pase`))
    .set('X-Clave-Interna', CLAVE)
    .send({ recordar })
    .expect(201)
  return response.body.pase
}

// Lo que dejó en el navegador: cada cookie entera, con sus opciones
const cookies = (response: supertest.Response) =>
  Object.fromEntries((response.get('Set-Cookie') ?? []).map((una) => [una.split('=')[0]!, una]))

const usar = async (pase: string, cookie = '') =>
  cookies(await api.get(ruta(`/entrar?pase=${pase}`)).set('Cookie', cookie).expect(302).expect('Location', `${config.BASE_PATH}/`))

const quien = async (cookie = '') =>
  (await api.get(ruta('/sesion')).set('Cookie', cookie.split(';')[0]!)).body.usuario?.username ?? null

let hash: string
const claveDeAntes = config.CLAVE_INTERNA
beforeAll(async () => {
  hash = await hashPassword('una-clave-larga')
})
beforeEach(async () => {
  config.CLAVE_INTERNA = CLAVE
  intentos.reiniciar()
  await pool.query('TRUNCATE usuarios RESTART IDENTITY CASCADE')
  await usuarios.create({ username: 'ana', nombre: 'Ana', apellido: '', rol: 'admin', passwordHash: hash })
  await usuarios.create({ username: 'beto', nombre: 'Beto', apellido: '', rol: 'usuario', passwordHash: hash })
})
afterEach(() => {
  config.CLAVE_INTERNA = claveDeAntes
  vi.useRealTimers()
})
afterAll(async () => {
  await pool.end()
})

describe('entrar con un pase', () => {
  test('abre la sesión de ese usuario, recordada, y avisa quién es', async () => {
    const { sesion, [AVISO]: aviso } = await usar(await pedirPase('beto'))
    expect(await quien(sesion)).toBe('beto')
    expect(sesion).toMatch(/Max-Age=\d+/)
    expect(sesion).toContain(`Path=${config.BASE_PATH}/`)
    expect(aviso).toMatch(new RegExp(`^${AVISO}=beto; Max-Age=\\d+; Path=/;`))
  })

  test('sirve una sola vez, y por un minuto', async () => {
    const pase = await pedirPase('ana')
    await usar(pase)
    expect(await usar(pase)).toEqual({})

    const otro = await pedirPase('ana')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61 * 1000 })
    expect(await usar(otro)).toEqual({})
  })

  test('uno inventado, o ninguno, termina en el inicio sin entrar', async () => {
    expect(await usar('inventado')).toEqual({})
    expect(cookies(await api.get(ruta('/entrar')).expect(302))).toEqual({})
  })

  test('sin recordar, se borra al cerrar el navegador, también después de cambiar la contraseña', async () => {
    const { sesion, [AVISO]: aviso } = await usar(await pedirPase('ana', false))
    expect(await quien(sesion)).toBe('ana')
    expect(sesion).not.toMatch(/Max-Age|Expires/)
    expect(aviso).not.toMatch(/Max-Age|Expires/)

    const cambio = await api
      .post(ruta('/clave'))
      .set('Cookie', sesion!.split(';')[0]!)
      .send({ actual: 'una-clave-larga', nueva: 'otra-clave-larga' })
      .expect(204)
    expect(cookies(cambio).sesion).not.toMatch(/Max-Age|Expires/)
  })

  test('si ya había entrado, sigue con la misma sesión; si era otro usuario, la cambia', async () => {
    const { sesion: primera } = await usar(await pedirPase('ana'))
    const { sesion: segunda } = await usar(await pedirPase('ana'), primera!.split(';')[0])
    expect(segunda!.split(';')[0]).toBe(primera!.split(';')[0])

    const { sesion: deBeto } = await usar(await pedirPase('beto'), primera!.split(';')[0])
    expect(await quien(deBeto)).toBe('beto')
    expect(await quien(primera)).toBeNull()
  })

  test('una sesión sin recordar pasa a recordada', async () => {
    const { sesion: corta } = await usar(await pedirPase('ana', false))
    const { sesion: larga } = await usar(await pedirPase('ana'), corta!.split(';')[0])
    expect(larga).toMatch(/Max-Age=\d+/)
    expect(await quien(corta)).toBeNull()
  })

  test('no cierra la sesión de otro dispositivo', async () => {
    const { sesion: pc } = await usar(await pedirPase('ana'))
    await usar(await pedirPase('ana'))
    expect(await quien(pc)).toBe('ana')
  })
})

describe('pedir el pase', () => {
  test('pide la clave interna: ni sin ella ni con la sesión de un admin', async () => {
    const { sesion } = await usar(await pedirPase('ana'))
    await api.post(ruta('/interno/usuarios/beto/pase')).set('Cookie', sesion!).send({ recordar: true }).expect(403)
    await api.post(ruta('/usuarios/beto/pase')).set('Cookie', sesion!).send({ recordar: true }).expect(404)
  })

  test('de uno que no existe o está dado de baja, no', async () => {
    const pase = await pedirPase('beto')
    await usuarios.darDeBaja('beto')
    for (const username of ['beto', 'nadie']) {
      await api.post(ruta(`/interno/usuarios/${username}/pase`)).set('X-Clave-Interna', CLAVE).send({ recordar: true }).expect(404)
    }
    // Ni con el que había pedido antes
    expect(await usar(pase)).toEqual({})
  })
})

describe('el aviso de quién quedó recordado', () => {
  test('se pone también al entrar con la contraseña, y se va al salir', async () => {
    const login = await api.post(ruta('/login')).send({ username: 'ana', password: 'una-clave-larga' }).expect(200)
    expect(cookies(login)[AVISO]).toContain(`${AVISO}=ana;`)
    const salida = await api.post(ruta('/logout')).set('Cookie', cookies(login).sesion!.split(';')[0]!).expect(204)
    expect(cookies(salida)[AVISO]).toContain(`${AVISO}=;`)
  })

  test('sin la clave interna no se pone', async () => {
    config.CLAVE_INTERNA = undefined
    const login = await api.post(ruta('/login')).send({ username: 'ana', password: 'una-clave-larga' }).expect(200)
    expect(Object.keys(cookies(login))).toEqual(['sesion'])
  })
})
