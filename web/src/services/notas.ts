import axios from 'axios'

// La API vive bajo la misma ruta que el front: /demo/api/notas.
// BASE_URL lo pone Vite a partir de app.env, así que no hay URLs fijas.
const baseUrl = `${import.meta.env.BASE_URL}api/notas`

// Lo que devuelve la API (ver server/src/models/notas.ts). Las fechas llegan como texto ISO.
export interface Nota {
  id: number
  titulo: string
  contenido: string
  importante: boolean
  fecha_alta: string
  fecha_modificacion: string | null
}

export type NotaInput = Pick<Nota, 'titulo' | 'contenido' | 'importante'>

const getAll = async () => {
  const response = await axios.get<Nota[]>(baseUrl)
  return response.data
}

const create = async (nota: NotaInput) => {
  const response = await axios.post<Nota>(baseUrl, nota)
  return response.data
}

const update = async (id: number, nota: NotaInput) => {
  const response = await axios.put<Nota>(`${baseUrl}/${id}`, nota)
  return response.data
}

const remove = async (id: number) => {
  await axios.delete(`${baseUrl}/${id}`)
}

export default { getAll, create, update, remove }
