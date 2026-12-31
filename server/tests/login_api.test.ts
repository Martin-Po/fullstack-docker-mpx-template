import type { Request, Response } from 'express'
import { describe, test, expect, beforeAll, beforeEach, afterEach, afterAll, vi } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'
import middleware from '../src/utils/middleware.ts'
import intentos, { MAX_FALLIDOS, BLOQUEO_MS } from '../src/utils/intentos.ts'
import { DURACION_MS } from '../src/models/sesiones.ts'
import usuarios from '../src/models/usuarios.ts'
import { hashPassword } from '../src/utils/password.ts'

const api = supertest(crearApp({ login: true }))
const base = `${config.BASE_PATH}/api`

// El hash se calcula una sola vez: scrypt tarda a propósito
let hashAna: string
beforeAll(async () => {
  hashAna = await hashPassword('clave-de-ana')
})

// Cada test arranca solo con ana, sin sesiones ni intentos fallidos
beforeEach(async () => {
  intentos.reiniciar()
  await pool.query('TRUNCATE usuarios RESTART IDENTITY CASCADE')
  await usuarios.create({ username: 'ana', nombre: 'Ana', apellido: 'Pérez', rol: 'admin', passwordHash: hashAna })
})

afterAll(async () => {
  await pool.end()
})

// La primera cookie que manda el server, con todos sus atributos ("" si no mandó ninguna)
const primeraCookie = (response: supertest.Response) => response.get('Set-Cookie')?.[0] ?? ''

// Entra y devuelve la cookie, lista para mandar en otro pedido ("sesion=...")
const entrar = async (username = 'ana', password = 'clave-de-ana') => {
  const response = await api.post(`${base}/login`).send({ username, password }).expect(200)
  return { response, cookie: primeraCookie(response).split(';')[0] ?? '' }
}

const contarSesiones = async (condicion = 'true') => {
  const { rows } = await pool.query(`SELECT COUNT(*)::int AS cantidad FROM sesiones WHERE ${condicion}`)
  return rows[0].cantidad as number
}

describe('POST /login', () => {
  test('con usuario y contraseña correctos devuelve el usuario y guarda la cookie', async () => {
    const { response } = await entrar()

    expect(response.body).toEqual({ username: 'ana', nombre: 'Ana', apellido: 'Pérez', rol: 'admin' })

    const setCookie = primeraCookie(response)
    expect(setCookie).toMatch(/^sesion=[A-Za-z0-9_-]{43};/)
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('SameSite=Strict')
    expect(setCookie).toContain(`Path=${config.BASE_PATH}/;`)
    expect(setCookie).toContain(`Max-Age=${DURACION_MS / 1000}`)
    // Por http, sin Secure: si no, el navegador no la guardaría
    expect(setCookie).not.toContain('Secure')
  })

  test('el usuario se puede escribir con mayúsculas', async () => {
    await entrar('ANA')
  })

  test('si se entró por https, la cookie va con Secure', async () => {
    const response = await api
      .post(`${base}/login`)
      .set('X-Forwarded-Proto', 'https')
      .send({ username: 'ana', password: 'clave-de-ana' })
      .expect(200)
    expect(primeraCookie(response)).toContain('Secure')
  })

  test('contraseña incorrecta, usuario inexistente o dado de baja: 401 con el mismo mensaje y sin cookie', async () => {
    await usuarios.create({ username: 'juan', nombre: 'Juan', apellido: '', rol: 'usuario', passwordHash: hashAna })
    await usuarios.darDeBaja('juan')

    const intentos = [
      { username: 'ana', password: 'otra-clave' },
      { username: 'nadie', password: 'clave-de-ana' },
      { username: 'juan', password: 'clave-de-ana' },
    ]
    for (const intento of intentos) {
      const response = await api.post(`${base}/login`).send(intento).expect(401)
      expect(response.body).toEqual({ error: 'invalid username or password' })
      expect(response.get('Set-Cookie')).toBeUndefined()
    }
    expect(await contarSesiones()).toBe(0)
  })

  test('sin contraseña devuelve 400', async () => {
    const response = await api.post(`${base}/login`).send({ username: 'ana' }).expect(400)
    expect(response.body.details[0].field).toBe('password')
  })

  test('al entrar se limpian las sesiones vencidas', async () => {
    await pool.query(
      "INSERT INTO sesiones (token_hash, usuario_id, vence) VALUES (repeat('a', 64), 1, CURRENT_TIMESTAMP - interval '1 day')",
    )
    await entrar()
    expect(await contarSesiones('vence <= CURRENT_TIMESTAMP')).toBe(0)
    expect(await contarSesiones()).toBe(1)
  })

  test('la base guarda el hash del código, no el código', async () => {
    const { cookie } = await entrar()
    const token = cookie.split('=')[1] ?? ''
    const { rows } = await pool.query('SELECT token_hash FROM sesiones')

    expect(rows[0].token_hash).toHaveLength(64)
    expect(rows[0].token_hash).not.toContain(token)
  })
})

