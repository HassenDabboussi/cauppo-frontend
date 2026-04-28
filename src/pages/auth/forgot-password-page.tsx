import { AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export function ForgotPasswordPage() {
  return (
    <AuthShell
      description='Request a Zitadel-backed recovery link here. In local development, Mailpit makes delivery explicit while Cauppo keeps the browser entry on this page.'
      title='Recover your password'
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}
