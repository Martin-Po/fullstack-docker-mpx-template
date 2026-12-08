import { useCallback, useEffect, useState, type SubmitEvent } from 'react'
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import usuariosService, { type UsuarioDeLista } from '../services/usuarios.ts'
import { useAlert } from '../context/AlertContext.tsx'
import { useSesion } from '../context/SesionContext.tsx'

// La misma regla que el server (ver passwordSchema en server/src/utils/password.ts)
const MINIMO = 8

const formatFecha = (fecha: string) => new Date(fecha).toLocaleDateString('es-AR')

// La contraseña que escribe el admin para pasársela al usuario: se ve mientras se
// escribe, para poder dictarla o copiarla sin errores
const CampoClave = ({ valor, onCambio, label }: { valor: string; onCambio: (valor: string) => void; label: string }) => (
  <TextField
    label={label}
    value={valor}
    onChange={event => onCambio(event.target.value)}
    required
    autoComplete="off"
    error={valor.length > 0 && valor.length < MINIMO}
    helperText={`Al menos ${MINIMO} caracteres. Se la pasás vos, y la puede cambiar desde el menú de su cuenta.`}
    slotProps={{ htmlInput: { spellCheck: false } }}
  />
)

const CrearUsuarioDialog = ({ onCerrar, onCreado }: { onCerrar: () => void; onCreado: () => Promise<void> }) => {
  const [username, setUsername] = useState('')
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [admin, setAdmin] = useState(false)
  const [password, setPassword] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { showAlert } = useAlert()

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setGuardando(true)
    try {
      const usuario = await usuariosService.crear({ username, nombre, apellido, rol: admin ? 'admin' : 'usuario', password })
      showAlert({ message: `Usuario ${usuario.username} creado`, severity: 'success' })
      await onCreado()
      onCerrar()
    } catch (error) {
      showAlert({ error })
      setGuardando(false)
    }
  }

  return (
    <Dialog open onClose={onCerrar} fullWidth maxWidth="xs">
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>Crear usuario</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Usuario"
              value={username}
              onChange={event => setUsername(event.target.value)}
              required
              autoFocus
              autoComplete="off"
              helperText="Con el que entra: letras sin acento, números, punto o guion"
              slotProps={{ htmlInput: { autoCapitalize: 'none', spellCheck: false } }}
            />
            <TextField label="Nombre" value={nombre} onChange={event => setNombre(event.target.value)} required />
            <TextField label="Apellido" value={apellido} onChange={event => setApellido(event.target.value)} />
            <CampoClave label="Contraseña" valor={password} onCambio={setPassword} />
            <FormControlLabel
              control={<Checkbox checked={admin} onChange={event => setAdmin(event.target.checked)} />}
              label="Admin (puede manejar los usuarios)"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onCerrar}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={guardando || password.length < MINIMO}>
            Crear
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}

// Para el que se olvidó la suya: se le cierran las sesiones y entra con la nueva
const NuevaClaveDialog = ({ usuario, onCerrar }: { usuario: UsuarioDeLista; onCerrar: () => void }) => {
  const [password, setPassword] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { showAlert } = useAlert()

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setGuardando(true)
    try {
      await usuariosService.cambiarClave(usuario.username, password)
      showAlert({ message: `Contraseña de ${usuario.username} cambiada`, severity: 'success' })
      onCerrar()
    } catch (error) {
      showAlert({ error })
      setGuardando(false)
    }
  }

  return (
    <Dialog open onClose={onCerrar} fullWidth maxWidth="xs">
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>Contraseña nueva para {usuario.username}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">Si tiene la app abierta, va a tener que volver a entrar.</Typography>
            <CampoClave label="Contraseña nueva" valor={password} onCambio={setPassword} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onCerrar}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={guardando || password.length < MINIMO}>
            Cambiar
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}

// Los usuarios de la app: crear, contraseña nueva y baja o alta, lo mismo que el comando
// usuarios. Solo para el admin: App.tsx no tiene la ruta para los demás, y el server
// tampoco les responde.
const Usuarios = () => {
  const { usuario: yo } = useSesion()
  const { showAlert } = useAlert()
  const [usuarios, setUsuarios] = useState<UsuarioDeLista[]>([])
  const [cargando, setCargando] = useState(true)
  const [creando, setCreando] = useState(false)
  const [cambiandoClave, setCambiandoClave] = useState<UsuarioDeLista | null>(null)

  // useCallback: la usa el useEffect de abajo, y la vuelven a llamar crear y la baja
  const cargar = useCallback(
    () =>
      usuariosService
        .getAll()
        .then(setUsuarios)
        .catch(error => showAlert({ error }))
        .finally(() => setCargando(false)),
    [showAlert],
  )

  useEffect(() => {
    void cargar()
  }, [cargar])

  const cambiarBaja = async (usuario: UsuarioDeLista) => {
    const baja = usuario.fecha_baja === null
    if (baja && !window.confirm(`¿Dar de baja a ${usuario.username}? No va a poder entrar hasta que lo des de alta.`)) {
      return
    }
    try {
      await usuariosService.cambiarBaja(usuario.username, baja)
      await cargar()
    } catch (error) {
      showAlert({ error })
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" component="h1">
          Usuarios
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreando(true)}>
          Crear usuario
        </Button>
      </Stack>

      {cargando ? (
        <CircularProgress aria-label="Cargando usuarios" />
      ) : (
        <Table size="small" aria-label="Usuarios">
          <TableHead>
            <TableRow>
              <TableCell>Usuario</TableCell>
              <TableCell>Nombre</TableCell>
              <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Alta</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {usuarios.map(usuario => {
              const soyYo = usuario.username === yo?.username
              return (
                <TableRow key={usuario.id} sx={{ opacity: usuario.fecha_baja ? 0.6 : 1 }}>
                  <TableCell>
                    {usuario.username}
                    {usuario.rol === 'admin' && <Chip size="small" label="admin" sx={{ ml: 1 }} />}
                    {usuario.fecha_baja && <Chip size="small" label="de baja" sx={{ ml: 1 }} />}
                  </TableCell>
                  <TableCell>{`${usuario.nombre} ${usuario.apellido}`.trim()}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{formatFecha(usuario.fecha_alta)}</TableCell>
                  <TableCell align="right">
                    {/* La contraseña propia se cambia desde el menú de la cuenta, y uno no se da de baja a sí mismo */}
                    {!soyYo && (
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'flex-end' }}>
                        <Button size="small" onClick={() => setCambiandoClave(usuario)}>
                          Contraseña nueva
                        </Button>
                        <Button size="small" color={usuario.fecha_baja ? 'primary' : 'warning'} onClick={() => cambiarBaja(usuario)}>
                          {usuario.fecha_baja ? 'Dar de alta' : 'Dar de baja'}
                        </Button>
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}

      {creando && <CrearUsuarioDialog onCerrar={() => setCreando(false)} onCreado={cargar} />}
      {cambiandoClave && <NuevaClaveDialog usuario={cambiandoClave} onCerrar={() => setCambiandoClave(null)} />}
    </Stack>
  )
}

export default Usuarios
