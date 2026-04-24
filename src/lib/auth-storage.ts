import type { StoredAuthSession } from '@/types/auth'

const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const AUTH_STORAGE_VERSION = 3

type AuthStorageRecord = StoredAuthSession & {
  version: typeof AUTH_STORAGE_VERSION
}

const hasLocalStorage = () =>
  typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'

export function saveAuthSession(session: StoredAuthSession): void {
  if (!hasLocalStorage()) {
    return
  }

  try {
    const record: AuthStorageRecord = {
      version: AUTH_STORAGE_VERSION,
      ...session,
      roles: [...session.roles],
    }

    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Ignore storage failures and continue with the in-memory session.
  }
}

export function loadAuthSession(): StoredAuthSession | null {
  if (!hasLocalStorage()) {
    return null
  }

  try {
    const storedValue = window.localStorage.getItem(AUTH_STORAGE_KEY)

    if (!storedValue) {
      return null
    }

    const parsedValue = JSON.parse(storedValue) as Partial<AuthStorageRecord> | null

    if (
      !parsedValue ||
      parsedValue.version !== AUTH_STORAGE_VERSION ||
      !parsedValue.tokenSet ||
      typeof parsedValue.tokenSet.refreshToken !== 'string' ||
      parsedValue.tokenSet.refreshToken.length === 0 ||
      !parsedValue.binding ||
      typeof parsedValue.binding.sid !== 'string' ||
      parsedValue.binding.sid.length === 0
    ) {
      return null
    }

    return {
      tokenSet: parsedValue.tokenSet,
      binding: parsedValue.binding,
      roles: Array.isArray(parsedValue.roles) ? parsedValue.roles : [],
      user: parsedValue.user && typeof parsedValue.user === 'object' ? parsedValue.user : null,
      activeRole:
        parsedValue.activeRole && typeof parsedValue.activeRole === 'object'
          ? parsedValue.activeRole
          : null,
    }
  } catch {
    return null
  }
}

export function clearAuthSession(): void {
  if (!hasLocalStorage()) {
    return
  }

  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Ignore storage failures while clearing local auth state.
  }
}
