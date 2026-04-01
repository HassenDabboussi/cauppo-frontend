import { RoutePlaceholder } from '@/routes/route-shell'

export function OwnerOverviewPage() {
  return (
    <RoutePlaceholder
      description='The owner overview route is registered inside a top-nav executive shell with room for aggregate cross-location analytics.'
      eyebrow='Owner'
      routePath='/owner/overview'
      skeletonCount={4}
      supportingCopy='Organization-level KPIs, location filters, and ownership flows can attach here without structural rewrites to the route family shell.'
      title='Owner Overview Placeholder'
    />
  )
}