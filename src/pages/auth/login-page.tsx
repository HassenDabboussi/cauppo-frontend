import { RoutePlaceholder } from '@/routes/route-shell'

export function LoginPage() {
  return (
    <RoutePlaceholder
      description='The login route is now mounted inside the shared auth boundary and ready for the contract-backed sign-in form.'
      eyebrow='Auth'
      routePath='/login'
      supportingCopy='Email/password fields, OAuth entry points, and token exchange logic will attach to this shell without changing the surrounding layout.'
      title='Login Placeholder'
    />
  )
}