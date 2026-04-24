import { useEffect, useState } from 'react'

import type {
  AuthMyRolesSuccessResponse,
  AuthRole,
  RolePayload,
} from '@/contracts/rest/auth.contract'
import type { ApiError } from '@/services/api/base-api'

export type FieldErrors<FieldName extends string> = Partial<Record<FieldName, string>>

type PasswordStrengthScore = 0 | 1 | 2 | 3 | 4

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
      return tableId ? `/table/${tableId}` : '/'
    default:
      return '/'
  }
}

export function getPrimaryRoleHomePath(roles: readonly RolePayload[], tableId?: string | null) {
  return getRoleHomePath(roles[0]?.role, tableId)
}

export function resolvePostAuthPath(input: {
  returnToPath?: string | null
  selectedRole?: RolePayload | null
}) {
  const returnToPath = input.returnToPath

  if (!returnToPath?.startsWith('/')) {
    return getRoleHomePath(input.selectedRole?.role)
  }

  if (
    !returnToPath.startsWith('/login') &&
    !returnToPath.startsWith('/register') &&
    !returnToPath.startsWith('/role-picker') &&
    !returnToPath.startsWith('/auth/')
  ) {
    return returnToPath
  }

  return getRoleHomePath(input.selectedRole?.role)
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
  const nextRoles = roles.filter((role) => role.roleId !== currentRole.roleId)
  return [currentRole, ...nextRoles]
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

  return orderSessionRoles(response.currentRole, activeRoles)
}
