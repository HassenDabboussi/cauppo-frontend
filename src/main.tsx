import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { AppProviders } from './app/providers'
import { frontendAuthConfig } from './lib/auth-config'
import './styles/globals.css'

const rootElement = document.getElementById('root')

void frontendAuthConfig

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
