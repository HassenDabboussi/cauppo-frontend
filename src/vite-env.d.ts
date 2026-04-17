/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_PUBLIC_APP_URL: string
  readonly VITE_API_BASE_URL: string
  readonly VITE_AUTH_BASE_URL: string
  readonly VITE_WS_URL: string
  readonly VITE_ANALYTICS_WS_URL: string
  readonly VITE_ZITADEL_CLIENT_ID: string
  readonly VITE_ZITADEL_PROJECT_ID: string
  readonly VITE_ZITADEL_AUDIENCE: string
  readonly VITE_ZITADEL_AUDIENCE_SCOPE: string
  readonly VITE_TRACE_HEADER: string
  readonly VITE_PWA_NAME: string
  readonly VITE_PWA_SHORT_NAME: string
  readonly VITE_APP_ENV?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
