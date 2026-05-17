import { useEffect, useState } from 'react'

import type {
  AuthPostLoginAccessLostReason,
  AuthPostLoginHydrationOutcome,
  AuthPostLoginMultiActiveRoleSet,
  AuthPostLoginRefreshFailureReason,
  AuthPostLoginRefreshOutcome,
  AuthPostLoginSingleActiveRoleSet,
  AuthMyRolesSuccessResponse,
  AuthRole,
  AuthSessionRolePayload,
  RolePayload,
} from '@/contracts/rest/auth.contract'
import type { ApiError } from '@/services/api/base-api'
import type { AuthRecoveryState, AuthRouteLocationState, AuthRouteNotice } from '@/types/auth'

export type FieldErrors<FieldName extends string> = Partial<Record<FieldName, string>>

type PasswordStrengthScore = 0 | 1 | 2 | 3 | 4

export function pruneFieldErrors<FieldName extends string>(
  fieldErrors: Partial<Record<FieldName, string | undefined>>,
) {
  return Object.fromEntries(
    Object.entries(fieldErrors).filter(
      ([, value]) => typeof value === 'string' && value.length > 0,
    ),
  ) as FieldErrors<FieldName>
}

export function hasFieldErrors<FieldName extends string>(fieldErrors: FieldErrors<FieldName>) {
  return Object.values(fieldErrors).some(Boolean)
}

export type PasswordStrength = {
  score: PasswordStrengthScore
  label: '' | 'Weak' | 'Fair' | 'Good' | 'Strong'
  hasMinLength: boolean
  hasUpper: boolean
  hasLower: boolean
  hasNumber: boolean
  hasSpecial: boolean
  isValid: boolean
}

export type PostAuthResolutionState =
  | 'signed-out'
  | 'loading'
  | 'role-set-change'
  | 'direct-land'
  | 'role-picker'
  | 'access-lost'
  | 'expired-session'

export type PostAuthResolution = {
  state: PostAuthResolutionState
  destination: string | null
  selectedRole: RolePayload | null
  roles: readonly RolePayload[]
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SPECIAL_CHARACTER_PATTERN = /[^A-Za-z0-9]/

const passwordStrengthLabels: Record<PasswordStrengthScore, PasswordStrength['label']> = {
  0: '',
  1: 'Weak',
  2: 'Fair',
  3: 'Good',
  4: 'Strong',
}

export function useAuthPageMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches)

    updatePreference()
    setIsMounted(true)

    mediaQuery.addEventListener('change', updatePreference)

    return () => {
      mediaQuery.removeEventListener('change', updatePreference)
    }
  }, [])

  return {
    isMounted,
    prefersReducedMotion,
  }
}

export function isApiError(error: unknown): error is ApiError {
  if (!error || typeof error !== 'object') {
    return false
  }

  const candidate = error as Partial<ApiError>

  return (
    (typeof candidate.status === 'number' || typeof candidate.status === 'string') &&
    typeof candidate.code === 'string' &&
    typeof candidate.message === 'string'
  )
}

export function isUnauthorizedOrForbiddenApiError(error: unknown) {
  return isApiError(error) && (error.status === 401 || error.status === 403)
}

