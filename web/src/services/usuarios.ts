import axios from 'axios'
import type { Usuario } from './sesion.ts'

// Los usuarios de la app, para el admin (ver server/src/controllers/usuarios.ts)
const baseUrl = `${import.meta.env.BASE_URL}api/usuarios`

// Lo que devuelve la API (ver server/src/models/usuarios.ts). Las fechas llegan como texto ISO.
export interface UsuarioDeLista extends Usuario {
  id: number
  fecha_alta: string
  // null: activo
  fecha_baja: string | null
}

export interface NuevoUsuario extends Usuario {
  password: string
}

const getAll = async () => {
  const response = await axios.get<UsuarioDeLista[]>(baseUrl)
  return response.data
}

// Si el usuario ya existe, axios tira un error con status 409
const crear = async (usuario: NuevoUsuario) => {
  const response = await axios.post<UsuarioDeLista>(baseUrl, usuario)
  return response.data
}

// Una contraseña nueva para otro usuario: se le cierran las sesiones abiertas
const cambiarClave = async (username: string, password: string) => {
  await axios.put(`${baseUrl}/${encodeURIComponent(username)}/clave`, { password })
}

// baja: true para darlo de baja, false para darlo de alta
const cambiarBaja = async (username: string, baja: boolean) => {
  const response = await axios.put<UsuarioDeLista>(`${baseUrl}/${encodeURIComponent(username)}/baja`, { baja })
  return response.data
}

export default { getAll, crear, cambiarClave, cambiarBaja }
