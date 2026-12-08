import { Link as RouterLink, Outlet, Route, Routes } from 'react-router'
import { CircularProgress, Link, Typography } from '@mui/material'
import Notas from './components/Notas.tsx'
import LoginForm from './components/LoginForm.tsx'
import NuevaVersion from './components/NuevaVersion.tsx'
import Usuarios from './components/Usuarios.tsx'
import { HomeStructure } from './components/structures/HomeStructure.tsx'
import { useAlert } from './context/AlertContext.tsx'
import { useSesion } from './context/SesionContext.tsx'
import { AlertBox } from './utils/AlertBox.tsx'

// Las páginas que piden usuario: con login y sin sesión, el formulario para entrar
// reemplaza a la que se pidió. Si no, muestra la página (Outlet).
const ConUsuario = () => {
  const { loginActivo, usuario } = useSesion()
  return loginActivo && !usuario ? <LoginForm /> : <Outlet />
}

const App = () => {
  const { alert, hideAlert } = useAlert()
  const { cargando, usuario } = useSesion()
  const esAdmin = usuario?.rol === 'admin'

  return (
    <HomeStructure>
      {/* Hasta que el server dice si hay sesión no se muestra nada, así el login no aparece de golpe */}
      {cargando ? (
        <CircularProgress aria-label="Cargando" />
      ) : (
        <Routes>
          {/* Las páginas públicas van acá, fuera de ConUsuario: se ven sin entrar aunque haya login.
              Por ejemplo: <Route path="/resultados" element={<Resultados />} />. Su API también
              tiene que ser pública (ver server/src/app.ts). */}
          <Route element={<ConUsuario />}>
            <Route path="/" element={<Notas />} />
            {/* Solo para el admin: para los demás, la ruta no existe */}
            {esAdmin && <Route path="/usuarios" element={<Usuarios />} />}
            <Route
              path="*"
              element={
                <Typography>
                  Página no encontrada.{' '}
                  <Link component={RouterLink} to="/">
                    Volver al inicio
                  </Link>
                </Typography>
              }
            />
          </Route>
        </Routes>
      )}

      {/* key: con cada aviso nuevo, el tiempo para que se cierre arranca de cero */}
      {alert && (
        <AlertBox
          key={alert.id}
          message={alert.message}
          severity={alert.severity}
          duration={alert.duration}
          onClose={hideAlert}
        />
      )}

      {/* El aviso de que hay una versión nueva de la app, después de un deploy */}
      <NuevaVersion />
    </HomeStructure>
  )
}

export default App
