import { describe, test, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import supertest from 'supertest'
import { crearApp } from '../src/app.ts'
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'
import intentos from '../src/utils/intentos.ts'
import usuarios from '../src/models/usuarios.ts'
import { hashPassword } from '../src/utils/password.ts'

// La pantalla de usuarios del admin: lo mismo que el comando usuarios, por la API
const api = supertest(crearApp({ login: true }))
const base = `${config.BASE_PATH}/api`

// El hash se calcula una sola vez: scrypt tarda a propósito
let hash: string
beforeAll(async () => {
  hash = await hashPassword('una-clave-larga')
})

// Entra y devuelve el status y la cookie, lista para mandar en otro pedido ("sesion=...")
const entrar = async (username: string, password = 'una-clave-larga') => {
  const response = await api.post(`${base}/login`).send({ username, password })
  return { status: response.status, cookie: (response.get('Set-Cookie')?.[0] ?? '').split(';')[0] ?? '' }
}

let admin = ''

// Cada test arranca con ana (admin, con la sesión abierta) y beto, sin intentos fallidos
beforeEach(async () => {
  intentos.reiniciar()
  await pool.query('TRUNCATE usuarios RESTART IDENTITY CASCADE')
  await usuarios.create({ username: 'ana', nombre: 'Ana', apellido: '', rol: 'admin', passwordHash: hash })
  await usuarios.create({ username: 'beto', nombre: 'Beto', apellido: '', rol: 'usuario', passwordHash: hash })
  admin = (await entrar('ana')).cookie
})

afterAll(async () => {
  await pool.end()
})

describe('los usuarios', () => {
  test('solo los ve el admin, y nunca con el hash de la contraseña', async () => {
    await api.get(`${base}/usuarios`).expect(401)
    const beto = (await entrar('beto')).cookie
    await api.get(`${base}/usuarios`).set('Cookie', beto).expect(403)

    const response = await api.get(`${base}/usuarios`).set('Cookie', admin).expect(200)
    expect(response.body.map((usuario: { username: string }) => usuario.username)).toEqual(['ana', 'beto'])
    expect(JSON.stringify(response.body)).not.toContain('password')
  })

  test('el admin crea un usuario, y el usuario entra con la contraseña que le pasó', async () => {
    const response = await api
      .post(`${base}/usuarios`)
      .set('Cookie', admin)
      .send({ username: ' Caro ', nombre: ' Carolina ', apellido: 'Díaz', rol: 'usuario', password: 'la-de-caro' })
      .expect(201)
    expect(response.body).toMatchObject({ username: 'caro', nombre: 'Carolina', apellido: 'Díaz', rol: 'usuario', fecha_baja: null })
    expect(response.body).not.toHaveProperty('password_hash')

    expect((await entrar('caro', 'la-de-caro')).status).toBe(200)
  })

  test('las mismas reglas que el comando: usuario válido, contraseña de 8 o más, sin repetir', async () => {
    const crear = (datos: object) =>
      api.post(`${base}/usuarios`).set('Cookie', admin).send({ nombre: 'Caro', rol: 'usuario', password: 'la-de-caro', ...datos })

    await crear({ username: 'ca' }).expect(400)
    await crear({ username: 'carolina díaz' }).expect(400)
    await crear({ username: 'caro', password: 'corta' }).expect(400)
    await crear({ username: 'caro', rol: 'jefe' }).expect(400)
    const repetido = await crear({ username: 'BETO' }).expect(409)
    expect(repetido.body.error).toBe('el usuario beto ya existe')
  })

  test('una contraseña nueva cierra sus sesiones, y entra con la nueva', async () => {
    const beto = (await entrar('beto')).cookie
    await api.put(`${base}/usuarios/beto/clave`).set('Cookie', admin).send({ password: 'otra-clave-larga' }).expect(204)

    await api.get(`${base}/notas`).set('Cookie', beto).expect(401)
    expect((await entrar('beto')).status).toBe(401)
    expect((await entrar('beto', 'otra-clave-larga')).status).toBe(200)
  })

  test('la contraseña propia no se cambia desde acá', async () => {
    const response = await api.put(`${base}/usuarios/ana/clave`).set('Cookie', admin).send({ password: 'otra-clave-larga' }).expect(409)
    expect(response.body.error).toBe('tu contraseña se cambia desde el menú de tu cuenta')
  })

  test('dar de baja cierra sus sesiones y no lo deja entrar; dar de alta, sí', async () => {
    const beto = (await entrar('beto')).cookie
    const baja = await api.put(`${base}/usuarios/beto/baja`).set('Cookie', admin).send({ baja: true }).expect(200)
    expect(baja.body.fecha_baja).not.toBeNull()
    await api.get(`${base}/notas`).set('Cookie', beto).expect(401)
    expect((await entrar('beto')).status).toBe(401)

    const alta = await api.put(`${base}/usuarios/beto/baja`).set('Cookie', admin).send({ baja: false }).expect(200)
    expect(alta.body.fecha_baja).toBeNull()
    expect((await entrar('beto')).status).toBe(200)
  })

  test('el admin no se puede dar de baja a sí mismo, y un usuario que no existe da 404', async () => {
    const response = await api.put(`${base}/usuarios/ana/baja`).set('Cookie', admin).send({ baja: true }).expect(409)
    expect(response.body.error).toBe('no te podés dar de baja a vos mismo')
    await api.put(`${base}/usuarios/nadie/baja`).set('Cookie', admin).send({ baja: true }).expect(404)
    await api.put(`${base}/usuarios/nadie/clave`).set('Cookie', admin).send({ password: 'otra-clave-larga' }).expect(404)
  })

  test('sin login (LOGIN=no) nadie maneja usuarios', async () => {
    const apiSinLogin = supertest(crearApp({ login: false }))
    await apiSinLogin.get(`${base}/usuarios`).expect(403)
    await apiSinLogin.post(`${base}/usuarios`).send({ username: 'caro', nombre: 'Caro', rol: 'admin', password: 'la-de-caro' }).expect(403)
  })
})
