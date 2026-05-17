import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getLoginNoticeFromSearch, refreshPkceTokenSet } from '@/services/auth/zitadel-auth'

const encodeBase64Url = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')

const createIdToken = (payload: Record<string, unknown>) =>
  `${encodeBase64Url({ alg: 'none', typ: 'JWT' })}.${encodeBase64Url(payload)}.`

describe('zitadel auth refresh helpers', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.restoreAllMocks()
    fetchMock.mockReset()

    vi.stubGlobal('fetch', fetchMock)
    vi.setSystemTime(new Date('2026-04-25T10:00:00Z'))
  })

  it('refreshes a browser token set through OIDC discovery and builds the active-role binding proof', async () => {
    const idToken = createIdToken({
      iss: 'http://auth.cauppo.localhost',
      sub: 'zitadel-user-id',
      sid: 'zitadel-session-id',
      iat: 1_777_110_000,
    })

    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token_endpoint: 'http://auth.cauppo.localhost/oauth/v2/token',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'new-access-token',
            refresh_token: 'new-refresh-token',
            id_token: idToken,
            expires_in: 900,
            token_type: 'Bearer',
          }),
          { status: 200 },
        ),
      )

    const result = await refreshPkceTokenSet('old-refresh-token')

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://auth.cauppo.localhost/oauth/v2/token',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('grant_type=refresh_token'),
      }),
    )
    expect(result.tokenSet).toMatchObject({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      idToken,
      tokenType: 'Bearer',
    })
    expect(result.binding).toMatchObject({
      issuer: 'http://auth.cauppo.localhost',
      subject: 'zitadel-user-id',
      sid: 'zitadel-session-id',
    })
  })

  it('keeps the app-only logout notice parser', () => {
    expect(getLoginNoticeFromSearch('?logout=1')).toBe('You have been signed out safely.')
    expect(getLoginNoticeFromSearch('?logout=0')).toBeNull()
  })
})
