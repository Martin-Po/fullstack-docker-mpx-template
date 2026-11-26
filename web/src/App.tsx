import { Link as RouterLink, Route, Routes } from 'react-router'
import { Link, Typography } from '@mui/material'
import Notas from './components/Notas.tsx'
import { HomeStructure } from './components/structures/HomeStructure.tsx'
import { useAlert } from './context/AlertContext.tsx'
import { AlertBox } from './utils/AlertBox.tsx'

const App = () => {
  const { alert, hideAlert } = useAlert()

  return (
    <HomeStructure>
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
