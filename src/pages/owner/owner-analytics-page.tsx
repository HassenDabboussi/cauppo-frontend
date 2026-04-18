import {
  OwnerAnalyticsPanel,
  useOwnerAnalyticsPanelState,
} from '@/components/owner/owner-analytics-panel'

export function OwnerAnalyticsPage() {
  const analyticsState = useOwnerAnalyticsPanelState()

  return <OwnerAnalyticsPanel state={analyticsState} variant='standalone' />
}
