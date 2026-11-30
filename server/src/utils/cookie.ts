import type { Request, Response } from 'express'
import config from './config.ts'
import { DURACION_MS } from '../models/sesiones.ts'

// La cookie de la sesión. Lleva solo un código al azar: quién es el usuario lo sabe
// el server, buscándolo en la base.
const NOMBRE = 'sesion'

// Si se entró por https. Detrás de Nginx el pedido llega por http; Funnel avisa con
// X-Forwarded-Proto. Si alguien lo falsificara, solo lograría que su navegador
// rechace la cookie.
const esHttps = (request: Request) =>
  request.secure || request.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https'

const opciones = (request: Request) => ({
  // El JavaScript de la página no la puede leer: un script malicioso no se la lleva
  httpOnly: true,
  // Otro sitio no la puede usar para hacer pedidos en tu nombre
  sameSite: 'strict' as const,
  // Solo para esta app: todas las apps comparten la dirección de la Pi
  path: `${config.BASE_PATH}/`,
  // Solo viaja cifrada si se entró por https. En casa se entra por http y ahí no se puede pedir.
  secure: esHttps(request),
})

// Devuelve el código de la cookie, o undefined si el pedido no la trae
const leer = (request: Request): string | undefined => {
  const header = request.get('cookie')
  if (!header) {
    return undefined
  }
  for (const parte of header.split(';')) {
    const [nombre, ...valor] = parte.trim().split('=')
    if (nombre === NOMBRE) {
      try {
        return decodeURIComponent(valor.join('='))
      } catch {
        // Una cookie mal formada cuenta como que no hay
        return undefined
      }
    }
  }
  return undefined
}

// Guarda la cookie en el navegador, o la renueva: vence a los 7 días sin uso
const poner = (request: Request, response: Response, token: string) => {
  response.cookie(NOMBRE, token, { ...opciones(request), maxAge: DURACION_MS })
}

// Le dice al navegador que la borre
const borrar = (request: Request, response: Response) => {
  response.clearCookie(NOMBRE, opciones(request))
}

export default { leer, poner, borrar }
