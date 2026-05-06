import type { CanonicalErrorResponse } from './error.contract'

export type AuthRole = 'CUSTOMER' | 'WAITER' | 'CHEF' | 'CASHIER' | 'MANAGER' | 'OWNER'

export type AuthSex = 'MALE' | 'FEMALE'

export type AuthAppOwnedEntryErrorCode =
  | 'VALIDATION_ERROR'
  | 'EMAIL_EXISTS'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_DISABLED'
  | 'RATE_LIMITED'
  | 'AUTH_PROVIDER_UNAVAILABLE'

export interface AuthUserSummary {
  id: string
  name: string
  email: string
  username: string
}

export interface RolePayload {
  roleId: string
  role: AuthRole
  contextId: string | null
  contextType: string | null
  contextName: string | null
}

export interface AuthRegisterRequest {
  body: {
    name: string
    email: string
    password: string
    sex?: AuthSex
    birthDate?: string
    province?: string
  }
}

export interface AuthRegisterSuccessResponse {
  id: string
  name: string
  email: string
  username: string
  role: 'CUSTOMER'
  sex?: AuthSex | null
  birthDate?: string | null
  province?: string | null
  age?: number | null
  createdAt: string
}

export type AuthAppOwnedRegisterRequest = AuthRegisterRequest

export interface AuthRegisterSignInContinuation {
  nextStep: 'SIGN_IN'
  authority: 'USER_SERVICE'
  destination: AuthSignInRoute
}

export interface AuthAuthoritativeRouteResolutionContinuation {
  nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION'
  authority: 'USER_SERVICE'
}

export interface AuthAppOwnedRegisterSuccessResponse extends AuthRegisterSuccessResponse {
  continuation?: AuthRegisterSignInContinuation
}

export interface AuthAppOwnedLoginRequest {
  body: {
    email: string
    password: string
  }
}

export interface AuthBrowserTokenSet {
  accessToken: string
  refreshToken: string
  idToken: string
  tokenType: 'Bearer'
  scope: string
  accessTokenExpiresAt: string
}

export interface AuthBrowserSessionBinding {
  issuer: string
  subject: string
  sid: string
  clientId: string
  authTime: string
  sessionExpiresAt: string
  refreshExpiresAt: string
}

export interface AuthAppOwnedBrowserSession {
  tokenSet: AuthBrowserTokenSet
  binding: AuthBrowserSessionBinding
  user: AuthUserSummary | null
}

export interface AuthAppOwnedLoginSuccessResponse {
  authenticationState: 'AUTHENTICATED'
  continuation: AuthAuthoritativeRouteResolutionContinuation
  session: AuthAppOwnedBrowserSession
}

export interface AuthAppOwnedEntryErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: AuthAppOwnedEntryErrorCode
  }
}

export interface AuthMyRolesRequest {
  headers: {
    authorization: string
  }
}

export interface AuthSessionRolePayload extends RolePayload {
  isActive: boolean
  createdAt: string
}

export type AuthCustomerScannerRoute = '/scanner'

export type AuthCashierRoute = '/cashier'

export type AuthRolePickerRoute = '/role-picker'

export type AuthSignInRoute = '/login'

export type AuthPostLoginSingleActiveRoleSet = readonly [AuthSessionRolePayload]

export type AuthPostLoginMultiActiveRoleSet = readonly [
  AuthSessionRolePayload,
  AuthSessionRolePayload,
  ...AuthSessionRolePayload[],
]

export type AuthPostLoginAccessLostReason =
  | 'NO_ACTIVE_ROLES'
  | 'ACTIVE_ROLES_REVOKED'
  | 'ROLE_ASSIGNMENTS_CHANGED'

export interface AuthPostLoginDirectLandingOutcome {
  authority: 'USER_SERVICE'
  outcome: 'DIRECT_LANDING'
  destination: string
  selectedRole: RolePayload
  activeRoles: AuthPostLoginSingleActiveRoleSet
}

export interface AuthCashierDirectLandingOutcome
  extends AuthPostLoginDirectLandingOutcome {
  destination: AuthCashierRoute
  selectedRole: RolePayload & {
    role: 'CASHIER'
  }
  activeRoles: readonly [
    AuthSessionRolePayload & {
      role: 'CASHIER'
    },
  ]
}

export interface AuthPostLoginRolePickerOutcome {
  authority: 'USER_SERVICE'
  outcome: 'ROLE_PICKER'
  destination: AuthRolePickerRoute
  activeRoles: AuthPostLoginMultiActiveRoleSet
}

export interface AuthPostLoginAccessLostOutcome {
  authority: 'USER_SERVICE'
  outcome: 'ACCESS_LOST'
  destination: AuthSignInRoute
  reason: AuthPostLoginAccessLostReason
  activeRoles: readonly []
}

export type AuthPostLoginHydrationOutcome =
  | AuthPostLoginDirectLandingOutcome
  | AuthPostLoginRolePickerOutcome
  | AuthPostLoginAccessLostOutcome

export type AuthPostLoginRefreshFailureReason =
  | 'SESSION_EXPIRED'
  | 'ACTIVE_ROLE_REFRESH_REJECTED'

export interface AuthPostLoginRefreshSuccessOutcome {
  authority: 'USER_SERVICE'
  outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE'
}

export interface AuthPostLoginRefreshFailureOutcome {
  authority: 'USER_SERVICE'
  outcome: 'SIGN_IN_REQUIRED'
  destination: AuthSignInRoute
  reason: AuthPostLoginRefreshFailureReason
}

