import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import '@fontsource-variable/inter'
import theme from './theme.ts'
import App from './App.tsx'
import { AlertProvider } from './context/AlertContext.tsx'
import { SesionProvider } from './context/SesionContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      {/* Estilos base de MUI para toda la página; enableColorScheme ajusta las barras de scroll y los controles del navegador al modo */}
      <CssBaseline enableColorScheme />
      <AlertProvider>
        {/* La sesión del login; adentro del AlertProvider porque usa los avisos */}
        <SesionProvider>
          {/* basename: todas las rutas viven bajo /demo/ (sale de app.env, ver vite.config.ts) */}
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <App />
          </BrowserRouter>
        </SesionProvider>
      </AlertProvider>
    </ThemeProvider>
  </StrictMode>,
)
