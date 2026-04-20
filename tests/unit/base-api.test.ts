import { configureStore } from '@reduxjs/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { authApi } from '@/services/api/auth-api'
import { baseApi } from '@/services/api/base-api'
import { authReducer, type AuthState } from '@/store/auth-slice'

const selectedRole = {
  roleId: 'role-owner',
  role: 'OWNER' as const,
  contextId: 'organization-123',
  contextType: 'ORGANIZATION' as const,
  contextName: 'Cauppo Ownership Group',
}

const baseAuthState: AuthState = {
  tokenSet: {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    idToken: 'id-token',
    tokenType: 'Bearer',
    scope: 'openid profile',
    accessTokenExpiresAt: '2026-04-20T12:00:00.000Z',
  },
  binding: {
    issuer: 'http://auth.cauppo.localhost',
    subject: 'user-owner-123',
    sid: 'sid-owner-123',
    clientId: 'cauppo-web-pkce',
    authTime: '2026-04-20T11:00:00.000Z',
    sessionExpiresAt: '2026-04-20T19:00:00.000Z',
    refreshExpiresAt: '2026-04-21T11:00:00.000Z',
  },
  roles: [selectedRole],
  activeRole: {
    activeRoleSessionRef: 'ars_owner_123',
    sessionVersion: 1,
    selectedRole,
    createdAt: '2026-04-20T11:00:00.000Z',
    idleExpiresAt: '2026-04-20T19:00:00.000Z',
    absoluteExpiresAt: '2026-04-27T11:00:00.000Z',
  },
  user: {
    id: 'user-owner-123',
    name: 'Owner User',
    email: 'owner@cauppo.test',
    username: 'owner_user',
  },
  recovery: null,
  isInitialized: true,
}

const createStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState: {
      auth: baseAuthState,
    },
  })

const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
}

const activeRoleReadResponse = {
  activeRoleSessionRef: 'ars_owner_123',
  sessionVersion: 1,
  selectedRole,
  createdAt: '2026-04-20T11:00:00.000Z',
  lastVerifiedAt: '2026-04-20T11:05:00.000Z',
  idleExpiresAt: '2026-04-20T19:00:00.000Z',
  absoluteExpiresAt: '2026-04-27T11:00:00.000Z',
}

const activeRoleRefreshRequest = {
  sid: baseAuthState.binding?.sid ?? '',
  clientId: baseAuthState.binding?.clientId ?? '',
  authTime: baseAuthState.binding?.authTime ?? '',
  sessionExpiresAt: baseAuthState.binding?.sessionExpiresAt ?? '',
  refreshExpiresAt: baseAuthState.binding?.refreshExpiresAt ?? '',
}

let fetchMock: ReturnType<typeof vi.fn>
const NativeRequest = Request

const readHeader = (callIndex: number, headerName: string) => {
  const [input, init] = fetchMock.mock.calls[callIndex] ?? []

  if (input instanceof Request) {
    return input.headers.get(headerName)
  }

  return new Headers(init?.headers).get(headerName)
}

const readJsonBody = async (callIndex: number) => {
  const [input, init] = fetchMock.mock.calls[callIndex] ?? []

  if (input instanceof Request) {
    return input.clone().json()
  }

  return JSON.parse(String(init?.body ?? '{}'))
}

describe('baseApi public auth carriers', () => {
  beforeEach(() => {
    fetchMock = vi.fn()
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
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses only the public auth carriers for active-role read and revoke requests', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(activeRoleReadResponse), {
          status: 200,
          headers: jsonHeaders,
        }),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 204,
        }),
      )

    const store = createStore()

    await store.dispatch(authApi.endpoints.activeRoleRead.initiate()).unwrap()
    await store.dispatch(authApi.endpoints.activeRoleRevoke.initiate()).unwrap()

    for (const callIndex of [0, 1]) {
      expect(readHeader(callIndex, 'authorization')).toBe('Bearer access-token')
      expect(readHeader(callIndex, 'x-cauppo-active-role')).toBe('ars_owner_123')
      expect(readHeader(callIndex, 'x-trace-id')).toMatch(/.+/)
      expect(readHeader(callIndex, 'x-cauppo-zitadel-sid')).toBeNull()
      expect(readHeader(callIndex, 'x-cauppo-client-id')).toBeNull()
    }
  })

  it('keeps refresh tuple values in the request body instead of public headers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          activeRoleSessionRef: 'ars_owner_456',
        }),
        {
          status: 200,
          headers: jsonHeaders,
        },
      ),
    )

    const store = createStore()

    await store
      .dispatch(authApi.endpoints.activeRoleRefresh.initiate(activeRoleRefreshRequest))
      .unwrap()

    expect(readHeader(0, 'authorization')).toBe('Bearer access-token')
    expect(readHeader(0, 'x-cauppo-active-role')).toBe('ars_owner_123')
    expect(readHeader(0, 'x-trace-id')).toMatch(/.+/)
    expect(readHeader(0, 'x-cauppo-zitadel-sid')).toBeNull()
    expect(readHeader(0, 'x-cauppo-client-id')).toBeNull()
    await expect(readJsonBody(0)).resolves.toEqual(activeRoleRefreshRequest)
  })
})