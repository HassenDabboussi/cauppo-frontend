import { RoutePlaceholder } from '@/routes/route-shell'

export function RolePickerPage() {
  return (
    <RoutePlaceholder
      description='The role selection handoff is mounted and ready to consume the auth session’s `roles` payload once backend integration lands.'
      eyebrow='Shared S5'
      routePath='/role-picker'
      supportingCopy='Multi-role selection, empty-role handling, and temp-token validation can attach to this screen without changing the shared shell.'
      title='Role Picker Placeholder'
    />
  )
}