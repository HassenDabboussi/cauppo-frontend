import type {
  AuthAppOwnedEntryErrorCode,
  AuthAuthoritativeRouteResolutionContinuation,
} from '@/contracts/rest/auth.contract'
import type { ApiError } from '@/services/api/base-api'
import {
  clearAuthEntryState,
  createInitialAuthEntryState,
  setAuthEntryState,
} from '@/store/auth-slice'
import { useAppDispatch, useAppSelector } from '@/store/store'
import type {
  AuthEntryFieldErrors,
  AuthEntryMessage,
  AuthEntryMessageTone,
  AuthEntryState,
  AuthEntrySurface,
} from '@/types/auth'

type ValidationDetail = {
  field: string
  message: string
}

const knownErrorCodes = new Set<AuthAppOwnedEntryErrorCode>([
  'VALIDATION_ERROR',
  'EMAIL_EXISTS',
  'INVALID_CREDENTIALS',
  'ACCOUNT_DISABLED',
  'RATE_LIMITED',
  'AUTH_PROVIDER_UNAVAILABLE',
])

const fieldAliasMap: Record<AuthEntrySurface, Record<string, string[]>> = {
  'forgot-password': {
    email: ['email'],
  },
  login: {
    email: ['email'],
    password: ['password'],
  },
  register: {
    birthDate: ['birthDate'],
    email: ['email'],
    name: ['firstName', 'lastName'],
    password: ['password'],
    province: ['province'],
  },
  'reset-password': {
    newPassword: ['password'],
    password: ['password'],
    confirmPassword: ['confirmPassword'],
    code: ['password', 'confirmPassword'],
  },
}

const isValidationDetail = (value: unknown): value is ValidationDetail => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<ValidationDetail>

  return typeof candidate.field === 'string' && typeof candidate.message === 'string'
}

const isKnownErrorCode = (code: string): code is AuthAppOwnedEntryErrorCode =>
  knownErrorCodes.has(code as AuthAppOwnedEntryErrorCode)

const createMessage = (
  tone: AuthEntryMessageTone,
  title: string,
  description: string,
): AuthEntryMessage => ({
  tone,
  title,
  description,
})

const appendRetryGuidance = (message: string, guidance: string) =>
  message.toLowerCase().includes(guidance.toLowerCase()) ? message : `${message} ${guidance}`

export const createScopedAuthEntryState = (
  surface: AuthEntrySurface,
  overrides: Partial<Omit<AuthEntryState, 'surface'>> = {},
): AuthEntryState => ({
  ...createInitialAuthEntryState(),
  surface,
  ...overrides,
})

const normalizeValidationFieldErrors = (
  surface: AuthEntrySurface,
  details: unknown[] | undefined,
): AuthEntryFieldErrors => {
  if (!details) {
    return {}
  }

  const fieldErrors: AuthEntryFieldErrors = {}
  const aliases = fieldAliasMap[surface]

  for (const detail of details) {
    if (!isValidationDetail(detail)) {
      continue
    }

    const targets = aliases[detail.field] ?? [detail.field]

    for (const target of targets) {
      if (!fieldErrors[target]) {
        fieldErrors[target] = detail.message
      }
    }
  }

  return fieldErrors
}

export const createAuthEntryValidationState = <FieldName extends string>(
  surface: AuthEntrySurface,
  fieldErrors: Partial<Record<FieldName, string>>,
) =>
  createScopedAuthEntryState(surface, {
    errorCode: 'VALIDATION_ERROR',
    fieldErrors: fieldErrors as AuthEntryFieldErrors,
    status: 'error',
  })

export const createAuthEntrySubmittingState = (surface: AuthEntrySurface, description?: string) =>
  createScopedAuthEntryState(surface, {
    message: createMessage(
      'info',
      surface === 'register'
        ? 'Creating your account'
        : surface === 'forgot-password'
          ? 'Preparing reset delivery'
          : surface === 'reset-password'
            ? 'Updating your password'
            : 'Preparing secure sign-in',
      description ??
        (surface === 'register'
          ? 'Cauppo is validating your details before continuing on the approved auth-entry path.'
          : surface === 'forgot-password'
            ? 'Cauppo is asking the approved recovery authority to prepare your reset email.'
            : surface === 'reset-password'
              ? 'Cauppo is completing the approved password reset through the recovery authority.'
              : 'Cauppo is preparing the approved secure sign-in handoff.'),
    ),
    status: 'submitting',
  })

