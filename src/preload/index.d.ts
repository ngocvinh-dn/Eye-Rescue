import type { EyeRescueApi } from '@shared/types'

declare global {
  interface Window {
    eyeRescue: EyeRescueApi
  }
}

export {}
