import { useState } from 'react'
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness'

const MODOS = [
  { value: 'light', label: 'Claro', Icon: LightModeIcon },
  { value: 'dark', label: 'Oscuro', Icon: DarkModeIcon },
  { value: 'system', label: 'Sistema', Icon: SettingsBrightnessIcon },
] as const

// Botón para elegir el modo de color: claro, oscuro o el del sistema operativo.
// MUI guarda la elección en el navegador y la aplica al volver a entrar.
const ColorModeSelect = () => {
  const { mode, setMode } = useColorScheme()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  const actual = MODOS.find(modo => modo.value === mode) ?? MODOS[2]

  return (
    <>
      <Tooltip title="Modo de color">
        <IconButton color="inherit" onClick={event => setAnchor(event.currentTarget)}>
          <actual.Icon />
        </IconButton>
      </Tooltip>

      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        {MODOS.map(({ value, label, Icon }) => (
          <MenuItem
            key={value}
            selected={value === mode}
            onClick={() => {
              setMode(value)
              setAnchor(null)
            }}
          >
            <ListItemIcon>
              <Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export default ColorModeSelect
