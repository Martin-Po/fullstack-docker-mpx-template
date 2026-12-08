import { useState, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { AppBar, Box, Button, Container, ListItemIcon, Menu, MenuItem, Toolbar, Typography } from '@mui/material'
import AccountCircleIcon from '@mui/icons-material/AccountCircle'
import GroupIcon from '@mui/icons-material/Group'
import KeyIcon from '@mui/icons-material/Key'
import LogoutIcon from '@mui/icons-material/Logout'
import ColorModeSelect from '../ColorModeSelect.tsx'
import CambiarClaveDialog from '../CambiarClaveDialog.tsx'
import { useSesion } from '../../context/SesionContext.tsx'

// Estructura común de todas las páginas: la barra de arriba y el contenido centrado
export const HomeStructure = ({ children }: { children: ReactNode }) => {
  const { usuario, salir } = useSesion()
  // El menú de la cuenta (los usuarios para el admin, cambiar contraseña y salir) se abre desde el nombre
  const [anclaCuenta, setAnclaCuenta] = useState<HTMLElement | null>(null)
  const [cambiandoClave, setCambiandoClave] = useState(false)

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="static">
        <Toolbar>
          {/* El nombre que se ve, con un link al inicio; el de la pestaña está en index.html.
              Sin esto, desde una página sin menú solo se vuelve con el botón Atrás. */}
          <Typography
            variant="h6"
            component={RouterLink}
            to="/"
            sx={{ flexGrow: 1, color: 'inherit', textDecoration: 'none' }}
          >
            Demo
          </Typography>

          {/* Con sesión: el nombre abre el menú de la cuenta. En el celular, solo el ícono. */}
          {usuario && (
            <>
              <Button
                color="inherit"
                aria-label="Cuenta"
                startIcon={<AccountCircleIcon />}
                onClick={event => setAnclaCuenta(event.currentTarget)}
                sx={{ textTransform: 'none', minWidth: 0 }}
              >
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  {usuario.nombre}
                </Box>
              </Button>
              <Menu anchorEl={anclaCuenta} open={anclaCuenta !== null} onClose={() => setAnclaCuenta(null)}>
                {/* La pantalla de usuarios, solo para el admin */}
                {usuario.rol === 'admin' && (
                  <MenuItem component={RouterLink} to="/usuarios" onClick={() => setAnclaCuenta(null)}>
                    <ListItemIcon>
                      <GroupIcon fontSize="small" />
                    </ListItemIcon>
                    Usuarios
                  </MenuItem>
                )}
                <MenuItem
                  onClick={() => {
                    setAnclaCuenta(null)
                    setCambiandoClave(true)
                  }}
                >
                  <ListItemIcon>
                    <KeyIcon fontSize="small" />
                  </ListItemIcon>
                  Cambiar contraseña
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    setAnclaCuenta(null)
                    void salir()
                  }}
                >
                  <ListItemIcon>
                    <LogoutIcon fontSize="small" />
                  </ListItemIcon>
                  Salir
                </MenuItem>
              </Menu>
            </>
          )}
          <ColorModeSelect />
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: { xs: 3, sm: 4 } }}>
        {children}
      </Container>

      {cambiandoClave && <CambiarClaveDialog onCerrar={() => setCambiandoClave(false)} />}
    </Box>
  )
}
