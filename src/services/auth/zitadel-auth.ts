import type { AuthUserSummary } from '@/contracts/rest/auth.contract'
import { frontendAuthConfig } from '@/lib/auth-config'
import type { AuthBindingProof, PkceCallbackSuccess, PkceTokenSet } from '@/types/auth'

const CALLBACK_PATH = '/auth/callback'
const PKCE_TRANSACTION_STORAGE_KEY = 'cauppo_pkce_transaction_v1'
const PKCE_TRANSACTION_VERSION = 1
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
  authorization_endpoint: string
  token_endpoint: string
  userinfo_endpoint?: string
  end_session_endpoint?: string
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

type StoredPkceTransaction = {
  version: typeof PKCE_TRANSACTION_VERSION
  state: string
  nonce: string
  codeVerifier: string
  returnToPath: string | null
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

const hasSessionStorage = () =>
  typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined'

const createCallbackUrl = () => new URL(CALLBACK_PATH, frontendAuthConfig.publicAppUrl).toString()

const createPostLogoutUrl = () => {
  return new URL('/', frontendAuthConfig.publicAppUrl).toString()
}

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

const base64UrlEncode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')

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

const createRandomString = (size = 32) => {
  const bytes = new Uint8Array(size)

  crypto.getRandomValues(bytes)

  return base64UrlEncode(bytes)
}

const createPkceChallenge = async (codeVerifier: string) => {
  const verifierBytes = new TextEncoder().encode(codeVerifier)
  const digest = await crypto.subtle.digest('SHA-256', verifierBytes)

  return base64UrlEncode(new Uint8Array(digest))
}

const normalizeReturnToPath = (value?: string | null) => {
  if (typeof value !== 'string' || value.length === 0 || !value.startsWith('/')) {
    return null
  }

  return value
}

const storePkceTransaction = (transaction: StoredPkceTransaction) => {
  if (!hasSessionStorage()) {
    return
  }

  window.sessionStorage.setItem(PKCE_TRANSACTION_STORAGE_KEY, JSON.stringify(transaction))
}

const loadPkceTransaction = (): StoredPkceTransaction | null => {
  if (!hasSessionStorage()) {
    return null
  }

  try {
    const rawValue = window.sessionStorage.getItem(PKCE_TRANSACTION_STORAGE_KEY)

    if (!rawValue) {
      return null
    }

    const parsedValue = JSON.parse(rawValue) as Partial<StoredPkceTransaction> | null

    if (
      !parsedValue ||
      parsedValue.version !== PKCE_TRANSACTION_VERSION ||
      typeof parsedValue.state !== 'string' ||
      typeof parsedValue.nonce !== 'string' ||
      typeof parsedValue.codeVerifier !== 'string'
    ) {
      return null
    }

    return {
      version: PKCE_TRANSACTION_VERSION,
      state: parsedValue.state,
      nonce: parsedValue.nonce,
      codeVerifier: parsedValue.codeVerifier,
      returnToPath: normalizeReturnToPath(parsedValue.returnToPath),
    }
  } catch {
    return null
  }
}

const clearPkceTransaction = () => {
  if (!hasSessionStorage()) {
    return
  }

  window.sessionStorage.removeItem(PKCE_TRANSACTION_STORAGE_KEY)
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

const fetchUserSummary = async (
  accessToken: string,
  userInfoEndpoint?: string,
  fallbackClaims?: DecodedIdTokenClaims,
): Promise<AuthUserSummary | null> => {
  if (!userInfoEndpoint) {
    if (!fallbackClaims?.sub) {
      return null
    }

    return {
      id: fallbackClaims.sub,
      name:
        fallbackClaims.name ?? fallbackClaims.preferred_username ?? fallbackClaims.email ?? 'User',
      email: fallbackClaims.email ?? '',
      username:
        fallbackClaims.preferred_username ?? fallbackClaims.email ?? fallbackClaims.sub,
    }
  }

  try {
    const response = await fetch(userInfoEndpoint, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      return null
    }

    const payload = (await response.json()) as Record<string, unknown>
    const subject =
      typeof payload.sub === 'string' && payload.sub.length > 0
        ? payload.sub
        : fallbackClaims?.sub

    if (!subject) {
      return null
    }

    const email = typeof payload.email === 'string' ? payload.email : fallbackClaims?.email ?? ''
    const username =
      typeof payload.preferred_username === 'string'
        ? payload.preferred_username
        : (fallbackClaims?.preferred_username ?? email) || subject
    const name =
      typeof payload.name === 'string'
        ? payload.name
        : fallbackClaims?.name ?? username

    return {
      id: subject,
      name,
      email,
      username,
    }
  } catch {
    return null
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

export const beginPkceLogin = async (input?: { returnToPath?: string | null }) => {
  const discovery = await getOidcDiscoveryDocument()
  const codeVerifier = createRandomString(48)
  const codeChallenge = await createPkceChallenge(codeVerifier)
  const state = createRandomString(24)
  const nonce = createRandomString(24)
  const authorizationUrl = new URL(discovery.authorization_endpoint)

  authorizationUrl.searchParams.set('client_id', frontendAuthConfig.zitadelClientId)
  authorizationUrl.searchParams.set('redirect_uri', createCallbackUrl())
  authorizationUrl.searchParams.set('response_type', 'code')
  authorizationUrl.searchParams.set('scope', PKCE_SCOPE)
  authorizationUrl.searchParams.set('state', state)
  authorizationUrl.searchParams.set('nonce', nonce)
  authorizationUrl.searchParams.set('code_challenge', codeChallenge)
  authorizationUrl.searchParams.set('code_challenge_method', 'S256')

  storePkceTransaction({
    version: PKCE_TRANSACTION_VERSION,
    state,
    nonce,
    codeVerifier,
    returnToPath: normalizeReturnToPath(input?.returnToPath),
  })

  window.location.assign(authorizationUrl.toString())
}

export const exchangePkceCallback = async (input: {
  code: string
  state: string
}): Promise<PkceCallbackSuccess> => {
  const transaction = loadPkceTransaction()

  if (!transaction || transaction.state !== input.state) {
    clearPkceTransaction()
    throw createAuthError('The secure PKCE state could not be verified. Please sign in again.')
  }

  try {
    const tokenResponse = await postToTokenEndpoint(
      new URLSearchParams({
        client_id: frontendAuthConfig.zitadelClientId,
        code: input.code,
        code_verifier: transaction.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: createCallbackUrl(),
      }),
    )
    const tokenSet = normalizeTokenResponse(tokenResponse)
    const claims = decodeJwtPayload(tokenSet.idToken)

    if (claims.nonce && claims.nonce !== transaction.nonce) {
      throw createAuthError('The secure nonce check failed. Please sign in again.')
    }

    const binding = buildBindingProof(claims)
    const discovery = await getOidcDiscoveryDocument()
    const user = await fetchUserSummary(tokenSet.accessToken, discovery.userinfo_endpoint, claims)

    return {
      tokenSet,
      binding,
      user,
      returnToPath: transaction.returnToPath,
    }
  } finally {
    clearPkceTransaction()
  }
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

export const beginPkceLogout = async (input: { idToken: string | null }) => {
  const discovery = await getOidcDiscoveryDocument()

  if (!input.idToken || !discovery.end_session_endpoint) {
    return false
  }

  const logoutUrl = new URL(discovery.end_session_endpoint)
  logoutUrl.searchParams.set('id_token_hint', input.idToken)
  logoutUrl.searchParams.set('post_logout_redirect_uri', createPostLogoutUrl())

  window.location.assign(logoutUrl.toString())

  return true
}