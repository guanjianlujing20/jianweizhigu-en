/// <reference types="vite/client" />

interface Window {
  pendo?: {
    initialize?: (options: { visitor?: { id?: string } }) => void
  }
}
