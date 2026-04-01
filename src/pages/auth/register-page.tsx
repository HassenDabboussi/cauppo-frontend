import { RoutePlaceholder } from '@/routes/route-shell'

export function RegisterPage() {
  return (
    <RoutePlaceholder
      description='The registration route is registered and keeps the mobile-first auth layout stable for the upcoming account-creation form.'
      eyebrow='Auth'
      routePath='/register'
      supportingCopy='Validation, password strength guidance, and onboarding contract wiring can land here without structural rewrites.'
      title='Register Placeholder'
    />
  )
}