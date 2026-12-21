import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Con muchos archivos de tests a la vez, la primera pantalla de cada uno puede tardar más que
// el segundo que espera Testing Library (findBy..., waitFor), y el test falla por tiempo
configure({ asyncUtilTimeout: 3000 })

afterEach(() => {
  // Sin los globals de Vitest, Testing Library no desmonta sola lo que dibujó cada test
  cleanup()
  vi.resetAllMocks()
})
