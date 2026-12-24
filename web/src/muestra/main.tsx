import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import '@fontsource-variable/inter'
import theme from '../theme.ts'
import App from '../App.tsx'
import { AlertProvider } from '../context/AlertContext.tsx'
import { SesionProvider } from '../context/SesionContext.tsx'
import { casos } from './casos.ts'
import Muestra from './Muestra.tsx'
import { usarServerFalso } from './server.ts'

// La página de muestra: la app de verdad, con datos inventados y sin server, para ver
// cada pantalla en los casos difíciles de provocar. Solo en desarrollo, con npm run dev, en
// /demo/muestra.html: el build arma únicamente index.html.
//
// Sin nada en la dirección muestra los botones; con ?caso=vacia, la app en ese caso.

const clave = new URLSearchParams(window.location.search).get('caso')
const caso = casos.find(uno => uno.clave === clave)
if (caso) {
  usarServerFalso(caso)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      {caso ? (
        <AlertProvider>
          <SesionProvider>
            {/* En memoria: la dirección del navegador es la de la muestra, no la de la app */}
            <MemoryRouter initialEntries={[caso.pagina ?? '/']}>
              <App />
            </MemoryRouter>
          </SesionProvider>
        </AlertProvider>
      ) : (
        <Muestra />
      )}
    </ThemeProvider>
  </StrictMode>,
)