export type AuthPostLoginRefreshOutcome =
  | AuthPostLoginRefreshSuccessOutcome
  | AuthPostLoginRefreshFailureOutcome

export interface AuthLogoutRoutingOutcome {
  authority: 'USER_SERVICE'
  authenticationState: 'SIGNED_OUT'
  destination: AuthSignInRoute
}

export interface AuthMyRolesSuccessResponse {
  userId: string
  email: string
  roles: ReadonlyArray<AuthSessionRolePayload>
  currentRole: RolePayload
}

export interface AuthActiveRoleCreateRequest {
  body: {
    roleId: string
    sid: string
    clientId: string
    authTime: string
    sessionExpiresAt: string
    refreshExpiresAt: string
  }
}

export interface AuthActiveRoleSessionSuccessResponse {
  activeRoleSessionRef: string
  sessionVersion: number
  selectedRole: RolePayload
  createdAt: string
  idleExpiresAt: string
  absoluteExpiresAt: string
}

export type AuthActiveRoleReadSuccessResponse = AuthPostLoginHydrationOutcome

export interface AuthActiveRoleRefreshRequest {
  body: {
    sid: string
    clientId: string
    authTime: string
    sessionExpiresAt: string
    refreshExpiresAt: string
  }
}

export type AuthActiveRoleRefreshSuccessResponse = AuthPostLoginRefreshOutcome

export interface AuthForgotPasswordRequest {
  body: {
    email: string
  }
}

export interface AuthForgotPasswordSuccessResponse {
  message: string
}

export interface AuthResetPasswordValidateRequest {
  query: {
    userID: string
    code: string
  }
}

export type AuthResetPasswordValidateSuccessResponse =
  | {
      valid: true
      provider: 'zitadel'
      emailHint: string
      expiresAt: string
    }
  | {
      valid: false
      error: string
    }

export interface AuthResetPasswordRequest {
  body: {
    userID: string
    code: string
    newPassword: string
  }
}

export interface AuthResetPasswordSuccessResponse {
  message: string
}

export type AuthErrorResponse = CanonicalErrorResponse

export const CONTRACT_NOTES = [
  'docs/api-contracts.md v0.5.1 defines register success as a top-level user projection, not a nested user object.',
  'Sprint 22 freezes /login and /register as Cauppo-owned browser-entry surfaces backed by user-service, with Zitadel kept as delegated identity authority only.',
  'App-owned /register creates the CUSTOMER projection and returns the browser to /login; it must not create a browser session, temp-token bridge, raw provider redirect, or hosted login callback.',
  'App-owned /login returns AUTHENTICATED plus a user-service AUTHORITATIVE_ROUTE_RESOLUTION continuation and the browser token/binding needed for active-role hydration.',
  'Duplicate-email recovery stays on the Cauppo-owned entry boundary through EMAIL_EXISTS so the frontend can direct the user to sign-in or account-link handling without creating a second CUSTOMER projection.',
  'Provider-unavailable recovery stays recoverable on the Cauppo-owned entry boundary through AUTH_PROVIDER_UNAVAILABLE so the frontend can keep email/password entry and retry messaging available without assuming a hosted-IAM-first fallback.',
  'Sprint 21 normalizes auth-entry throttling to RATE_LIMITED at the frontend consumer boundary so login and register recoveries share one user-visible rate-limit contract even where older migration-baseline docs still say ACCOUNT_LOCKED.',
  'Sprint 22 replaces delegated browser callback and temp-token select-role contracts with app-owned login, user-service role projection, and an opaque activeRoleSessionRef owned by user-service.',
  'Role payloads shown in the picker and shell remain display-only data returned by user-service; the frontend must not synthesize role authority locally.',
  'POST /v1/auth/active-role returns the opaque activeRoleSessionRef together with display-safe selectedRole and expiry metadata.',
  'GET /v1/auth/active-role returns an authoritative post-login routing outcome, while the current opaque activeRoleSessionRef remains transport metadata rather than a route-decision payload field.',
  'POST /v1/auth/active-role/refresh returns only the authoritative refresh outcome body; any rotated opaque activeRoleSessionRef stays transport metadata and must not be inferred from legacy summary payload assumptions.',
  'POST /v1/auth/active-role/refresh rotates only the activeRoleSessionRef; the browser re-reads the summary separately through GET /v1/auth/active-role.',
  'Public browser active-role continuation calls never send X-Cauppo-Zitadel-Sid or X-Cauppo-Client-Id headers. Active-role create and refresh carry sid/clientId in the request body, while read and revoke use the bearer plus X-Cauppo-Active-Role only.',
  'Sprint 21 Task 3 freezes post-auth hydration as a user-service-authored route decision. The frontend consumes the authoritative outcome and must not count roles, infer a route, or synthesize a local fallback authority.',
  'Exactly one active role means authoritative DIRECT_LANDING; two or more active roles means ROLE_PICKER at /role-picker; and no active roles means ACCESS_LOST to /login.',
  'A single active CUSTOMER role must direct-land to /scanner.',
  'A single active CASHIER role must direct-land to /cashier.',
  'Refresh is explicit at the consumer boundary: either re-evaluate the authoritative post-login route after active-role refresh succeeds or fail closed back to /login when the session is expired or refresh is rejected.',
  'Logout is explicit at the consumer boundary: revoke active-role authority, clear authenticated state, and return to /login without retaining protected route access.',
].join(' ')
