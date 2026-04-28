import { AuthShell } from '@/components/auth/auth-shell'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'

export function ResetPasswordPage() {
  return (
    <AuthShell
      description='Validate your recovery link here, complete the Zitadel-backed reset, and then return to /login with an explicit success state.'
      title='Reset your password'
    >
      <ResetPasswordForm />
    </AuthShell>
  )
}
