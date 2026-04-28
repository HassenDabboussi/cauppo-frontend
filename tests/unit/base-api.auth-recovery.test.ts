import { configureStore } from '@reduxjs/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { authApi } from '@/services/api/auth-api'
import { baseApi } from '@/services/api/base-api'
import { authReducer, setAuthenticatedSession } from '@/store/auth-slice'
import type { ActiveRoleSessionSummary, AuthBindingProof, PkceTokenSet } from '@/types/auth'

const NativeRequest = Request

const makeTokenSet = (accessToken: string): PkceTokenSet => ({
  accessToken,
  refreshToken: `${accessToken}-refresh`,
  idToken: `${accessToken}-id`,
  tokenType: 'Bearer',
  scope: 'openid profile email',
  accessTokenExpiresAt: '2026-05-03T11:15:17.000Z',
})

const makeBinding = (id: string): AuthBindingProof => ({
  issuer: 'http://auth.cauppo.localhost',
  subject: `subject-${id}`,
  sid: `sid-${id}`,
  clientId: `client-${id}`,
  authTime: '2026-04-26T11:15:17.000Z',
  sessionExpiresAt: '2026-05-03T11:15:17.000Z',
  refreshExpiresAt: '2026-05-03T11:15:17.000Z',
})

const makeActiveRole = (activeRoleSessionRef: string): ActiveRoleSessionSummary => ({
  activeRoleSessionRef,
  sessionVersion: 1,
  selectedRole: {
    roleId: '22222222-2222-4222-8222-222222222222',
    role: 'OWNER',
    contextId: '33333333-3333-4333-8333-333333333333',
    contextType: 'ORGANIZATION',
    contextName: 'Cauppo Test Ownership Group',
  },
  createdAt: '2026-04-26T11:15:18.882Z',
  idleExpiresAt: '2026-04-26T19:15:25.476Z',
  absoluteExpiresAt: '2026-05-03T11:15:17.000Z',
})

const createStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })

const dispatchAuthenticatedSession = (
  store: ReturnType<typeof createStore>,
  input: { id: string; activeRoleSessionRef?: string | null },
) => {
  store.dispatch(
    setAuthenticatedSession({
      tokenSet: makeTokenSet(`access-${input.id}`),
      binding: makeBinding(input.id),
      roles: [],
      activeRole: input.activeRoleSessionRef
        ? makeActiveRole(input.activeRoleSessionRef)
        : null,
      user: {
        id: `user-${input.id}`,
        name: 'Test Owner',
        email: 'test@cauppo.com',
        username: 'test-owner',
      },
    }),
  )
}

const createDeferredFetch = () => {
  let resolveFetch!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    resolveFetch = resolve
  })

  vi.stubGlobal('fetch', vi.fn(() => promise))

  return { resolveFetch }
}

const activeRoleRejectedResponse = () =>
  new Response(
    JSON.stringify({
      error: {
        code: 'ACTIVE_ROLE_REQUIRED',
        message: 'An active role session is required for this request.',
      },
      traceId: 'trace-active-role-rejected',
      timestamp: '2026-04-26T11:15:17.000Z',
      path: '/v1/auth/active-role',
    }),
    {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    },
  )

describe('baseApi auth recovery', () => {
  beforeEach(() => {
    vi.useRealTimers()
    vi.stubGlobal(
      'Request',
      class extends NativeRequest {
        constructor(
          input: ConstructorParameters<typeof Request>[0],
          init?: ConstructorParameters<typeof Request>[1],
        ) {
          super(
            typeof input === 'string' && input.startsWith('/')
              ? new URL(input, 'http://localhost').toString()
              : input,
            init,
          )
        }
      },
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps current active-role recovery behavior for the same authenticated request', async () => {
    const store = createStore()
    const { resolveFetch } = createDeferredFetch()

    dispatchAuthenticatedSession(store, {
      id: 'owner-session',
      activeRoleSessionRef: 'ars-owner-session',
    })

    const request = store.dispatch(authApi.endpoints.activeRoleRead.initiate())
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))

    resolveFetch(activeRoleRejectedResponse())
    await request

    expect(store.getState().auth.activeRole).toBeNull()
    expect(store.getState().auth.recovery?.title).toBe('Session Expired')
  })

  it('ignores late active-role recovery from a previous owner session after a fresh login', async () => {
    const store = createStore()
    const { resolveFetch } = createDeferredFetch()

    dispatchAuthenticatedSession(store, {
      id: 'old-owner-session',
      activeRoleSessionRef: 'ars-old-owner-session',
    })

    const request = store.dispatch(authApi.endpoints.activeRoleRead.initiate())
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))

    dispatchAuthenticatedSession(store, {
      id: 'fresh-owner-login',
      activeRoleSessionRef: null,
    })

    resolveFetch(activeRoleRejectedResponse())
    await request

    expect(store.getState().auth.tokenSet?.accessToken).toBe('access-fresh-owner-login')
    expect(store.getState().auth.binding?.sid).toBe('sid-fresh-owner-login')
    expect(store.getState().auth.activeRole).toBeNull()
    expect(store.getState().auth.recovery).toBeNull()
  })

  it('does not open login recovery for a stale bearer endpoint after local sign-out', async () => {
    const store = createStore()
    vi.stubGlobal('fetch', vi.fn())

    const request = store.dispatch(authApi.endpoints.myRoles.initiate())
    await request

    expect(fetch).not.toHaveBeenCalled()
    expect(store.getState().auth.recovery).toBeNull()
  })

  it('does not open active-role recovery before the fresh login chooses a role', async () => {
    const store = createStore()
    vi.stubGlobal('fetch', vi.fn())

    dispatchAuthenticatedSession(store, {
      id: 'fresh-owner-login',
      activeRoleSessionRef: null,
    })

    const request = store.dispatch(authApi.endpoints.activeRoleRead.initiate())
    await request

    expect(fetch).not.toHaveBeenCalled()
    expect(store.getState().auth.tokenSet?.accessToken).toBe('access-fresh-owner-login')
    expect(store.getState().auth.activeRole).toBeNull()
    expect(store.getState().auth.recovery).toBeNull()
  })
})
