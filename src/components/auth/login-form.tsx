import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import {
  focusField,
  getApiErrorMessage,
  hasFieldErrors,
  isApiError,
  pruneFieldErrors,
  validateEmail,
} from '@/components/auth/auth-helpers'
import { getFieldDescribedBy } from '@/components/auth/auth-form-field'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  createAuthEntryApiErrorState,
  createAuthEntryRuntimeFailureState,
  createAuthEntrySubmittingState,
  createAuthEntryValidationState,
  useAuthEntryState,
} from '@/services/auth/auth-entry-state'
import { useLoginMutation } from '@/services/api/auth-api'
import { setAuthenticatedSession } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'
import type { AuthRouteLocationState, AuthRouteNotice } from '@/types/auth'

type LoginFormProps = {
  initialNotice?: AuthRouteNotice | null
}

type LoginFieldName = 'email' | 'password'

const getNoticeAlertClassName = (tone: AuthRouteNotice['tone']) => {
  switch (tone) {
    case 'info':
      return 'border-primary/20 bg-primary/10 text-card-foreground'
    case 'success':
      return 'border-green-200 bg-green-50 text-green-800'
    case 'warning':
      return 'border-amber-200 bg-amber-50 text-amber-900'
    default:
      return 'border-accent/30 bg-accent/10 text-accent-foreground'
  }
}

