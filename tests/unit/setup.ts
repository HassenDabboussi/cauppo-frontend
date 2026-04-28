import '@testing-library/jest-dom/vitest'

Object.assign(import.meta.env, {
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV ?? 'test',
  VITE_PUBLIC_APP_URL: import.meta.env.VITE_PUBLIC_APP_URL ?? 'http://localhost:5173',
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080',
  VITE_AUTH_BASE_URL: import.meta.env.VITE_AUTH_BASE_URL ?? 'http://localhost:8081',
  VITE_WS_URL: import.meta.env.VITE_WS_URL ?? 'ws://localhost:8084/v1/ws',
  VITE_ANALYTICS_WS_URL:
    import.meta.env.VITE_ANALYTICS_WS_URL ?? 'ws://localhost:8083/v1/manager/analytics/live',
  VITE_ZITADEL_CLIENT_ID: import.meta.env.VITE_ZITADEL_CLIENT_ID ?? '123456',
  VITE_ZITADEL_PROJECT_ID: import.meta.env.VITE_ZITADEL_PROJECT_ID ?? '123456',
  VITE_ZITADEL_AUDIENCE: import.meta.env.VITE_ZITADEL_AUDIENCE ?? '123456',
  VITE_ZITADEL_AUDIENCE_SCOPE:
    import.meta.env.VITE_ZITADEL_AUDIENCE_SCOPE ??
    'urn:zitadel:iam:org:project:id:123456:aud',
})

class ResizeObserverMock {
  observe() {}

  unobserve() {}

  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverMock as typeof ResizeObserver
}
