import axios from 'axios'

// Entrar, salir y preguntar quién entró (ver server/src/controllers/login.ts).
// La sesión viaja en una cookie que maneja el navegador: acá no se guarda nada.
const baseUrl = `${import.meta.env.BASE_URL}api`

export interface Usuario {
  username: string
  nombre: string
  apellido: string
  rol: 'admin' | 'usuario'
}

// login: si la app usa login (LOGIN en app.env). usuario: null si todavía no entró.
export interface EstadoSesion {
  login: boolean
  usuario: Usuario | null
}

const getEstado = async () => {
  const response = await axios.get<EstadoSesion>(`${baseUrl}/sesion`)
  return response.data
}

// Si el usuario o la contraseña no coinciden, axios tira un error con status 401;
// si hubo demasiados intentos, 429 (ver LoginForm)
const login = async (username: string, password: string) => {
  const response = await axios.post<Usuario>(`${baseUrl}/login`, { username, password })
  return response.data
}

const logout = async () => {
  await axios.post(`${baseUrl}/logout`)
}

// Cambia la contraseña propia. Si la actual no coincide, axios tira un error con status 400;
// si hubo demasiados intentos, 429 (ver CambiarClaveDialog)
const cambiarClave = async (actual: string, nueva: string) => {
  await axios.post(`${baseUrl}/clave`, { actual, nueva })
}

export default { getEstado, login, logout, cambiarClave }
