/// <reference types="vitest/config" />
import { URL, fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig(({ mode }) => {
  const shouldEnablePwa = mode !== 'test'

  return {
    build:
      mode === 'test'
        ? {
            minify: false,
            sourcemap: true,
          }
        : {
            rollupOptions: {
              output: {
                manualChunks(id) {
                  if (!id.includes('node_modules')) {
                    return
                  }

                  if (id.includes('lucide-react')) {
                    return 'vendor-icons'
                  }

                  if (id.includes('@radix-ui')) {
                    return 'vendor-radix'
                  }

                  if (id.includes('/jsqr/')) {
                    return 'vendor-qr'
                  }

                  return 'vendor-core'
                },
              },
            },
          },
    plugins: [
      react(),
      tailwindcss(),
      ...(shouldEnablePwa
        ? [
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
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@/contracts': fileURLToPath(new URL('./contracts', import.meta.url)),
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
      dedupe: ['react', 'react-dom'],
    },
    server: {
      allowedHosts: ['host.docker.internal'],
      port: 5173,
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/unit/setup.ts'],
    },
  }
})