export function getApiErrorMessage(error: unknown, fallbackMessage: string) {
  if (isApiError(error)) {
    return error.message
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallbackMessage
}

export function focusField(fieldId: string) {
  requestAnimationFrame(() => {
    const element = document.getElementById(fieldId)

    if (element instanceof HTMLElement) {
      element.focus()
    }
  })
}

export function validateEmail(value: string) {
  const email = value.trim()

  if (!email) {
    return 'Email is required'
  }

  if (!EMAIL_PATTERN.test(email)) {
    return 'Invalid email address'
  }

  return null
}

export function validateRequiredName(value: string, fieldLabel: string) {
  if (!value.trim()) {
    return `${fieldLabel} is required`
  }

  return null
}

export function getPasswordStrength(password: string): PasswordStrength {
  const hasMinLength = password.length >= 8
  const hasUpper = /[A-Z]/.test(password)
  const hasLower = /[a-z]/.test(password)
  const hasNumber = /\d/.test(password)
  const hasSpecial = SPECIAL_CHARACTER_PATTERN.test(password)
  const score = Math.min(
    4,
    [hasMinLength, hasUpper, hasNumber, hasSpecial].filter(Boolean).length,
  ) as PasswordStrengthScore

  return {
    score,
    label: passwordStrengthLabels[score],
    hasLower,
    hasMinLength,
    hasNumber,
    hasSpecial,
    hasUpper,
    isValid: hasMinLength && hasUpper && hasLower && hasNumber && hasSpecial,
  }
}

export function validatePassword(password: string) {
  if (!password) {
    return 'Password is required'
  }

  const strength = getPasswordStrength(password)

  if (!strength.isValid) {
    if (!strength.hasLower) {
      return 'Include at least one lowercase letter'
    }

    return 'Password is too weak'
  }

  return null
}

export function joinFullName(firstName: string, lastName: string) {
  return `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g, ' ').trim()
}

export function getRoleHomePath(role: AuthRole | undefined, tableId?: string | null) {
  switch (role) {
    case 'MANAGER':
      return '/manager/overview'
    case 'OWNER':
      return '/owner'
    case 'CUSTOMER':
      return tableId ? `/table/${tableId}` : '/scanner'
    case 'WAITER':
      return '/waiter'
    case 'CHEF':
      return '/kitchen'
    case 'CASHIER':
      return '/cashier'
    default:
      return '/'
  }
}

export function getPrimaryRoleHomePath(roles: readonly RolePayload[], tableId?: string | null) {
  return getRoleHomePath(roles[0]?.role, tableId)
}

export function resolvePostAuthPath(input: {
  returnToPath?: string | null
  destination?: string | null
}) {
  const destination = input.destination?.startsWith('/') ? input.destination : '/'
  const returnToPath = input.returnToPath

  if (!returnToPath?.startsWith('/')) {
    return destination
  }

  if (
    !returnToPath.startsWith('/login') &&
    !returnToPath.startsWith('/register') &&
    !returnToPath.startsWith('/role-picker') &&
    !returnToPath.startsWith('/auth/')
  ) {
    return returnToPath
  }

  return destination
}

export function createLegacyAuthRouteNotice(
  description: string,
  title = 'Session update',
): AuthRouteNotice {
  return {
    kind: 'legacy',
    tone: 'info',
    title,
    description,
  }
}

export function getAuthRouteNotice(
  state: AuthRouteLocationState | null | undefined,
  fallbackTitle = 'Session update',
) {
  if (state?.authRouteNotice) {
    return state.authRouteNotice
  }

  if (typeof state?.authNotice === 'string' && state.authNotice.trim().length > 0) {
    return createLegacyAuthRouteNotice(state.authNotice, fallbackTitle)
  }

  return null
}

export function createAccountCreatedLoginNotice(): AuthRouteNotice {
  return {
    kind: 'account-created',
    tone: 'success',
    title: 'Account created',
    description:
      'Your Cauppo account is ready. Sign in to continue with your default CUSTOMER access.',
    badge: 'Customer default access',
  }
}

export function createPasswordResetCompleteLoginNotice(): AuthRouteNotice {
  return {
    kind: 'password-reset-complete',
    tone: 'success',
    title: 'Password reset complete',
    description:
      'Your password was updated through the approved recovery flow. Sign in with your new password to continue.',
    badge: 'Return to login',
  }
}

export function createSignedOutLoginNotice(): AuthRouteNotice {
  return {
    kind: 'signed-out',
    tone: 'info',
    title: 'Signed out',
    description: 'You have been signed out safely.',
    badge: 'Signed out',
  }
}

export function createRoleSelectionNotice(): AuthRouteNotice {
  return {
    kind: 'role-selection',
    tone: 'info',
    title: 'Choose your role',
    description: 'Choose your role to continue.',
    badge: 'Role selection',
  }
}

export function createSessionExpiredLoginNotice(): AuthRouteNotice {
  return {
    kind: 'session-expired',
    tone: 'warning',
    title: 'Session expired',
    description:
      'Your session could not be refreshed safely. Sign in again to continue on the approved auth-entry path.',
    badge: 'Access check',
  }
}

const accessLostReasonCopy: Record<AuthPostLoginAccessLostReason, string> = {
  ACTIVE_ROLES_REVOKED:
    'Your previous Cauppo role access is no longer active. Sign in again after access is restored.',
  NO_ACTIVE_ROLES:
    'Sign-in succeeded, but Cauppo could not confirm an active role for this account. Protected access stays closed until a role is available.',
  ROLE_ASSIGNMENTS_CHANGED:
    'Your role assignments changed and no active Cauppo workspace is available right now. Sign in again after access is restored.',
}

export function createAccessLostLoginNotice(
  reason: AuthPostLoginAccessLostReason = 'NO_ACTIVE_ROLES',
): AuthRouteNotice {
  return {
    kind: 'access-lost',
    tone: 'warning',
    title: 'Access lost',
    description: accessLostReasonCopy[reason],
    badge: 'Access unavailable',
  }
}

function orderRolesByCurrentRoleId<RoleRecord extends { roleId: string }>(
  currentRoleId: string | null,
  roles: readonly RoleRecord[],
) {
  if (!currentRoleId) {
    return [...roles]
  }

  const currentRole = roles.find((role) => role.roleId === currentRoleId)

  if (!currentRole) {
    return [...roles]
  }

  return [currentRole, ...roles.filter((role) => role.roleId !== currentRoleId)]
}

function mergeResolvedRoles(selectedRole: RolePayload | null, roles: readonly RolePayload[]) {
  const mergedRoles: RolePayload[] = []

  if (selectedRole) {
    mergedRoles.push(selectedRole)
  }

  for (const role of roles) {
    if (mergedRoles.some((candidate) => candidate.roleId === role.roleId)) {
      continue
    }

    mergedRoles.push(role)
  }

  return mergedRoles
}

function toRolePayload(role: AuthSessionRolePayload): RolePayload {
  return {
    roleId: role.roleId,
    role: role.role,
    contextId: role.contextId,
    contextType: role.contextType,
    contextName: role.contextName,
  }
}

export function createAccessLostHydrationOutcome(
  reason: AuthPostLoginAccessLostReason = 'NO_ACTIVE_ROLES',
): AuthPostLoginHydrationOutcome {
  return {
    authority: 'USER_SERVICE',
    outcome: 'ACCESS_LOST',
    destination: '/login',
    reason,
    activeRoles: [],
  }
}

export function createPostLoginRefreshReevaluationOutcome(): AuthPostLoginRefreshOutcome {
  return {
    authority: 'USER_SERVICE',
    outcome: 'RE_EVALUATE_POST_LOGIN_ROUTE',
  }
}

export function createPostLoginRefreshSignInRequiredOutcome(
  reason: AuthPostLoginRefreshFailureReason = 'SESSION_EXPIRED',
): AuthPostLoginRefreshOutcome {
  return {
    authority: 'USER_SERVICE',
    outcome: 'SIGN_IN_REQUIRED',
    destination: '/login',
    reason,
  }
}

export function resolveAuthoritativePostLoginHydrationOutcome(
  response: AuthMyRolesSuccessResponse,
): AuthPostLoginHydrationOutcome {
  const activeRoles = orderRolesByCurrentRoleId(
    response.roles.some((role) => role.isActive && role.roleId === response.currentRole.roleId)
      ? response.currentRole.roleId
      : null,
    response.roles.filter((role) => role.isActive),
  )

  if (activeRoles.length === 0) {
    return createAccessLostHydrationOutcome(
      response.roles.length > 0 ? 'ACTIVE_ROLES_REVOKED' : 'NO_ACTIVE_ROLES',
    )
  }

  if (activeRoles.length === 1) {
    const [selectedRole] = activeRoles
    const singleActiveRoleSet: AuthPostLoginSingleActiveRoleSet = [selectedRole]

    return {
      authority: 'USER_SERVICE',
      outcome: 'DIRECT_LANDING',
      destination: getRoleHomePath(selectedRole.role),
      selectedRole: toRolePayload(selectedRole),
      activeRoles: singleActiveRoleSet,
    }
  }

  const [firstRole, secondRole, ...remainingRoles] = activeRoles
  const multiActiveRoleSet: AuthPostLoginMultiActiveRoleSet = [
    firstRole,
    secondRole,
    ...remainingRoles,
  ]

  return {
    authority: 'USER_SERVICE',
    outcome: 'ROLE_PICKER',
    destination: '/role-picker',
    activeRoles: multiActiveRoleSet,
  }
}

export function resolvePostAuthResolution(input: {
  isAuthenticated: boolean
  isRestoring: boolean
  isHydratingRoles: boolean
  activeRole?: RolePayload | null
  roles: readonly RolePayload[]
  recovery?: AuthRecoveryState | null
  accessLost: boolean
  hydrationOutcome?: AuthPostLoginHydrationOutcome | null
  refreshOutcome?: AuthPostLoginRefreshOutcome | null
}): PostAuthResolution {
  const resolvedRoles = mergeResolvedRoles(input.activeRole ?? null, input.roles)

  if (input.recovery?.action === 'login' || input.refreshOutcome?.outcome === 'SIGN_IN_REQUIRED') {
    return {
      state: 'expired-session',
      destination: '/login',
      selectedRole: null,
      roles: resolvedRoles,
    }
  }

  if (!input.isAuthenticated) {
    return {
      state: 'signed-out',
      destination: null,
      selectedRole: null,
      roles: resolvedRoles,
    }
  }

  if (input.isRestoring || input.isHydratingRoles) {
    return {
      state:
        input.hydrationOutcome || input.activeRole || input.refreshOutcome
          ? 'role-set-change'
          : 'loading',
      destination: null,
      selectedRole: null,
      roles: resolvedRoles,
    }
  }

  if (input.activeRole) {
    return {
      state: 'direct-land',
      destination: getRoleHomePath(input.activeRole.role),
      selectedRole: input.activeRole,
      roles: resolvedRoles,
    }
  }

  if (input.hydrationOutcome?.outcome === 'ACCESS_LOST' || input.accessLost) {
    return {
      state: 'access-lost',
      destination: input.hydrationOutcome?.destination ?? '/login',
      selectedRole: null,
      roles: resolvedRoles,
    }
  }

  if (input.hydrationOutcome?.outcome === 'ROLE_PICKER') {
    return {
      state: 'role-picker',
      destination: input.hydrationOutcome.destination,
      selectedRole: null,
      roles: resolvedRoles,
    }
  }

  if (input.hydrationOutcome?.outcome === 'DIRECT_LANDING') {
    return {
      state: 'loading',
      destination: null,
      selectedRole: null,
      roles: resolvedRoles,
    }
  }

  return {
    state: 'loading',
    destination: null,
    selectedRole: null,
    roles: resolvedRoles,
  }
}

export function getRoleScopeLabel(role: AuthRole) {
  switch (role) {
    case 'CUSTOMER':
      return 'Personal'
    case 'OWNER':
      return 'Organization'
    default:
      return 'Restaurant'
  }
}

export function orderSessionRoles(currentRole: RolePayload, roles: readonly RolePayload[]) {
  return orderRolesByCurrentRoleId(currentRole.roleId, roles)
}

export function deriveEligibleRoles(response: AuthMyRolesSuccessResponse) {
  const activeRoles = response.roles
    .filter((role) => role.isActive)
    .map(({ contextId, contextName, contextType, role, roleId }) => ({
      contextId,
      contextName,
      contextType,
      role,
      roleId,
    }))

  return orderRolesByCurrentRoleId(
    activeRoles.some((role) => role.roleId === response.currentRole.roleId)
      ? response.currentRole.roleId
      : null,
    activeRoles,
  )
}
