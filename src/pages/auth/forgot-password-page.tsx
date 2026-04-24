import { useEffect, useState } from 'react'

import { Loader2, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'

import { AuthFormField, getFieldDescribedBy } from '@/components/auth/auth-form-field'
import { focusField, validateEmail } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useForgotPasswordMutation } from '@/services/api/auth-api'

type ForgotPasswordFieldName = 'email'

export function ForgotPasswordPage() {
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation()
  const [email, setEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ForgotPasswordFieldName, string>>>(
    {},
  )
  const [isSuccess, setIsSuccess] = useState(false)

  useEffect(() => {
    if (!isSuccess) {
      focusField('forgot-password-email')
    }
  }, [isSuccess])

  const handleFieldBlur = (value: string) => {
    const nextError = validateEmail(value)

    setFieldErrors({
      email: nextError ?? undefined,
    })
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextError = validateEmail(email)

    setFieldErrors({
      email: nextError ?? undefined,
    })

    if (nextError) {
      focusField('forgot-password-email')
      return
    }

    try {
      await forgotPassword({ email: email.trim() }).unwrap()
    } catch {
      // Preserve the non-disclosing UX by always transitioning to the generic success state.
    }

    setIsSuccess(true)
  }

  return (
    <AuthShell
      description="Enter your email address and we'll send you a recovery link."
      title='Reset your password'
    >
      <Card className='w-full rounded-lg border-border bg-surface shadow-sm'>
        {isSuccess ? (
          <CardContent className='space-y-6 px-8 pb-8 pt-8 text-center'>
            <div aria-live='polite' className='space-y-4'>
              <div className='mx-auto flex h-12 w-12 items-center justify-center text-primary'>
                <Mail className='h-12 w-12' aria-hidden='true' />
              </div>
              <div className='space-y-2'>
                <h2 className='text-xl font-semibold text-neutral-dark'>Check your inbox</h2>
                <p className='text-sm leading-relaxed text-muted-foreground'>
                  If an account with this email exists, we&apos;ve sent a recovery link. Check your
                  spam folder if you don&apos;t see it within a few minutes.
                </p>
              </div>
            </div>

            <div className='space-y-3'>
              <Button
                className='w-full'
                onClick={() => setIsSuccess(false)}
                type='button'
                variant='ghost'
              >
                Resend link
              </Button>
              <Link
                className='inline-flex text-sm text-primary underline-offset-4 hover:underline'
                to='/login'
              >
                Back to login
              </Link>
            </div>
          </CardContent>
        ) : (
          <>
            <CardHeader className='space-y-2 pb-4'>
              <CardTitle className='text-xl font-semibold text-neutral-dark'>
                Reset your password
              </CardTitle>
              <CardDescription className='text-sm leading-relaxed text-muted-foreground'>
                Enter your email address and we&apos;ll send you a recovery link.
              </CardDescription>
            </CardHeader>
            <CardContent className='px-8 pb-8'>
              <form className='space-y-4' onSubmit={handleSubmit} noValidate>
                <AuthFormField
                  error={fieldErrors.email}
                  id='forgot-password-email'
                  label='Email'
                  required
                >
                  <Input
                    aria-describedby={getFieldDescribedBy(
                      'forgot-password-email',
                      Boolean(fieldErrors.email),
                    )}
                    aria-invalid={Boolean(fieldErrors.email)}
                    autoComplete='email'
                    disabled={isLoading}
                    id='forgot-password-email'
                    onBlur={() => handleFieldBlur(email)}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (fieldErrors.email) {
                        handleFieldBlur(event.target.value)
                      }
                    }}
                    placeholder='you@example.com'
                    type='email'
                    value={email}
                  />
                </AuthFormField>

                <Button
                  aria-busy={isLoading}
                  className='h-10 w-full'
                  disabled={isLoading}
                  type='submit'
                >
                  {isLoading ? (
                    <>
                      <Loader2 className='mr-2 h-4 w-4 animate-spin' aria-hidden='true' />
                      Sending...
                    </>
                  ) : (
                    'Send Reset Link'
                  )}
                </Button>

                <div className='text-center'>
                  <Link
                    className='inline-flex text-sm text-primary underline-offset-4 hover:underline'
                    to='/login'
                  >
                    Back to login
                  </Link>
                </div>
              </form>
            </CardContent>
          </>
        )}
      </Card>
    </AuthShell>
  )
}
