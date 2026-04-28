import { Mail, Mailbox, RefreshCcw } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { getFieldDescribedBy } from '@/components/auth/auth-form-field'
import {
  focusField,
  getApiErrorMessage,
  hasFieldErrors,
  isApiError,
  pruneFieldErrors,
  validateEmail,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { useForgotPasswordMutation } from '@/services/api/auth-api'
import {
  createAuthEntryApiErrorState,
  createAuthEntryRuntimeFailureState,
  createAuthEntrySubmittingState,
  createAuthEntryValidationState,
  createScopedAuthEntryState,
  useAuthEntryState,
} from '@/services/auth/auth-entry-state'

type ForgotPasswordFieldName = 'email'

export function ForgotPasswordForm() {
  const [forgotPassword] = useForgotPasswordMutation()
  const { clearEntry, entry, setEntry } = useAuthEntryState('forgot-password')
  const [email, setEmail] = useState('')
  const fieldErrors = entry.fieldErrors as Partial<Record<ForgotPasswordFieldName, string>>
  const isSubmitted = entry.message?.tone === 'success'
  const isBusy = entry.status === 'submitting'

  const setSingleFieldError = () => {
    const nextFieldErrors = pruneFieldErrors<ForgotPasswordFieldName>({
      email: validateEmail(email) ?? undefined,
    })

    if (hasFieldErrors(nextFieldErrors)) {
      setEntry(createAuthEntryValidationState('forgot-password', nextFieldErrors))
      return
    }

    if (entry.errorCode === 'VALIDATION_ERROR') {
      clearEntry()
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextFieldErrors = pruneFieldErrors<ForgotPasswordFieldName>({
      email: validateEmail(email) ?? undefined,
    })

    if (hasFieldErrors(nextFieldErrors)) {
      setEntry(createAuthEntryValidationState('forgot-password', nextFieldErrors))
      focusField('forgot-password-email')
      return
    }

    clearEntry()

    try {
      setEntry(createAuthEntrySubmittingState('forgot-password'))
      await forgotPassword({ email: email.trim() }).unwrap()
      setEntry(
        createScopedAuthEntryState('forgot-password', {
          message: {
            tone: 'success',
            title: 'Check Mailpit or your inbox',
            description:
              'If this account exists, the Zitadel-backed recovery link has been sent. In local development, Mailpit captures that delivery so you can continue the approved reset flow.',
          },
          status: 'continuing',
        }),
      )
    } catch (error) {
      if (isApiError(error)) {
        setEntry(createAuthEntryApiErrorState('forgot-password', error))
        return
      }

      setEntry(
        createAuthEntryRuntimeFailureState(
          'forgot-password',
          getApiErrorMessage(
            error,
            'Recovery is temporarily unavailable. Please retry from this page in a moment.',
          ),
          {
            tone: 'warning',
          },
        ),
      )
    }
  }

  const resetToEntry = () => {
    setEmail('')
    clearEntry()
    requestAnimationFrame(() => {
      focusField('forgot-password-email')
    })
  }

  return (
    <Card className='w-full rounded-3xl border border-border bg-surface/95 text-card-foreground shadow-lg'>
      <CardHeader className='space-y-4 p-6 text-center sm:p-8'>
        <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
          <Mail className='h-7 w-7' aria-hidden='true' />
        </div>
        <div className='space-y-2'>
          <CardTitle className='text-xl font-semibold text-neutral-dark'>Forgot password</CardTitle>
          <CardDescription className='leading-relaxed text-muted-foreground'>
            Start password recovery here. Cauppo submits the request, while Zitadel remains the
            recovery authority behind the reset link you receive.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 px-6 pb-6 sm:px-8 sm:pb-8'>
        <Alert className='border-accent/30 bg-accent/10 text-accent-foreground'>
          <AlertTitle>Mailpit-backed local recovery</AlertTitle>
          <AlertDescription>
            In local development, reset delivery is visible in Mailpit. The browser entry stays on
            Cauppo while the recovery outcome remains Zitadel-backed.
          </AlertDescription>
        </Alert>

        {entry.message && entry.message.tone !== 'success' ? (
          entry.message.tone === 'destructive' ? (
            <Alert variant='destructive'>
              <AlertTitle>{entry.message.title}</AlertTitle>
              <AlertDescription>{entry.message.description}</AlertDescription>
            </Alert>
          ) : (
            <Alert className='border-accent/30 bg-accent/10 text-accent-foreground'>
              <AlertTitle>{entry.message.title}</AlertTitle>
              <AlertDescription>{entry.message.description}</AlertDescription>
            </Alert>
          )
        ) : null}

        {isSubmitted ? (
          <div className='space-y-4 rounded-2xl border border-border bg-muted/40 p-5 text-center'>
            <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <Mailbox className='h-6 w-6' aria-hidden='true' />
            </div>
            <Alert className='border-green-200 bg-green-50 text-green-800'>
              <AlertTitle>{entry.message?.title ?? 'Check your inbox'}</AlertTitle>
              <AlertDescription>{entry.message?.description}</AlertDescription>
            </Alert>
            <div className='grid gap-3 sm:grid-cols-2'>
              <Button className='h-10' onClick={resetToEntry} type='button' variant='outline'>
                <RefreshCcw className='h-4 w-4' aria-hidden='true' />
                <span>Send another link</span>
              </Button>
              <Button asChild className='h-10'>
                <Link to='/login'>Back to login</Link>
              </Button>
            </div>
          </div>
        ) : (
          <form className='space-y-4' noValidate onSubmit={(event) => void handleSubmit(event)}>
            <div className='space-y-2'>
              <Label
                className='text-sm font-medium text-neutral-dark'
                htmlFor='forgot-password-email'
              >
                Email
              </Label>
              <Input
                aria-describedby={getFieldDescribedBy(
                  'forgot-password-email',
                  Boolean(fieldErrors.email),
                  'forgot-password-hint',
                )}
                aria-invalid={Boolean(fieldErrors.email)}
                autoComplete='email'
                className='h-10'
                disabled={isBusy}
                id='forgot-password-email'
                onBlur={setSingleFieldError}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (fieldErrors.email) {
                    const nextEmail = event.target.value
                    const nextFieldErrors = pruneFieldErrors<ForgotPasswordFieldName>({
                      email: validateEmail(nextEmail) ?? undefined,
                    })

                    if (hasFieldErrors(nextFieldErrors)) {
                      setEntry(createAuthEntryValidationState('forgot-password', nextFieldErrors))
                    } else if (entry.errorCode === 'VALIDATION_ERROR') {
                      clearEntry()
                    }
                  }
                }}
                placeholder='you@example.com'
                type='email'
                value={email}
              />
              <p className='text-xs text-muted-foreground' id='forgot-password-hint'>
                If the account exists, Cauppo asks the recovery provider to deliver a reset link.
              </p>
              {fieldErrors.email ? (
                <p className='text-xs text-red-600' id='forgot-password-email-error' role='alert'>
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <Button
              aria-busy={isBusy}
              className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
              disabled={isBusy}
              type='submit'
            >
              {isBusy ? <RefreshCcw className='h-4 w-4 animate-spin' aria-hidden='true' /> : null}
              <span>{isBusy ? 'Sending reset link...' : 'Send reset link'}</span>
            </Button>

            <div className='relative my-1'>
              <div className='absolute inset-0 flex items-center'>
                <Separator />
              </div>
              <div className='relative flex justify-center text-xs'>
                <span className='bg-surface px-2 text-muted-foreground'>
                  Need to sign in instead?
                </span>
              </div>
            </div>

            <Button asChild className='h-10 w-full' variant='outline'>
              <Link to='/login'>Back to login</Link>
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
