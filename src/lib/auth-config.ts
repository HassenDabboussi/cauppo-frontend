type FrontendAppEnv = 'development' | 'test' | 'staging' | 'production'

type FrontendAuthConfig = {
  appEnv: FrontendAppEnv
  publicAppUrl: URL
  apiBaseUrl: URL
  authBaseUrl: URL
  wsUrl: URL
  analyticsWsUrl: URL
  zitadelClientId: string
  zitadelProjectId: string
  zitadelAudience: string
  zitadelAudienceScope: string
}

const frontendAuthConfigError = (message: string): never => {
  throw new Error(`[frontend] invalid auth configuration: ${message}`)
}

const issuedZitadelIdPattern = /^\d+$/

const expectedAudienceScopeForProject = (projectId: string) =>
  `urn:zitadel:iam:org:project:id:${projectId}:aud`

const readRequiredEnv = (key: keyof ImportMetaEnv): string => {
  const value = import.meta.env[key]

  if (typeof value !== 'string' || value.trim().length === 0) {
    frontendAuthConfigError(`missing ${key}`)
  }

  return value
}

const readRequiredUrl = (key: keyof ImportMetaEnv, allowedProtocols: readonly string[]): URL => {
  const value = readRequiredEnv(key)

  try {
    const parsed = new URL(value)

    if (!allowedProtocols.includes(parsed.protocol)) {
      frontendAuthConfigError(
        `${key} must use one of ${allowedProtocols.join(', ')}, received ${parsed.protocol}`,
      )
    }

    return parsed
  } catch {
    return frontendAuthConfigError(`${key} must be a valid URL, received ${value}`)
  }
}

const readAppEnv = (): FrontendAppEnv => {
  const rawValue = readRequiredEnv('VITE_APP_ENV')

  if (
    rawValue !== 'development' &&
    rawValue !== 'test' &&
    rawValue !== 'staging' &&
    rawValue !== 'production'
  ) {
    frontendAuthConfigError(
      `VITE_APP_ENV must be development, test, staging, or production, received ${rawValue}`,
    )
  }

  return rawValue as FrontendAppEnv
}

const assertIssuedAuthIdentity = (
  config: FrontendAuthConfig,
  environmentLabel: 'development' | 'test',
) => {
  if (!issuedZitadelIdPattern.test(config.zitadelClientId)) {
    frontendAuthConfigError(
      `${environmentLabel} auth config must use an issued numeric browser client id`,
    )
  }

  if (!issuedZitadelIdPattern.test(config.zitadelProjectId)) {
    frontendAuthConfigError(
      `${environmentLabel} auth config must use an issued numeric Zitadel project id`,
    )
  }

  if (config.zitadelAudience !== config.zitadelProjectId) {
    frontendAuthConfigError(
      `${environmentLabel} auth config must use the active ${environmentLabel} shared audience value`,
    )
  }

  if (config.zitadelAudienceScope !== expectedAudienceScopeForProject(config.zitadelProjectId)) {
    frontendAuthConfigError(
      `${environmentLabel} auth config must derive the audience scope from the active ${environmentLabel} project id`,
    )
  }
}

const assertEnvironmentScopedAuthIdentity = (config: FrontendAuthConfig) => {
  if (config.appEnv === 'development') {
    assertIssuedAuthIdentity(config, 'development')

    return
  }

  if (config.appEnv === 'test') {
    assertIssuedAuthIdentity(config, 'test')
  }
}

export const frontendAuthConfig = (() => {
  const config: FrontendAuthConfig = {
    appEnv: readAppEnv(),
    publicAppUrl: readRequiredUrl('VITE_PUBLIC_APP_URL', ['http:', 'https:']),
    apiBaseUrl: readRequiredUrl('VITE_API_BASE_URL', ['http:', 'https:']),
    authBaseUrl: readRequiredUrl('VITE_AUTH_BASE_URL', ['http:', 'https:']),
    wsUrl: readRequiredUrl('VITE_WS_URL', ['ws:', 'wss:']),
    analyticsWsUrl: readRequiredUrl('VITE_ANALYTICS_WS_URL', ['ws:', 'wss:']),
    zitadelClientId: readRequiredEnv('VITE_ZITADEL_CLIENT_ID'),
    zitadelProjectId: readRequiredEnv('VITE_ZITADEL_PROJECT_ID'),
    zitadelAudience: readRequiredEnv('VITE_ZITADEL_AUDIENCE'),
    zitadelAudienceScope: readRequiredEnv('VITE_ZITADEL_AUDIENCE_SCOPE'),
  }

  assertEnvironmentScopedAuthIdentity(config)

  return config
})()