describe('límite de intentos', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const intentar = (username: string, password: string) =>
    api.post(`${base}/login`).send({ username, password })

  test('5 fallidos seguidos bloquean el login 15 minutos, aunque la contraseña sea correcta', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })

    for (let i = 0; i < MAX_FALLIDOS; i++) {
      await intentar('ana', 'otra-clave').expect(401)
    }

    const bloqueado = await intentar('ana', 'clave-de-ana').expect(429)
    expect(bloqueado.body).toEqual({ error: 'too many attempts', retryAfter: BLOQUEO_MS / 1000 })
    expect(bloqueado.get('Retry-After')).toBe(String(BLOQUEO_MS / 1000))
    expect(bloqueado.get('Set-Cookie')).toBeUndefined()

    // Pasan los 15 minutos
    vi.setSystemTime(Date.now() + BLOQUEO_MS)
    await intentar('ana', 'clave-de-ana').expect(200)
  })

  test('un usuario que no existe también se bloquea: el bloqueo no delata cuáles existen', async () => {
    for (let i = 0; i < MAX_FALLIDOS; i++) {
      await intentar('nadie', 'otra-clave').expect(401)
    }
    await intentar('nadie', 'otra-clave').expect(429)
  })

  test('un login bueno reinicia la cuenta', async () => {
    for (let i = 0; i < MAX_FALLIDOS - 1; i++) {
      await intentar('ana', 'otra-clave').expect(401)
    }
    await intentar('ana', 'clave-de-ana').expect(200)
    for (let i = 0; i < MAX_FALLIDOS - 1; i++) {
      await intentar('ana', 'otra-clave').expect(401)
    }
    await intentar('ana', 'clave-de-ana').expect(200)
  })

  test('el bloqueo de un usuario no afecta a otro', async () => {
    await usuarios.create({ username: 'juan', nombre: 'Juan', apellido: '', rol: 'usuario', passwordHash: hashAna })
    for (let i = 0; i < MAX_FALLIDOS; i++) {
      await intentar('ana', 'otra-clave').expect(401)
    }
    await intentar('ana', 'clave-de-ana').expect(429)
    await intentar('juan', 'clave-de-ana').expect(200)
  })
})

