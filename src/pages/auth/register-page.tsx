import { AuthShell } from '@/components/auth/auth-shell'
import { RegisterForm } from '@/components/auth/register-form'

export function RegisterPage() {
  return (
    <AuthShell
      description='Create your Cauppo account here. New self-service accounts start with default CUSTOMER access, then return to sign in on /login.'
      title='Create your Cauppo account'
    >
      <RegisterForm />
    </AuthShell>
  )
}
