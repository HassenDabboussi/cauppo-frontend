import type { AuthUserSummary, RolePayload } from '@/contracts/rest/auth.contract'

const AUTH_STORAGE_KEY = 'cauppo_auth_v1'
const AUTH_STORAGE_VERSION = 2

type AuthStorageRecord = {
  version: typeof AUTH_STORAGE_VERSION
  refreshToken: string
  roles?: RolePayload[]
  user?: AuthUserSummary | null
}

export type StoredAuthSession = {
  refreshToken: string
  roles: RolePayload[]
  user: AuthUserSummary | null
}

const hasLocalStorage = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'

export function saveAuthSession({
  refreshToken,
  roles = [],
  user = null,
}: StoredAuthSession): void {
  if (!hasLocalStorage()) {
    return
  }

  try {
    const record: AuthStorageRecord = {
      version: AUTH_STORAGE_VERSION,
      refreshToken,
      roles: [...roles],
      user,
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
      typeof parsedValue.refreshToken !== 'string' ||
      parsedValue.refreshToken.length === 0
    ) {
      return null
    }

    return {
      refreshToken: parsedValue.refreshToken,
      roles: Array.isArray(parsedValue.roles) ? parsedValue.roles : [],
      user:
        parsedValue.user && typeof parsedValue.user === 'object' ? (parsedValue.user as AuthUserSummary) : null,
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