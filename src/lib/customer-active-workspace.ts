import type { TableSessionParticipantRole } from '@/contracts/rest/menu.contract'

const customerActiveWorkspaceKey = 'cauppo_customer_active_workspace_v1'
const customerActiveWorkspaceEvent = 'cauppo:customer-active-workspace'

export type CustomerActiveWorkspace = {
  participantRole: TableSessionParticipantRole | null
  restaurantName: string | null
  tableId: string
  tableNumber: string | null
  tableSessionId: string
  updatedAt: string
}

const isBrowser = () => typeof window !== 'undefined'

const emitWorkspaceChange = () => {
  if (isBrowser()) {
    window.dispatchEvent(new Event(customerActiveWorkspaceEvent))
  }
}

export const readCustomerActiveWorkspace = (): CustomerActiveWorkspace | null => {
  if (!isBrowser()) {
    return null
  }

  try {
    const rawValue = window.localStorage.getItem(customerActiveWorkspaceKey)

    if (!rawValue) {
      return null
    }

    const parsed = JSON.parse(rawValue) as Partial<CustomerActiveWorkspace>

    if (
      typeof parsed.tableId !== 'string' ||
      parsed.tableId.length === 0 ||
      typeof parsed.tableSessionId !== 'string' ||
      parsed.tableSessionId.length === 0
    ) {
      return null
    }

    return {
      participantRole: parsed.participantRole ?? null,
      restaurantName: parsed.restaurantName ?? null,
      tableId: parsed.tableId,
      tableNumber: parsed.tableNumber ?? null,
      tableSessionId: parsed.tableSessionId,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export const writeCustomerActiveWorkspace = (
  workspace: Omit<CustomerActiveWorkspace, 'updatedAt'>,
) => {
  if (!isBrowser()) {
    return
  }

  window.localStorage.setItem(
    customerActiveWorkspaceKey,
    JSON.stringify({
      ...workspace,
      updatedAt: new Date().toISOString(),
    } satisfies CustomerActiveWorkspace),
  )
  emitWorkspaceChange()
}

export const clearCustomerActiveWorkspace = (
  tableId?: string | null,
  tableSessionId?: string | null,
) => {
  if (!isBrowser()) {
    return
  }

  const current = readCustomerActiveWorkspace()

  if (tableId && current?.tableId !== tableId) {
    return
  }

  if (tableSessionId && current?.tableSessionId !== tableSessionId) {
    return
  }

  window.localStorage.removeItem(customerActiveWorkspaceKey)
  emitWorkspaceChange()
}

export const subscribeCustomerActiveWorkspace = (callback: () => void) => {
  if (!isBrowser()) {
    return () => {}
  }

  window.addEventListener(customerActiveWorkspaceEvent, callback)
  window.addEventListener('storage', callback)

  return () => {
    window.removeEventListener(customerActiveWorkspaceEvent, callback)
    window.removeEventListener('storage', callback)
  }
}
