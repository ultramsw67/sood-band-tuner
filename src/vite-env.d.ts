/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface AmbientLightReading {
  illuminance: number
  start: () => void
  stop: () => void
  onreading: (() => void) | null
}

interface Window {
  AmbientLightSensor?: new () => AmbientLightReading
  webkitAudioContext?: typeof AudioContext
}

declare const __APP_VERSION__: string
