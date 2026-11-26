import type { ReactNode } from 'react'
import { AppBar, Box, Container, Toolbar, Typography } from '@mui/material'
import ColorModeSelect from '../ColorModeSelect.tsx'

// Estructura común de todas las páginas: la barra de arriba y el contenido centrado
export const HomeStructure = ({ children }: { children: ReactNode }) => {
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="static">
        <Toolbar>
          {/* El nombre que se ve; el de la pestaña está en index.html */}
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Demo
          </Typography>
          <ColorModeSelect />
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: { xs: 3, sm: 4 } }}>
        {children}
      </Container>
    </Box>
  )
}
