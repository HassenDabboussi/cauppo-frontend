import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { AppProviders } from './app/providers'
import { frontendAuthConfig } from './lib/auth-config'
import './styles/globals.css'

const rootElement = document.getElementById('root')
const localServiceWorkerCleanupKey = 'cauppo.local-service-worker-cleanup.attempts'

const isLocalhostHost = (hostname: string) =>
  hostname === 'localhost' || hostname.endsWith('.localhost')

async function cleanupLocalServiceWorkers() {
  if (!isLocalhostHost(window.location.hostname) || !('serviceWorker' in navigator)) {
    return false
  }

  const registrations = await navigator.serviceWorker.getRegistrations()
  const hasActiveServiceWorker =
    registrations.length > 0 || Boolean(navigator.serviceWorker.controller)

  if (!hasActiveServiceWorker) {
    window.sessionStorage.removeItem(localServiceWorkerCleanupKey)
    return false
  }

  await Promise.all(registrations.map((registration) => registration.unregister()))

  if ('caches' in window) {
    const cacheNames = await window.caches.keys()
    await Promise.all(cacheNames.map((cacheName) => window.caches.delete(cacheName)))
  }

  const cleanupAttempts = Number(window.sessionStorage.getItem(localServiceWorkerCleanupKey) ?? '0')

  if (cleanupAttempts >= 2) {
    return false
  }

  window.sessionStorage.setItem(localServiceWorkerCleanupKey, String(cleanupAttempts + 1))
  window.location.reload()

  return true
}

async function bootstrap() {
  if (await cleanupLocalServiceWorkers()) {
    return
  }

  if (!rootElement) {
    throw new Error('Root element #root was not found')
  }

  createRoot(rootElement).render(
    <StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </StrictMode>,
  )
}

void frontendAuthConfig

void bootstrap()
