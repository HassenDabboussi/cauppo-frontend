import { frontendAuthConfig } from '@/lib/auth-config'
import type { AuthBindingProof, PkceTokenSet } from '@/types/auth'

const LOGOUT_NOTICE_QUERY = 'logout'
const SEVEN_DAYS_IN_MS = 7 * 24 * 60 * 60 * 1000
const PKCE_SCOPE = [
  'openid',
  'profile',
  'email',
  'offline_access',
  frontendAuthConfig.zitadelAudienceScope,
].join(' ')

type OidcDiscoveryDocument = {
  token_endpoint: string
}

type OidcTokenResponse = {
  access_token: string
  expires_in: number
  id_token: string
  refresh_token: string
  scope?: string
  token_type: string
}

type OidcErrorResponse = {
  error?: string
  error_description?: string
}

type DecodedIdTokenClaims = {
  auth_time?: number
  email?: string
  exp?: number
  iat?: number
  iss?: string
  name?: string
  nonce?: string
  preferred_username?: string
  sid?: string
  sub?: string
}

let oidcDiscoveryPromise: Promise<OidcDiscoveryDocument> | null = null

const createAuthError = (message: string): Error => new Error(message)

const ensureString = (value: unknown, fieldName: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw createAuthError(`Missing ${fieldName} in the OIDC response.`)
  }

  return value
}

const ensureNumber = (value: unknown, fieldName: string): number => {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    throw createAuthError(`Missing ${fieldName} in the decoded id_token payload.`)
  }

  return value
}

const padBase64 = (value: string) => {
  const remainder = value.length % 4

  if (remainder === 0) {
    return value
  }

  return `${value}${'='.repeat(4 - remainder)}`
}

const decodeJwtPayload = (token: string): DecodedIdTokenClaims => {
  const segments = token.split('.')

  if (segments.length !== 3) {
    throw createAuthError('The returned id_token is malformed.')
  }

  try {
    const normalized = padBase64(segments[1].replace(/-/g, '+').replace(/_/g, '/'))
    const binaryPayload = atob(normalized)
    const payloadBytes = Uint8Array.from(binaryPayload, (character) => character.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(payloadBytes)) as DecodedIdTokenClaims
  } catch {
    throw createAuthError('The returned id_token could not be decoded.')
  }
}

const getOidcDiscoveryDocument = async (): Promise<OidcDiscoveryDocument> => {
  if (!oidcDiscoveryPromise) {
    const discoveryUrl = new URL(
      '/.well-known/openid-configuration',
      frontendAuthConfig.authBaseUrl,
    )

    oidcDiscoveryPromise = fetch(discoveryUrl.toString(), {
      headers: {
        Accept: 'application/json',
      },
    }).then(async (response) => {
      if (!response.ok) {
        throw createAuthError('Unable to load the OIDC discovery document.')
      }

      return (await response.json()) as OidcDiscoveryDocument
    })
  }

  return oidcDiscoveryPromise
}

const normalizeTokenResponse = (payload: OidcTokenResponse): PkceTokenSet => {
  const tokenType = ensureString(payload.token_type, 'token_type')

  if (tokenType.toLowerCase() !== 'bearer') {
    throw createAuthError('The token endpoint did not return a bearer token type.')
  }

  return {
    accessToken: ensureString(payload.access_token, 'access_token'),
    refreshToken: ensureString(payload.refresh_token, 'refresh_token'),
    idToken: ensureString(payload.id_token, 'id_token'),
    tokenType: 'Bearer',
    scope: payload.scope?.trim().length ? payload.scope : PKCE_SCOPE,
    accessTokenExpiresAt: new Date(Date.now() + payload.expires_in * 1000).toISOString(),
  }
}

const buildBindingProof = (claims: DecodedIdTokenClaims): AuthBindingProof => {
  if (typeof claims.sid !== 'string' || claims.sid.trim().length === 0) {
    throw createAuthError(
      'Secure session identifier inside the id_token was not found. Please sign in again.',
    )
  }

  const authTimeSeconds =
    (typeof claims.auth_time === 'number' ? claims.auth_time : null) ??
    ensureNumber(claims.iat, 'iat')
  const authTimeMs = authTimeSeconds * 1000
  const browserCeiling = new Date(authTimeMs + SEVEN_DAYS_IN_MS).toISOString()

  return {
    issuer: ensureString(claims.iss, 'iss'),
    subject: ensureString(claims.sub, 'sub'),
    sid: claims.sid,
    clientId: frontendAuthConfig.zitadelClientId,
    authTime: new Date(authTimeMs).toISOString(),
    sessionExpiresAt: browserCeiling,
    refreshExpiresAt: browserCeiling,
  }
}

const postToTokenEndpoint = async (body: URLSearchParams): Promise<OidcTokenResponse> => {
  const discovery = await getOidcDiscoveryDocument()
  const response = await fetch(discovery.token_endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })

  if (!response.ok) {
    let errorPayload: OidcErrorResponse | null = null

    try {
      errorPayload = (await response.json()) as OidcErrorResponse
    } catch {
      errorPayload = null
    }

    throw createAuthError(
      errorPayload?.error_description ??
        errorPayload?.error ??
        'The token exchange with Zitadel failed.',
    )
  }

  return (await response.json()) as OidcTokenResponse
}

export const getLoginNoticeFromSearch = (search: string) => {
  const searchParams = new URLSearchParams(search)

  if (searchParams.get(LOGOUT_NOTICE_QUERY) === '1') {
    return 'You have been signed out safely.'
  }

  return null
}

export const refreshPkceTokenSet = async (refreshToken: string) => {
  const tokenResponse = await postToTokenEndpoint(
    new URLSearchParams({
      client_id: frontendAuthConfig.zitadelClientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      scope: PKCE_SCOPE,
    }),
  )
  const tokenSet = normalizeTokenResponse(tokenResponse)
  const claims = decodeJwtPayload(tokenSet.idToken)

  return {
    binding: buildBindingProof(claims),
    tokenSet,
  }
}
