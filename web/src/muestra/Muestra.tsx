import { useState } from 'react'
import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { casos } from './casos.ts'

// La barra con los casos y, abajo, la app de verdad en un iframe. Va en un iframe para que
// en «Celular» tenga el ancho de un celular y se acomode como en uno.

const Muestra = () => {
  const [caso, setCaso] = useState(casos[0]!)
  const [donde, setDonde] = useState<'pc' | 'celular'>('pc')
  // Cuántas veces se tocó un caso: tocar el mismo lo empieza de nuevo
  const [vez, setVez] = useState(0)

  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Stack spacing={1} sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {casos.map(uno => (
            <Button
              key={uno.clave}
              size="small"
              variant={uno === caso ? 'contained' : 'outlined'}
              onClick={() => {
                setCaso(uno)
                setVez(vez + 1)
              }}
            >
              {uno.titulo}
            </Button>
          ))}
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="Dónde se ve"
            value={donde}
            onChange={(_event, nuevo: 'pc' | 'celular' | null) => nuevo && setDonde(nuevo)}
            // En un celular de verdad no hace falta elegir
            sx={{ ml: 'auto', display: { xs: 'none', sm: 'inline-flex' } }}
          >
            <ToggleButton value="pc">PC</ToggleButton>
            <ToggleButton value="celular">Celular</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {caso.ayuda}
        </Typography>
      </Stack>

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'center', bgcolor: 'action.hover' }}>
        <Box
          component="iframe"
          key={vez}
          title={`La app: ${caso.titulo}`}
          src={`?caso=${caso.clave}`}
          sx={{ border: 0, height: '100%', width: donde === 'celular' ? 390 : '100%', maxWidth: '100%' }}
        />
      </Box>
    </Box>
  )
}

export default Muestra
