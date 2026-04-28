import type {
  AuthAppOwnedEntryErrorCode,
  AuthAuthoritativeRouteResolutionContinuation,
  AuthPostLoginHydrationOutcome,
  AuthPostLoginRefreshOutcome,
  AuthUserSummary,
  RolePayload,
} from '@/contracts/rest/auth.contract'

export type AuthEntrySurface = 'login' | 'register' | 'forgot-password' | 'reset-password'

export type AuthEntryStatus = 'idle' | 'submitting' | 'continuing' | 'error'

export type AuthEntryMessageTone = 'info' | 'success' | 'warning' | 'destructive'

export type AuthEntryFieldErrors = Record<string, string>

export type AuthEntryMessage = {
  tone: AuthEntryMessageTone
  title: string
  description: string
}

export type AuthEntryState = {
  surface: AuthEntrySurface | null
  status: AuthEntryStatus
  message: AuthEntryMessage | null
  errorCode: AuthAppOwnedEntryErrorCode | null
  fieldErrors: AuthEntryFieldErrors
  continuation: AuthAuthoritativeRouteResolutionContinuation | null
}

export type PkceTokenSet = {
  accessToken: string
  refreshToken: string
  idToken: string
  tokenType: 'Bearer'
  scope: string
  accessTokenExpiresAt: string
}

export type AuthBindingProof = {
  issuer: string
  subject: string
  sid: string
  clientId: string
  authTime: string
  sessionExpiresAt: string
  refreshExpiresAt: string
}

export type ActiveRoleSessionSummary = {
  activeRoleSessionRef: string
  sessionVersion: number
  selectedRole: RolePayload
  createdAt: string
  idleExpiresAt: string
  absoluteExpiresAt: string
}

export type AuthRecoveryAction = 'login' | 'role-picker'

export type AuthRecoveryState = {
  title: string
  description: string
  action: AuthRecoveryAction
  notice: string
}

export type AuthRoutingContractState = {
  hydration: AuthPostLoginHydrationOutcome | null
  refresh: AuthPostLoginRefreshOutcome | null
}

export type AuthRouteNoticeKind =
  | 'legacy'
  | 'provider-continuity'
  | 'account-created'
  | 'password-reset-complete'
  | 'signed-out'
  | 'session-expired'
  | 'access-lost'
  | 'role-selection'

export type AuthRouteNotice = {
  kind: AuthRouteNoticeKind
  tone: AuthEntryMessageTone
  title: string
  description: string
  badge?: string
}

export type AuthRouteLocationState = {
  authNotice?: string
  authRouteNotice?: AuthRouteNotice
  returnToPath?: string | null
}

export type StoredAuthSession = {
  tokenSet: PkceTokenSet
  binding: AuthBindingProof
  roles: RolePayload[]
  user: AuthUserSummary | null
  activeRole: ActiveRoleSessionSummary | null
}
