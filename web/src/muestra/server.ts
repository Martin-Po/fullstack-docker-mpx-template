import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { rutasDeSiempre, type Caso } from './casos.ts'

// Hace de server: todos los pedidos de axios terminan acá, y ninguno sale a la red.
// Los servicios y las pantallas de la app no se enteran.

const API = `${import.meta.env.BASE_URL}api`

// Lo que tarda en contestar, en ms: para que se vea la carga, como con un server de verdad
const DEMORA_MS = 300

export const usarServerFalso = (caso: Caso) => {
  const rutas = { ...rutasDeSiempre, ...caso.rutas }

  axios.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const ruta = (config.url ?? '').replace(API, '')
    const id = Number(/\/(\d+)/.exec(ruta)?.[1])
    const pedido = `${(config.method ?? 'get').toUpperCase()} ${ruta.replace(/\/\d+/g, '/:id')}`
    const contestar = rutas[pedido]

    if (contestar === 'nunca') {
      return new Promise(() => undefined)
    }
    await new Promise(resolve => setTimeout(resolve, DEMORA_MS))

    const datos: unknown = typeof config.data === 'string' ? JSON.parse(config.data) : undefined
    const { status = 200, data = '', headers = {} } = contestar
      ? contestar(datos, id)
      : { status: 404, data: { error: `La muestra no sabe contestar ${pedido}: agregalo en casos.ts` } }

    const response = { status, data, headers, config, statusText: '' }
    // Como axios de verdad: de 400 para arriba es un error
    if (status >= 400) {
      throw new AxiosError(`Request failed with status code ${status}`, undefined, config, undefined, response)
    }
    return response
  }
}
