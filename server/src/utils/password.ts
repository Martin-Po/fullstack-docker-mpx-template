import crypto from 'node:crypto'
import { z } from 'zod'

// Las contraseñas se guardan con scrypt, que viene con Node: nunca el texto, sino un
// hash con una sal al azar. El formato es scrypt$N$r$p$sal$hash (sal y hash en base64).
// Los parámetros quedan guardados con cada hash: si un día se endurecen, las
// contraseñas que ya existen se siguen verificando con los suyos.

// Una de las combinaciones que recomienda OWASP para scrypt: usa unos 32 MB
// y una fracción de segundo por contraseña.
const PARAMS = { N: 2 ** 15, r: 8, p: 3 }
const SALT_BYTES = 16
const KEY_BYTES = 64

interface ScryptParams {
  N: number
  r: number
  p: number
}

// Las reglas para una contraseña nueva. Al entrar no se aplican: si un día cambian,
// las contraseñas que ya existen siguen sirviendo.
const passwordSchema = z
  .string()
  .min(8, 'la contraseña lleva al menos 8 caracteres')
  .max(200, 'la contraseña puede tener hasta 200 caracteres')

const scrypt = (password: string, salt: Buffer, keylen: number, params: ScryptParams) =>
  new Promise<Buffer>((resolve, reject) => {
    // Node frena scrypt si necesita más memoria que maxmem: se le da el doble de lo que piden los parámetros
    crypto.scrypt(password, salt, keylen, { ...params, maxmem: 256 * params.N * params.r }, (error, key) => {
      if (error) {
        reject(error)
      } else {
        resolve(key)
      }
    })
  })

const hashPassword = async (password: string): Promise<string> => {
  const salt = crypto.randomBytes(SALT_BYTES)
  const hash = await scrypt(password, salt, KEY_BYTES, PARAMS)
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), hash.toString('base64')].join('$')
}

// Devuelve false si no coincide, y también si el hash guardado no tiene el formato esperado
const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  const [method, n, r, p, salt, hash, ...rest] = stored.split('$')
  if (method !== 'scrypt' || !n || !r || !p || !salt || !hash || rest.length > 0) {
    return false
  }

  const params = { N: Number(n), r: Number(r), p: Number(p) }
  const expected = Buffer.from(hash, 'base64')
  if (!Object.values(params).every((value) => Number.isSafeInteger(value) && value > 0) || expected.length === 0) {
    return false
  }

  let actual: Buffer
  try {
    actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, params)
  } catch {
    // Parámetros que scrypt no acepta (por ejemplo, un N que no es potencia de 2)
    return false
  }

  // Compara en tiempo constante: tarda lo mismo acierte o no, así no da pistas
  return crypto.timingSafeEqual(actual, expected)
}

export { passwordSchema, hashPassword, verifyPassword }
