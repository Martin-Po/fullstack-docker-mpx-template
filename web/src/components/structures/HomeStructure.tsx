import type { ReactNode } from 'react'
import { AppBar, Box, Container, IconButton, Toolbar, Tooltip, Typography } from '@mui/material'
import LogoutIcon from '@mui/icons-material/Logout'
import ColorModeSelect from '../ColorModeSelect.tsx'
import { useSesion } from '../../context/SesionContext.tsx'

// Estructura común de todas las páginas: la barra de arriba y el contenido centrado
export const HomeStructure = ({ children }: { children: ReactNode }) => {
  const { usuario, salir } = useSesion()

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="static">
        <Toolbar>
          {/* El nombre que se ve; el de la pestaña está en index.html */}
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Demo
          </Typography>

          {/* Con sesión: quién entró y el botón para salir. En el celular, solo el botón. */}
          {usuario && (
            <>
              <Typography variant="body2" sx={{ mr: 1, display: { xs: 'none', sm: 'block' } }}>
                {usuario.nombre}
              </Typography>
              <Tooltip title="Salir">
                <IconButton color="inherit" onClick={salir}>
                  <LogoutIcon />
                </IconButton>
              </Tooltip>
            </>
          )}
          <ColorModeSelect />
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: { xs: 3, sm: 4 } }}>
        {children}
      </Container>
    </Box>
  )
}