describe('la API protegida', () => {
  test('sin sesión, notas da 401 y health sigue libre', async () => {
    const response = await api.get(`${base}/notas`).expect(401)
    expect(response.body).toEqual({ error: 'login required' })
    await api.get(`${base}/health`).expect(200)
  })

  test('con sesión, notas responde y sesion dice quién es', async () => {
    const { cookie } = await entrar()

    await api.get(`${base}/notas`).set('Cookie', cookie).expect(200)
    const response = await api.get(`${base}/sesion`).set('Cookie', cookie).expect(200)
    expect(response.body).toEqual({
      login: true,
      usuario: { username: 'ana', nombre: 'Ana', apellido: 'Pérez', rol: 'admin' },
    })
  })

  test('sin sesión, sesion responde que hay login y ningún usuario', async () => {
    const response = await api.get(`${base}/sesion`).expect(200)
    expect(response.body).toEqual({ login: true, usuario: null })
  })

  test('una ruta que no existe da 401 sin sesión y 404 con sesión', async () => {
    await api.get(`${base}/no-existe`).expect(401)
    const { cookie } = await entrar()
    await api.get(`${base}/no-existe`).set('Cookie', cookie).expect(404)
  })

  test('una cookie inventada da 401 y el server le pide al navegador que la borre', async () => {
    const response = await api.get(`${base}/notas`).set('Cookie', 'sesion=inventada').expect(401)
    expect(primeraCookie(response)).toMatch(/^sesion=;.*Expires=Thu, 01 Jan 1970/)
  })

  test('dar de baja al usuario corta su sesión enseguida', async () => {
    const { cookie } = await entrar()
    await usuarios.darDeBaja('ana')
    await api.get(`${base}/notas`).set('Cookie', cookie).expect(401)
  })
})

describe('POST /clave', () => {
  const cambiar = (cookie: string, actual: string, nueva = 'otra-clave-larga') =>
    api.post(`${base}/clave`).set('Cookie', cookie).send({ actual, nueva })

  test('cambia la contraseña, cierra los otros dispositivos y deja abierto este', async () => {
    const pc = await entrar()
    const celular = await entrar()

    const response = await cambiar(pc.cookie, 'clave-de-ana').expect(204)

    // Este dispositivo recibe una sesión nueva y sigue adentro
    const nueva = primeraCookie(response).split(';')[0] ?? ''
    await api.get(`${base}/notas`).set('Cookie', nueva).expect(200)
    await api.get(`${base}/notas`).set('Cookie', celular.cookie).expect(401)

    await api.post(`${base}/login`).send({ username: 'ana', password: 'clave-de-ana' }).expect(401)
    await entrar('ana', 'otra-clave-larga')
  })

  test('con la actual equivocada responde 400 y no cambia nada', async () => {
    const { cookie } = await entrar()

    const response = await cambiar(cookie, 'no-es').expect(400)
    expect(response.body.error).toBe('la contraseña actual no es correcta')
    await entrar()
  })

  test('la nueva tiene que tener al menos 8 caracteres', async () => {
    const { cookie } = await entrar()

    const response = await cambiar(cookie, 'clave-de-ana', '1234').expect(400)
    expect(response.body.details[0].message).toBe('la contraseña lleva al menos 8 caracteres')
  })

  test('sin sesión responde 401', async () => {
    await api.post(`${base}/clave`).send({ actual: 'clave-de-ana', nueva: 'otra-clave-larga' }).expect(401)
  })

  describe('límite de intentos', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    test('5 errores con la actual bloquean el cambio y el login 15 minutos', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      const { cookie } = await entrar()

      for (let i = 0; i < MAX_FALLIDOS; i++) {
        await cambiar(cookie, 'no-es').expect(400)
      }

      // Bloqueado aunque la actual sea correcta, y el login también
      const bloqueado = await cambiar(cookie, 'clave-de-ana').expect(429)
      expect(bloqueado.body).toEqual({ error: 'too many attempts', retryAfter: BLOQUEO_MS / 1000 })
      expect(bloqueado.get('Retry-After')).toBe(String(BLOQUEO_MS / 1000))
      await api.post(`${base}/login`).send({ username: 'ana', password: 'clave-de-ana' }).expect(429)

      // Pasan los 15 minutos: la contraseña no cambió y se puede cambiar
      vi.setSystemTime(Date.now() + BLOQUEO_MS)
      await cambiar(cookie, 'clave-de-ana').expect(204)
    })

    test('los errores del login y del cambio suman juntos', async () => {
      const { cookie } = await entrar()

      for (let i = 0; i < MAX_FALLIDOS - 1; i++) {
        await api.post(`${base}/login`).send({ username: 'ana', password: 'otra-clave' }).expect(401)
      }
      await cambiar(cookie, 'no-es').expect(400)

      await cambiar(cookie, 'clave-de-ana').expect(429)
    })

    test('un cambio bueno reinicia la cuenta', async () => {
      const { cookie } = await entrar()

      for (let i = 0; i < MAX_FALLIDOS - 1; i++) {
        await cambiar(cookie, 'no-es').expect(400)
      }
      const response = await cambiar(cookie, 'clave-de-ana').expect(204)
      const nueva = primeraCookie(response).split(';')[0] ?? ''

      for (let i = 0; i < MAX_FALLIDOS - 1; i++) {
        await cambiar(nueva, 'no-es').expect(400)
      }
      await cambiar(nueva, 'otra-clave-larga', 'una-tercera-clave').expect(204)
    })
  })
})

