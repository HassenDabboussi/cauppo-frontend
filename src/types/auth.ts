import type { AuthUserSummary, RolePayload } from '@/contracts/rest/auth.contract'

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

export type StoredAuthSession = {
  tokenSet: PkceTokenSet
  binding: AuthBindingProof
  roles: RolePayload[]
  user: AuthUserSummary | null
  activeRole: ActiveRoleSessionSummary | null
}

export type PkceCallbackSuccess = {
  tokenSet: PkceTokenSet
  binding: AuthBindingProof
  user: AuthUserSummary | null
  returnToPath: string | null
}
