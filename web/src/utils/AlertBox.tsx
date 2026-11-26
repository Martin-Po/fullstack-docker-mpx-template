import { Alert, Snackbar, type AlertColor } from '@mui/material'

interface Props {
  message: string
  severity: AlertColor
  duration: number
  onClose: () => void
}

// Aviso flotante abajo al centro (arriba taparía los botones de la barra).
// Se cierra solo pasado `duration` (con el mouse encima, el tiempo se pausa) o con la cruz.
export const AlertBox = ({ message, severity, duration, onClose }: Props) => {
  return (
    <Snackbar
      open
      autoHideDuration={duration}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      onClose={(_event, reason) => {
        // Un clic en otra parte de la página no lo cierra
        if (reason !== 'clickaway') {
          onClose()
        }
      }}
    >
      <Alert severity={severity} variant="filled" onClose={onClose} sx={{ width: '100%' }}>
        {message}
      </Alert>
    </Snackbar>
  )
}
