import { Link as RouterLink, Route, Routes } from 'react-router'
import { CircularProgress, Link, Typography } from '@mui/material'
import Notas from './components/Notas.tsx'
import LoginForm from './components/LoginForm.tsx'
import { HomeStructure } from './components/structures/HomeStructure.tsx'
import { useAlert } from './context/AlertContext.tsx'
import { useSesion } from './context/SesionContext.tsx'
import { AlertBox } from './utils/AlertBox.tsx'

const App = () => {
  const { alert, hideAlert } = useAlert()
  const { cargando, loginActivo, usuario } = useSesion()

  return (
    <HomeStructure>
      {/* Hasta que el server dice si hay sesión no se muestra nada, así el login no aparece de golpe.
          Con login y sin sesión, el formulario reemplaza a todas las páginas. */}
      {cargando ? (
        <CircularProgress aria-label="Cargando" />
      ) : loginActivo && !usuario ? (
        <LoginForm />
      ) : (
        <Routes>
          <Route path="/" element={<Notas />} />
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
    </HomeStructure>
  )
}

export default App
