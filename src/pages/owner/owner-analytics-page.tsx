import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

import {
  type DashboardPeriod,
  OwnerAnalyticsPanel,
  useOwnerAnalyticsPanelState,
} from '@/components/owner/owner-analytics-panel'

const validPeriods = new Set<DashboardPeriod>(['today', 'week', 'month'])

export function OwnerAnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialPeriod = searchParams.get('period')
  const initialRestaurantId = searchParams.get('restaurantId')?.trim() || undefined
  const analyticsState = useOwnerAnalyticsPanelState({
    initialPeriod:
      initialPeriod && validPeriods.has(initialPeriod as DashboardPeriod)
        ? (initialPeriod as DashboardPeriod)
        : 'today',
    initialRestaurantId,
  })

  useEffect(() => {
    const nextParams = new URLSearchParams()
    nextParams.set('period', analyticsState.period)

    if (analyticsState.selectedRestaurantId) {
      nextParams.set('restaurantId', analyticsState.selectedRestaurantId)
    }

    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true })
    }
  }, [analyticsState.period, analyticsState.selectedRestaurantId, searchParams, setSearchParams])

  return <OwnerAnalyticsPanel state={analyticsState} variant='standalone' />
}
