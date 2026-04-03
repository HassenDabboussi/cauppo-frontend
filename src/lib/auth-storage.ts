const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const AUTH_STORAGE_VERSION = 1

type AuthStorageRecord = {
  version: typeof AUTH_STORAGE_VERSION
  refreshToken: string
}

const hasLocalStorage = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'

export function saveAuthSession(refreshToken: string): void {
  if (!hasLocalStorage()) {
    return
  }

  try {
    const record: AuthStorageRecord = {
      version: AUTH_STORAGE_VERSION,
      refreshToken,
    }

    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Ignore storage failures and continue with the in-memory session.
  }
}

export function loadAuthSession(): string | null {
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
      typeof parsedValue.refreshToken !== 'string' ||
      parsedValue.refreshToken.length === 0
    ) {
      return null
    }

    return parsedValue.refreshToken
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