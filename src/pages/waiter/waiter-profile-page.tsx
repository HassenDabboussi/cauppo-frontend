import { RoutePlaceholder } from '@/routes/route-shell'

export function WaiterProfilePage() {
  return (
    <RoutePlaceholder
      eyebrow='Coming Soon'
      title='Waiter Profile'
      routePath='/waiter/profile'
      description='View your profile, stats, and manage notification settings.'
      supportingCopy='Profile details, push notification preferences, and sound alert toggles will appear here.'
      skeletonCount={1}
    />
  )
}
