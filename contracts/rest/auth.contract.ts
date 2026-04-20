import type { CanonicalErrorResponse } from './error.contract'

export type AuthRole = 'CUSTOMER' | 'WAITER' | 'CHEF' | 'CASHIER' | 'MANAGER' | 'OWNER'

export type AuthSex = 'MALE' | 'FEMALE'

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

export interface AuthMyRolesRequest {
  headers: {
    authorization: string
  }
}

export interface AuthSessionRolePayload extends RolePayload {
  isActive: boolean
  createdAt: string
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

export interface AuthActiveRoleRefreshRequest {
  body: {
    sid: string
    clientId: string
    authTime: string
    sessionExpiresAt: string
    refreshExpiresAt: string
  }
}

export interface AuthActiveRoleRefreshSuccessResponse {
  activeRoleSessionRef: string
}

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
  'Sprint 16 Phase 3 replaces the legacy temp-token select-role browser contract with a PKCE token set plus an opaque activeRoleSessionRef owned by user-service.',
  'Role payloads shown in the picker and shell remain display-only data returned by user-service; the frontend must not synthesize role authority locally.',
  'POST /v1/auth/active-role returns the opaque activeRoleSessionRef together with display-safe selectedRole and expiry metadata.',
  'POST /v1/auth/active-role/refresh rotates only the activeRoleSessionRef; the browser re-reads the summary separately through GET /v1/auth/active-role.',
  'Public browser active-role continuation calls never send X-Cauppo-Zitadel-Sid or X-Cauppo-Client-Id headers. Active-role create and refresh carry sid/clientId in the request body, while read and revoke use the bearer plus X-Cauppo-Active-Role only.',
].join(' ')