describe('POST /logout', () => {
  test('cierra la sesión de este dispositivo y no la de los otros', async () => {
    const pc = await entrar()
    const celular = await entrar()

    const response = await api.post(`${base}/logout`).set('Cookie', pc.cookie).expect(204)
    expect(primeraCookie(response)).toMatch(/^sesion=;.*Expires=Thu, 01 Jan 1970/)

    await api.get(`${base}/notas`).set('Cookie', pc.cookie).expect(401)
    await api.get(`${base}/notas`).set('Cookie', celular.cookie).expect(200)
  })

  test('sin sesión responde 204 igual', async () => {
    await api.post(`${base}/logout`).expect(204)
  })
})

describe('vencimiento', () => {
  test('una sesión vencida da 401', async () => {
    const { cookie } = await entrar()
    await pool.query("UPDATE sesiones SET vence = CURRENT_TIMESTAMP - interval '1 second'")
    await api.get(`${base}/notas`).set('Cookie', cookie).expect(401)
  })

  test('no se renueva en cada pedido, solo si pasó más de una hora', async () => {
    const { cookie } = await entrar()

    const enseguida = await api.get(`${base}/notas`).set('Cookie', cookie).expect(200)
    expect(enseguida.get('Set-Cookie')).toBeUndefined()

    // Como si hubiera pasado un día desde la última vez
    await pool.query("UPDATE sesiones SET vence = vence - interval '1 day'")
    const despues = await api.get(`${base}/notas`).set('Cookie', cookie).expect(200)
    expect(primeraCookie(despues)).toContain(`Max-Age=${DURACION_MS / 1000}`)
    expect(await contarSesiones(`vence > CURRENT_TIMESTAMP + interval '${DURACION_MS / 1000} seconds' - interval '1 hour'`)).toBe(1)
  })
})

describe('sin login (LOGIN=no)', () => {
  const apiSinLogin = supertest(crearApp({ login: false }))

  test('la API anda sin sesión y no hay rutas de login', async () => {
    await apiSinLogin.get(`${base}/notas`).expect(200)
    await apiSinLogin.post(`${base}/login`).send({ username: 'ana', password: 'clave-de-ana' }).expect(404)
    await apiSinLogin.post(`${base}/logout`).expect(404)
  })

  test('sesion avisa que no hay login', async () => {
    const response = await apiSinLogin.get(`${base}/sesion`).expect(200)
    expect(response.body).toEqual({ login: false, usuario: null })
  })
})

describe('soloAdmin', () => {
  const probar = (rol: 'admin' | 'usuario') => {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() }
    const next = vi.fn()
    const request = { usuario: { rol } } as unknown as Request
    middleware.soloAdmin(request, response as unknown as Response, next)
    return { response, next }
  }

  test('deja pasar a un admin', () => {
    expect(probar('admin').next).toHaveBeenCalled()
  })

  test('a otro rol le responde 403', () => {
    const { response, next } = probar('usuario')
    expect(response.status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })
})
