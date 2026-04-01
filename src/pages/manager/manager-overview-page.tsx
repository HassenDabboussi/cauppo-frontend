import { RoutePlaceholder } from '@/routes/route-shell'

export function ManagerOverviewPage() {
  return (
    <RoutePlaceholder
      description='The manager overview route is mounted in a tablet-first shell with a stable analytics layout boundary and navigation rail.'
      eyebrow='Manager'
      routePath='/manager/overview'
      skeletonCount={4}
      supportingCopy='KPI cards, freshness banners, and analytics content can be added here later without altering the shell or route registration.'
      title='Manager Overview Placeholder'
    />
  )
}