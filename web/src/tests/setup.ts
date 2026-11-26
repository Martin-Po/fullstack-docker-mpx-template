import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  // Sin los globals de Vitest, Testing Library no desmonta sola lo que dibujó cada test
  cleanup()
  vi.resetAllMocks()
})