export const createApprovedProviderHandoffState = (
  surface: AuthEntrySurface,
  continuation: AuthAuthoritativeRouteResolutionContinuation | null = null,
) =>
  createScopedAuthEntryState(surface, {
    continuation,
    message: createMessage(
      'info',
      'Secure handoff approved',
      'Cauppo is continuing to the approved secure sign-in handoff. Keep this tab open while the secure provider flow starts.',
    ),
    status: 'continuing',
  })

export const createAuthEntryRuntimeFailureState = (
  surface: AuthEntrySurface,
  description: string,
  options?: {
    continuation?: AuthAuthoritativeRouteResolutionContinuation | null
    title?: string
    tone?: AuthEntryMessageTone
  },
) =>
  createScopedAuthEntryState(surface, {
    continuation: options?.continuation ?? null,
    message: createMessage(
      options?.tone ?? 'warning',
      options?.title ??
        (surface === 'register'
          ? 'Registration unavailable'
          : surface === 'forgot-password'
            ? 'Password recovery unavailable'
            : surface === 'reset-password'
              ? 'Password reset unavailable'
              : 'Secure sign-in unavailable'),
      description,
    ),
    status: 'error',
  })

export const createAuthEntryApiErrorState = (surface: AuthEntrySurface, error: ApiError) => {
  const errorCode = isKnownErrorCode(error.code) ? error.code : null

  switch (errorCode) {
    case 'VALIDATION_ERROR':
      return createScopedAuthEntryState(surface, {
        errorCode,
        fieldErrors: normalizeValidationFieldErrors(surface, error.details),
        message: createMessage(
          'destructive',
          'Check your details',
          'Correct the highlighted fields and try again.',
        ),
        status: 'error',
      })
    case 'EMAIL_EXISTS':
      return createScopedAuthEntryState(surface, {
        errorCode,
        fieldErrors: {
          email: error.message,
        },
        message: createMessage(
          'warning',
          'Email already in use',
          'This email already has a Cauppo account. Use sign in or password recovery instead of creating a second account.',
        ),
        status: 'error',
      })
    case 'AUTH_PROVIDER_UNAVAILABLE':
      return createScopedAuthEntryState(surface, {
        errorCode,
        message: createMessage(
          'warning',
          surface === 'register'
            ? 'Registration temporarily unavailable'
            : surface === 'forgot-password'
              ? 'Password recovery unavailable'
              : surface === 'reset-password'
                ? 'Password reset unavailable'
                : 'Provider continuation unavailable',
          appendRetryGuidance(
            error.message,
            'Stay on this Cauppo page and retry when the provider is available.',
          ),
        ),
        status: 'error',
      })
    case 'RATE_LIMITED':
      return createScopedAuthEntryState(surface, {
        errorCode,
        message: createMessage(
          'warning',
          surface === 'forgot-password'
            ? 'Too many reset requests'
            : surface === 'reset-password'
              ? 'Too many reset attempts'
              : 'Too many attempts',
          appendRetryGuidance(error.message, 'Wait a moment, then retry from this page.'),
        ),
        status: 'error',
      })
    case 'INVALID_CREDENTIALS':
      return createScopedAuthEntryState(surface, {
        errorCode,
        fieldErrors: {
          password: error.message,
        },
        message: createMessage('destructive', 'Check your email and password', error.message),
        status: 'error',
      })
    case 'ACCOUNT_DISABLED':
      return createScopedAuthEntryState(surface, {
        errorCode,
        message: createMessage('destructive', 'Account unavailable', error.message),
        status: 'error',
      })
    default:
      return createAuthEntryRuntimeFailureState(surface, error.message, {
        tone: 'destructive',
      })
  }
}

export function useAuthEntryState(surface: AuthEntrySurface) {
  const dispatch = useAppDispatch()
  const entry = useAppSelector((state) => state.auth.entry)

  return {
    clearEntry: () => dispatch(clearAuthEntryState()),
    entry: entry.surface === surface ? entry : createScopedAuthEntryState(surface),
    setEntry: (nextEntry: AuthEntryState) => dispatch(setAuthEntryState({ entry: nextEntry })),
  }
}
