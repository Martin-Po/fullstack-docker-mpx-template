import type { Nota } from '../services/notas.ts'
import type { Usuario } from '../services/sesion.ts'

// Los casos de la página de muestra, con datos inventados. El server falso (server.ts)
// contesta lo de siempre; cada caso dice solo en qué cambia.
//
// Esta página se publica con el repo: nunca pongas acá datos reales.

export interface Respuesta {
  status?: number // Si no está, 200
  data?: unknown
  headers?: Record<string, string>
}

// Qué contesta a cada pedido. Los números de la ruta van como :id, por ejemplo 'PUT /notas/:id'.
// Con 'nunca', el pedido queda esperando para siempre.
export type Rutas = Record<string, ((datos: unknown, id: number) => Respuesta) | 'nunca'>

export interface Caso {
  clave: string // Va en la dirección: muestra.html?caso=vacia
  titulo: string
  ayuda: string // Qué mirar o qué tocar
  pagina?: string // Si no está, el inicio
  rutas?: Rutas
}

const usuario: Usuario = { username: 'ana', nombre: 'Ana', apellido: 'Prueba', rol: 'admin' }

const nota = (id: number, titulo: string, contenido = '', importante = false): Nota => ({
  id,
  titulo,
  contenido,
  importante,
  fecha_alta: new Date(2026, 0, id, 10, 30).toISOString(),
  fecha_modificacion: null,
})

const muchas = Array.from({ length: 40 }, (_, i) => nota(40 - i, `Nota número ${40 - i}`, 'Una línea de texto.'))
const larga = nota(
  41,
  'Un título larguísimo, de los que nadie escribe hasta que alguien lo escribe y rompe la tarjeta',
  `${'Un párrafo que sigue y sigue. '.repeat(12)}\n\nhttps://ejemplo.com/${'una-direccion-sin-espacios-'.repeat(6)}`,
)

// El server de siempre: las notas viven en memoria, así que agregar, marcar y borrar andan.
// Al recargar la muestra, vuelven a ser estas.
let notas = [
  nota(3, 'Comprar pan', 'Integral, si hay.', true),
  nota(2, 'Llamar al electricista'),
  nota(1, 'Ideas para el fin de semana', 'Cine\nAsado\nNada'),
]
export const rutasDeSiempre: Rutas = {
  'GET /sesion': () => ({ data: { login: true, usuario } }),
  'POST /login': () => ({ data: usuario }),
  'POST /logout': () => ({ status: 204 }),
  'GET /health': () => ({ data: { status: 'ok' } }),
  'GET /notas': () => ({ data: notas }),
  'POST /notas': datos => {
    const creada = { ...nota(notas.length + 1, ''), ...(datos as Partial<Nota>), id: Date.now() }
    notas = [creada, ...notas]
    return { status: 201, data: creada }
  },
  'PUT /notas/:id': (datos, id) => {
    notas = notas.map(una => (una.id === id ? { ...una, ...(datos as Partial<Nota>) } : una))
    return { data: notas.find(una => una.id === id) }
  },
  'DELETE /notas/:id': (_datos, id) => {
    notas = notas.filter(una => una.id !== id)
    return { status: 204 }
  },
}

const falla = () => ({ status: 500, data: { error: 'Something went wrong in the server' } })

export const casos: Caso[] = [
  {
    clave: 'normal',
    titulo: 'Con notas',
    ayuda: 'Lo de todos los días. Agregar, marcar y borrar funcionan.',
  },
  {
    clave: 'vacia',
    titulo: 'Sin notas',
    ayuda: 'Lo que ve el que recién empieza.',
    rutas: { 'GET /notas': () => ({ data: [] }) },
  },
  {
    clave: 'cargando',
    titulo: 'Cargando',
    ayuda: 'El server no contesta nunca: así se ve la espera.',
    rutas: { 'GET /notas': 'nunca' },
  },
  {
    clave: 'muchas',
    titulo: 'Muchas y largas',
    ayuda: 'Textos largos y 40 notas: nada se tiene que salir de la pantalla.',
    rutas: { 'GET /notas': () => ({ data: [larga, ...muchas] }) },
  },
  {
    clave: 'error',
    titulo: 'Error al cargar',
    ayuda: 'El server falla al pedir las notas.',
    rutas: { 'GET /notas': falla },
  },
  {
    clave: 'no-guarda',
    titulo: 'Error al guardar',
    ayuda: 'Agregá una nota: el server falla y lo escrito no se pierde.',
    rutas: { 'POST /notas': falla },
  },
  {
    clave: 'login',
    titulo: 'Sin entrar',
    ayuda: 'La primera pantalla. Con cualquier usuario y contraseña, los rechaza.',
    rutas: {
      'GET /sesion': () => ({ data: { login: true, usuario: null } }),
      'POST /login': () => ({ status: 401, data: { error: 'invalid username or password' } }),
    },
  },
  {
    clave: 'vencida',
    titulo: 'Sesión vencida',
    ayuda: 'Tocá la estrella de una nota: la sesión ya venció y vuelve al login.',
    rutas: { 'PUT /notas/:id': () => ({ status: 401, data: { error: 'login required' } }) },
  },
  {
    clave: 'version',
    titulo: 'Versión nueva',
    ayuda: 'El aviso que aparece abajo después de un deploy.',
    rutas: {
      'GET /sesion': () => ({ data: { login: true, usuario }, headers: { 'x-version': 'vieja' } }),
      'GET /notas': () => ({ data: notas, headers: { 'x-version': 'nueva' } }),
    },
  },
]
