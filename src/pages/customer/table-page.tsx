import { useParams } from 'react-router-dom'

import { RoutePlaceholder } from '@/routes/route-shell'

export function TablePage() {
  const { tableId } = useParams<{ tableId: string }>()

  return (
    <RoutePlaceholder
      description='The customer table route now renders inside a mobile-first session shell with top and bottom boundaries ready for session and menu data.'
      eyebrow='Customer'
      routePath={tableId ? `/table/${tableId}` : '/table/:tableId'}
      skeletonCount={4}
      supportingCopy='Table entry, active session state, and menu browsing will attach to this placeholder while keeping the route family layout intact.'
      title='Table Experience Placeholder'
    />
  )
}