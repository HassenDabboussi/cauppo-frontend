import type {
  AuthActiveRoleCreateRequest,
  AuthActiveRoleRefreshRequest,
  AuthActiveRoleSessionSuccessResponse,
  AuthAppOwnedLoginRequest,
  AuthAppOwnedLoginSuccessResponse,
  AuthForgotPasswordRequest,
  AuthForgotPasswordSuccessResponse,
  AuthLogoutRoutingOutcome,
  AuthPostLoginHydrationOutcome,
  AuthPostLoginRefreshOutcome,
  AuthRegisterRequest,
  AuthRegisterSuccessResponse,
  AuthSignInRoute,
} from './auth.contract'
import type { CanonicalErrorResponse } from './error.contract'

export type AuthFinalBoundaryRetiredSurface =
  | 'temp-token'
  | '/v1/auth/select-role'
  | 'complement-token'
  | 'hosted-IAM-first'

export const FINAL_AUTH_BOUNDARY_RETIRED_SURFACES = [
  'temp-token',
  '/v1/auth/select-role',
  'complement-token',
  'hosted-IAM-first',
] as const satisfies readonly AuthFinalBoundaryRetiredSurface[]

export interface AuthFinalRegisterSuccessResponse extends AuthRegisterSuccessResponse {
  authority: 'USER_SERVICE'
  registrationState: 'REGISTERED'
  authenticationState: 'SIGNED_OUT'
  continuation: {
    nextStep: 'SIGN_IN'
    destination: AuthSignInRoute
  }
}

export type AuthFinalRegisterRequest = AuthRegisterRequest

export type AuthFinalLoginRequest = AuthAppOwnedLoginRequest

export type AuthFinalLoginSuccessResponse = AuthAppOwnedLoginSuccessResponse

export type AuthFinalForgotPasswordRequest = AuthForgotPasswordRequest

export type AuthFinalForgotPasswordSuccessResponse = AuthForgotPasswordSuccessResponse

export interface AuthFinalResetPasswordValidateRequest {
  query: {
    token: string
  }
}

export type AuthFinalResetPasswordValidateSuccessResponse =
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

export interface AuthFinalResetPasswordRequest {
  body: {
    token: string
    newPassword: string
  }
}

export interface AuthFinalResetPasswordSuccessResponse {
  message: string
}

export interface AuthFinalBearerHeaders {
  authorization: string
}

export interface AuthFinalActiveRoleCarrierHeaders extends AuthFinalBearerHeaders {
  'x-cauppo-active-role': string
}

export interface AuthFinalActiveRoleCreateRequest extends AuthActiveRoleCreateRequest {
  headers: AuthFinalBearerHeaders
}

export type AuthFinalActiveRoleCreateSuccessResponse = AuthActiveRoleSessionSuccessResponse

export interface AuthFinalActiveRoleReadRequest {
  headers: AuthFinalActiveRoleCarrierHeaders
}

export type AuthFinalActiveRoleReadSuccessResponse = AuthPostLoginHydrationOutcome

export interface AuthFinalActiveRoleRefreshRequest extends AuthActiveRoleRefreshRequest {
  headers: AuthFinalBearerHeaders
}

export type AuthFinalActiveRoleRefreshSuccessResponse = AuthPostLoginRefreshOutcome

export interface AuthFinalActiveRoleDeleteRequest {
  headers: AuthFinalActiveRoleCarrierHeaders
}

export type AuthFinalActiveRoleDeleteSuccessResponse = AuthLogoutRoutingOutcome

export type AuthFinalBoundaryErrorCode =
  | 'VALIDATION_ERROR'
  | 'EMAIL_EXISTS'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_DISABLED'
  | 'RATE_LIMITED'
  | 'AUTH_PROVIDER_UNAVAILABLE'
  | 'INVALID_TOKEN'
  | 'WEAK_PASSWORD'
  | 'TOKEN_NOT_FOUND'

export interface AuthFinalBoundaryErrorResponse extends CanonicalErrorResponse {
  error: CanonicalErrorResponse['error'] & {
    code: AuthFinalBoundaryErrorCode
  }
}

export const FINAL_AUTH_BOUNDARY_NOTES = [
  'Sprint 22 freezes /login, /register, /forgot-password, /reset-password, and /role-picker as Cauppo-owned browser surfaces; hosted IAM pages are delegated provider or recovery continuations only.',
  'POST /v1/auth/register completes only after the default CUSTOMER projection exists and the browser-visible outcome returns the user to /login rather than direct landing on a protected route.',
  'POST /v1/auth/login confirms authenticated continuation only; user-service remains the authority for post-login route resolution and normal browser runtime must not assume hosted-IAM-first continuation semantics.',
  'POST /v1/auth/forgot-password, GET /v1/auth/reset-password/validate, and POST /v1/auth/reset-password stay Zitadel-backed by proxy; the final browser contract accepts token-based recovery validation and completion only and never introduces Cauppo-managed reset-token custody.',
  'The retained public active-role lifecycle remains explicit at POST /v1/auth/active-role, GET /v1/auth/active-role, POST /v1/auth/active-role/refresh, and DELETE /v1/auth/active-role.',
  'Public runtime assumptions must reject temp-token, /v1/auth/select-role bridge semantics, complement-token, and hosted-IAM-first continuations as normal browser auth behavior.',
  'POST /v1/auth/active-role/refresh returns the authoritative refresh outcome while any rotated activeRoleSessionRef remains opaque transport metadata rather than a legacy summary payload field.',
  'GET /v1/auth/active-role and DELETE /v1/auth/active-role require the approved bearer plus X-Cauppo-Active-Role carrier and never selected-role-in-bearer fallback.',
].join(' ')
