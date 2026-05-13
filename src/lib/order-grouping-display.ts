import type { SessionParticipationMode } from '@/contracts/rest/menu.contract'

type GroupingMetadata = {
  participationMode?: SessionParticipationMode
  organizerDisplayName?: string | null
  sessionParticipantCount?: number | null
  participantCount?: number | null
}

export function formatOrderGroupLabel(order: GroupingMetadata) {
  if (order.participationMode === 'SHARED_ORDER') {
    return 'Shared table order'
  }

  return null
}

export function formatParticipantCount(order: GroupingMetadata) {
  const count = order.sessionParticipantCount ?? order.participantCount

  if (!count || count < 1) {
    return null
  }

  return `${count} diner${count === 1 ? '' : 's'}`
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
