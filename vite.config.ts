/// <reference types="vitest/config" />

import { URL, fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico'],
      manifest: {
        name: 'Cauppo',
        short_name: 'Cauppo',
        description: 'QR-based restaurant ordering',
        theme_color: '#6B7B3C',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/health$/],
      },
    }),
  ],
  resolve: {
    alias: {
      '@/contracts': fileURLToPath(new URL('./contracts', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    allowedHosts: ['host.docker.internal'],
    port: 5173,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.{test,spec,contract}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    setupFiles: ['./tests/unit/setup.ts'],
  },
})
