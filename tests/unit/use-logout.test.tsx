import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createSignedOutLoginNotice } from '@/components/auth/auth-helpers'
import { useLogout } from '@/hooks/use-logout'
import { baseApi } from '@/services/api/base-api'
import { clearCredentials } from '@/store/auth-slice'
import type { RootState } from '@/store/store'

const mocks = vi.hoisted(() => ({
  beginPkceLogout: vi.fn(),
  dispatch: vi.fn(),
  navigate: vi.fn(),
  revokeActiveRole: vi.fn(),
  revokeActiveRoleUnwrap: vi.fn(),
  state: null as unknown as RootState,
}))

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  }
})

vi.mock('@/services/api/auth-api', () => ({
  useActiveRoleRevokeMutation: () => [
    mocks.revokeActiveRole,
    {
      isLoading: false,
    },
  ],
}))

vi.mock('@/services/api/base-api', () => ({
  baseApi: {
    util: {
      resetApiState: vi.fn(() => ({ type: 'baseApi/resetApiState' })),
    },
  },
}))

vi.mock('@/services/auth/zitadel-auth', () => ({
  beginPkceLogout: mocks.beginPkceLogout,
}))

vi.mock('@/store/store', () => ({
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: <Selected,>(selector: (state: RootState) => Selected) => selector(mocks.state),
}))

const createAuthState = (input?: { activeRoleSessionRef?: string | null }) =>
  ({
    auth: {
      activeRole: input?.activeRoleSessionRef
        ? {
            activeRoleSessionRef: input.activeRoleSessionRef,
          }
        : null,
    },
  }) as RootState

describe('useLogout', () => {
  beforeEach(() => {
    mocks.beginPkceLogout.mockReset()
    mocks.dispatch.mockReset()
    mocks.navigate.mockReset()
    mocks.revokeActiveRole.mockReset()
    mocks.revokeActiveRoleUnwrap.mockReset()
    mocks.revokeActiveRole.mockReturnValue({ unwrap: mocks.revokeActiveRoleUnwrap })
    mocks.revokeActiveRoleUnwrap.mockResolvedValue(undefined)
    mocks.state = createAuthState({ activeRoleSessionRef: 'active-role-session-001' })
    window.localStorage.clear()
    window.localStorage.setItem('cauppo_auth_v1', '{"version":3}')
  })

  it('clears only the app session and does not start Zitadel end-session logout', async () => {
    const { result } = renderHook(() => useLogout())

    await act(async () => {
      await result.current.logout()
    })

    expect(mocks.revokeActiveRole).toHaveBeenCalledTimes(1)
    expect(mocks.dispatch).toHaveBeenCalledWith(baseApi.util.resetApiState())
    expect(mocks.dispatch).toHaveBeenCalledWith(clearCredentials())
    expect(window.localStorage.getItem('cauppo_auth_v1')).toBeNull()
    expect(mocks.beginPkceLogout).not.toHaveBeenCalled()
    expect(mocks.navigate).toHaveBeenCalledWith('/login', {
      replace: true,
      state: { authRouteNotice: createSignedOutLoginNotice() },
    })
  })

  it('still signs out locally when app active-role revoke fails', async () => {
    mocks.revokeActiveRoleUnwrap.mockRejectedValue(new Error('active role revoke failed'))
    const { result } = renderHook(() => useLogout())

    await act(async () => {
      await result.current.logout()
    })

    expect(mocks.dispatch).toHaveBeenCalledWith(baseApi.util.resetApiState())
    expect(mocks.dispatch).toHaveBeenCalledWith(clearCredentials())
    expect(window.localStorage.getItem('cauppo_auth_v1')).toBeNull()
    expect(mocks.beginPkceLogout).not.toHaveBeenCalled()
    expect(mocks.navigate).toHaveBeenCalledWith('/login', {
      replace: true,
      state: { authRouteNotice: createSignedOutLoginNotice() },
    })
  })
})
