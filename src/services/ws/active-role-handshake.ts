export type ActiveRoleWebSocketHandshake = {
  headers: {
    Authorization: string
    'X-Cauppo-Active-Role': string
  }
}

export const buildActiveRoleWebSocketHandshake = (input: {
  accessToken: string | null
  activeRoleSessionRef: string | null
}) => {
  const accessToken = input.accessToken?.trim() ?? ''
  const activeRoleSessionRef = input.activeRoleSessionRef?.trim() ?? ''

  if (!accessToken || !activeRoleSessionRef) {
    throw new Error('An eligible websocket handshake requires both bearer and active role state.')
  }

  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Cauppo-Active-Role': activeRoleSessionRef,
    },
  } satisfies ActiveRoleWebSocketHandshake
}