export function LoginForm({ initialNotice }: LoginFormProps) {
  const location = useLocation()
  const dispatch = useAppDispatch()
  const [loginUser] = useLoginMutation()
  const { clearEntry, entry, setEntry } = useAuthEntryState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const returnToPath = (location.state as AuthRouteLocationState | null)?.returnToPath ?? null
  const fieldErrors = entry.fieldErrors as Partial<Record<LoginFieldName, string>>
  const isRedirecting = entry.status === 'continuing' || entry.status === 'submitting'

  const validateField = (fieldName: LoginFieldName) => {
    switch (fieldName) {
      case 'email':
        return validateEmail(email)
      case 'password':
        return password.trim().length > 0 ? null : 'Password is required'
      default:
        return null
    }
  }

  const setSingleFieldError = (fieldName: LoginFieldName) => {
    const nextFieldErrors = pruneFieldErrors<LoginFieldName>({
      ...fieldErrors,
      [fieldName]: validateField(fieldName) ?? undefined,
    })

    if (hasFieldErrors(nextFieldErrors)) {
      setEntry(createAuthEntryValidationState('login', nextFieldErrors))
      return
    }

    clearEntry()
  }

  const handleSecureSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = pruneFieldErrors<LoginFieldName>({
      email: validateField('email') ?? undefined,
      password: validateField('password') ?? undefined,
    })

    if (hasFieldErrors(nextErrors)) {
      setEntry(createAuthEntryValidationState('login', nextErrors))
    } else {
      clearEntry()
    }

    const firstInvalidField = (Object.entries(nextErrors).find(([, value]) => value)?.[0] ??
      null) as LoginFieldName | null

    if (firstInvalidField) {
      focusField(firstInvalidField === 'email' ? 'login-email' : 'login-password')
      return
    }

    try {
      setEntry(createAuthEntrySubmittingState('login'))

      const response = await loginUser({
        email: email.trim(),
        password,
      }).unwrap()

      dispatch(
        setAuthenticatedSession({
          tokenSet: response.session.tokenSet,
          binding: response.session.binding,
          roles: [],
          activeRole: null,
          user: response.session.user,
        }),
      )
    } catch (error) {
      if (isApiError(error)) {
        setEntry(createAuthEntryApiErrorState('login', error))
        return
      }

      setEntry(
        createAuthEntryRuntimeFailureState(
          'login',
          getApiErrorMessage(error, 'Unable to start secure sign in right now. Please try again.'),
          {
            title: 'Secure sign-in unavailable',
            tone: 'warning',
          },
        ),
      )
    }
  }

  return (
    <div id='login-form'>
      <Card className='w-full rounded-3xl border border-border bg-surface/95 text-card-foreground shadow-lg'>
        <CardHeader className='space-y-4 p-6 text-center sm:p-8'>
          <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
            <ShieldCheck className='h-7 w-7' aria-hidden='true' />
          </div>
          <div className='space-y-2'>
            <CardTitle className='text-xl font-semibold text-neutral-dark'>Sign in</CardTitle>
            <CardDescription className='leading-relaxed text-muted-foreground'>
              Use your Cauppo account to continue. Email and password stay here, while recovery and
              any approved provider continuation remain secondary on this page.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className='space-y-4 px-6 pb-6 sm:px-8 sm:pb-8'>
          <Alert className='border-accent/20 bg-accent/10 text-accent-foreground'>
            <AlertTitle>Supported sign-in methods</AlertTitle>
            <AlertDescription>
              Start with your Cauppo email and password here. If an approved provider continuation
              is available, it stays a secondary option on this page.
            </AlertDescription>
          </Alert>

          {returnToPath ? (
            <Alert className='border-border bg-muted/70 text-muted-foreground'>
              <AlertTitle>Continue where you left off</AlertTitle>
              <AlertDescription>
                Finish signing in and Cauppo will resume your previous route when the secure
                continuation completes.
              </AlertDescription>
            </Alert>
          ) : null}

          {entry.message && entry.message.tone === 'success' ? (
            <Alert className='border-green-200 bg-green-50 text-green-800'>
              <AlertTitle>{entry.message.title}</AlertTitle>
              <AlertDescription>{entry.message.description}</AlertDescription>
            </Alert>
          ) : initialNotice ? (
            <div className='space-y-2'>
              {initialNotice.badge ? (
                <Badge
                  className='w-fit border-primary/15 bg-primary/10 text-primary'
                  variant='secondary'
                >
                  {initialNotice.badge}
                </Badge>
              ) : null}
              {initialNotice.tone === 'destructive' ? (
                <Alert variant='destructive'>
                  <AlertTitle>{initialNotice.title}</AlertTitle>
                  <AlertDescription>{initialNotice.description}</AlertDescription>
                </Alert>
              ) : (
                <Alert className={getNoticeAlertClassName(initialNotice.tone)}>
                  <AlertTitle>{initialNotice.title}</AlertTitle>
                  <AlertDescription>{initialNotice.description}</AlertDescription>
                </Alert>
              )}
            </div>
          ) : null}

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

          <form
            className='space-y-4'
            noValidate
            onSubmit={(event) => void handleSecureSignIn(event)}
          >
            <div className='space-y-2'>
              <Label className='text-sm font-medium text-neutral-dark' htmlFor='login-email'>
                Email
              </Label>
              <Input
                aria-describedby={getFieldDescribedBy('login-email', Boolean(fieldErrors.email))}
                aria-invalid={Boolean(fieldErrors.email)}
                autoComplete='email'
                className='h-10'
                disabled={isRedirecting}
                id='login-email'
                onBlur={() => setSingleFieldError('email')}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (fieldErrors.email) {
                    setSingleFieldError('email')
                  }
                }}
                placeholder='you@example.com'
                type='email'
                value={email}
              />
              {fieldErrors.email ? (
                <p className='text-xs text-red-600' id='login-email-error' role='alert'>
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div className='space-y-2'>
              <div className='flex items-center justify-between gap-3'>
                <Label className='text-sm font-medium text-neutral-dark' htmlFor='login-password'>
                  Password
                </Label>
                <Button asChild className='h-auto px-0 text-xs' variant='link'>
                  <Link to='/forgot-password'>Forgot password?</Link>
                </Button>
              </div>
              <div className='relative'>
                <Input
                  aria-describedby={getFieldDescribedBy(
                    'login-password',
                    Boolean(fieldErrors.password),
                    'login-password-hint',
                  )}
                  aria-invalid={Boolean(fieldErrors.password)}
                  autoComplete='current-password'
                  className='h-10 pr-10'
                  disabled={isRedirecting}
                  id='login-password'
                  onBlur={() => setSingleFieldError('password')}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    if (fieldErrors.password) {
                      setSingleFieldError('password')
                    }
                  }}
                  placeholder='Enter your password'
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                />
                <Button
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className='absolute right-1 top-1 h-8 w-8 text-neutral-500 hover:text-neutral-dark'
                  disabled={isRedirecting}
                  size='icon'
                  type='button'
                  variant='ghost'
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? <EyeOff aria-hidden='true' /> : <Eye aria-hidden='true' />}
                </Button>
              </div>
              <p className='text-xs text-muted-foreground' id='login-password-hint'>
                Forgot your password? Recovery starts here and returns you to this sign-in page.
              </p>
              {fieldErrors.password ? (
                <p className='text-xs text-red-600' id='login-password-error' role='alert'>
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <div className='flex items-center justify-between gap-3 text-sm'>
              <span className='text-xs text-muted-foreground'>
                Sign in continues through Cauppo&apos;s app-owned browser entry and the approved
                secure handoff.
              </span>
            </div>

            <Button
              aria-busy={isRedirecting}
              className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
              disabled={isRedirecting}
              type='submit'
            >
              {isRedirecting ? (
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              ) : null}
              <span>{isRedirecting ? 'Continuing securely...' : 'Continue to secure sign in'}</span>
            </Button>
          </form>

          <div className='relative my-1'>
            <div className='absolute inset-0 flex items-center'>
              <Separator />
            </div>
            <div className='relative flex justify-center text-xs'>
              <span className='bg-surface px-2 text-muted-foreground'>Need account help?</span>
            </div>
          </div>

          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            <Button asChild className='h-10' variant='outline'>
              <Link to='/register'>Create account</Link>
            </Button>
            <Button asChild className='h-10' variant='outline'>
              <Link to='/forgot-password'>Forgot password</Link>
            </Button>
          </div>

          <div className='rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground'>
            New to Cauppo?{' '}
            <Button asChild className='h-auto px-0 text-sm font-medium' variant='link'>
              <Link to='/register'>Create account</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
