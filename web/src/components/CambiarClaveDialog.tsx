import { useState, type SubmitEvent } from 'react'
import axios from 'axios'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material'
import sesionService from '../services/sesion.ts'
import { useAlert } from '../context/AlertContext.tsx'

// La misma regla que el server (ver passwordSchema en server/src/utils/password.ts)
const MINIMO = 8

// Con demasiados intentos fallidos, el server responde 429 y cuántos segundos hay que esperar.
// Para cualquier otro error devuelve undefined y se muestra lo que mandó el server.
const mensajeDeEspera = (error: unknown): string | undefined => {
  if (!axios.isAxiosError<{ retryAfter?: number }>(error) || error.response?.status !== 429) {
    return undefined
  }
  const minutos = Math.max(1, Math.ceil((error.response.data?.retryAfter ?? 900) / 60))
  return `Demasiados intentos fallidos. Probá de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`
}

// Cambiar la propia contraseña: la actual y la nueva dos veces
const CambiarClaveDialog = ({ onCerrar }: { onCerrar: () => void }) => {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { showAlert } = useAlert()

  const corta = nueva.length > 0 && nueva.length < MINIMO
  const distintas = repetida.length > 0 && repetida !== nueva

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setGuardando(true)
    try {
      await sesionService.cambiarClave(actual, nueva)
      showAlert({ message: 'Contraseña cambiada', severity: 'success' })
      onCerrar()
    } catch (error) {
      const espera = mensajeDeEspera(error)
      showAlert(espera ? { message: espera, severity: 'error' } : { error })
      setGuardando(false)
    }
  }

  return (
    <Dialog open onClose={onCerrar} fullWidth maxWidth="xs">
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>Cambiar contraseña</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Contraseña actual"
              type="password"
              value={actual}
              onChange={event => setActual(event.target.value)}
              autoComplete="current-password"
              required
              autoFocus
            />
            <TextField
              label="Contraseña nueva"
              type="password"
              value={nueva}
              onChange={event => setNueva(event.target.value)}
              autoComplete="new-password"
              required
              error={corta}
              helperText={`Al menos ${MINIMO} caracteres`}
            />
            <TextField
              label="Repetí la nueva"
              type="password"
              value={repetida}
              onChange={event => setRepetida(event.target.value)}
              autoComplete="new-password"
              required
              error={distintas}
              helperText={distintas ? 'No coincide con la nueva' : ' '}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onCerrar}>Cancelar</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={guardando || nueva.length < MINIMO || repetida !== nueva || actual === ''}
          >
            Cambiar
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}

export default CambiarClaveDialog
