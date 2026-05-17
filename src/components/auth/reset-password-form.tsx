import { AlertTriangle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { AuthFormField, getFieldDescribedBy } from '@/components/auth/auth-form-field'
import {
  createPasswordResetCompleteLoginNotice,
  focusField,
  getApiErrorMessage,
  getPasswordStrength,
  hasFieldErrors,
  isApiError,
  pruneFieldErrors,
  validatePassword,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useResetPasswordMutation, useResetPasswordValidateQuery } from '@/services/api/auth-api'
import {
  createAuthEntryApiErrorState,
  createAuthEntryRuntimeFailureState,
  createAuthEntrySubmittingState,
  createAuthEntryValidationState,
  createScopedAuthEntryState,
  useAuthEntryState,
} from '@/services/auth/auth-entry-state'

type ResetPasswordFieldName = 'password' | 'confirmPassword'

const INVALID_LINK_COPY = {
  description:
    'This reset continuation is malformed or no longer available. Request a new Zitadel-backed link to continue.',
  title: 'Reset link invalid',
}

const EXPIRED_LINK_COPY = {
  description:
    'This reset continuation has expired or was already used. Request a fresh link from the Cauppo recovery page.',
  title: 'Reset link expired',
}

const getInvalidStateCopy = (message: string | null) => {
  const normalizedMessage = message?.toLowerCase() ?? ''

  if (
    normalizedMessage.includes('expired') ||
    normalizedMessage.includes('used') ||
    normalizedMessage.includes('invalid_grant')
  ) {
    return EXPIRED_LINK_COPY
  }

  return INVALID_LINK_COPY
}

export function ResetPasswordForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const hasToken = token.length > 0
  const [resetPassword] = useResetPasswordMutation()
  const { clearEntry, entry, setEntry } = useAuthEntryState('reset-password')
  const {
    data: validationResult,
    error: validationError,
    isFetching,
    isLoading,
    refetch,
  } = useResetPasswordValidateQuery({ token }, { skip: !hasToken })
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [confirmTouched, setConfirmTouched] = useState(false)
  const fieldErrors = entry.fieldErrors as Partial<Record<ResetPasswordFieldName, string>>
  const passwordStrength = useMemo(() => getPasswordStrength(password), [password])

  const validationErrorMessage =
    validationResult && !validationResult.valid
      ? validationResult.error
      : isApiError(validationError)
        ? validationError.message
        : null
  const invalidStateCopy = getInvalidStateCopy(validationErrorMessage)
  const isLinkValid = validationResult?.valid === true
  const isLinkInvalid = !hasToken || Boolean(validationError) || validationResult?.valid === false
  const isValidating = isLoading || isFetching
  const isBusy = entry.status === 'submitting'
  const isSuccess = entry.message?.tone === 'success'
  const passwordsMatch =
    confirmTouched && confirmPassword.length > 0 && confirmPassword === password

  const validateField = (fieldName: ResetPasswordFieldName) => {
    if (fieldName === 'password') {
      return validatePassword(password)
    }

    if (!confirmPassword) {
      return 'Confirm your new password'
    }

    if (confirmPassword !== password) {
      return 'Passwords do not match'
    }

    return null
  }

  const setSingleFieldError = (fieldName: ResetPasswordFieldName) => {
    const nextFieldErrors = pruneFieldErrors<ResetPasswordFieldName>({
      ...fieldErrors,
      [fieldName]: validateField(fieldName) ?? undefined,
    })

    if (hasFieldErrors(nextFieldErrors)) {
      setEntry(createAuthEntryValidationState('reset-password', nextFieldErrors))
      return
    }

    if (entry.errorCode === 'VALIDATION_ERROR') {
      clearEntry()
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextFieldErrors = pruneFieldErrors<ResetPasswordFieldName>({
      password: validateField('password') ?? undefined,
      confirmPassword: validateField('confirmPassword') ?? undefined,
    })

    setConfirmTouched(true)

    if (hasFieldErrors(nextFieldErrors)) {
      setEntry(createAuthEntryValidationState('reset-password', nextFieldErrors))
      const firstInvalidField = Object.keys(nextFieldErrors)[0] as ResetPasswordFieldName
      focusField(firstInvalidField === 'password' ? 'reset-password' : 'reset-confirm-password')
      return
    }

    clearEntry()

    try {
      setEntry(createAuthEntrySubmittingState('reset-password'))
      await resetPassword({ token, newPassword: password }).unwrap()
      setEntry(
        createScopedAuthEntryState('reset-password', {
          message: {
            tone: 'success',
            title: 'Password reset complete',
            description:
              'Your password was updated through the approved recovery flow. Return to /login to continue sign-in with the new password.',
          },
          status: 'continuing',
        }),
      )
    } catch (error) {
      if (isApiError(error)) {
        setEntry(createAuthEntryApiErrorState('reset-password', error))
        return
      }

      setEntry(
        createAuthEntryRuntimeFailureState(
          'reset-password',
          getApiErrorMessage(
            error,
            'The recovery provider could not finish this reset. Retry while the link remains valid or request a fresh link.',
          ),
          {
            tone: 'warning',
          },
        ),
      )
    }
  }

  const handleBackToLogin = () => {
    navigate('/login', {
      replace: true,
      state: { authRouteNotice: createPasswordResetCompleteLoginNotice() },
    })
  }

  const retryValidation = () => {
    void refetch()
  }

  return (
    <Card className='w-full rounded-3xl border border-border bg-surface/95 text-card-foreground shadow-lg'>
      {isValidating ? (
        <CardContent className='space-y-5 px-6 py-6 sm:px-8 sm:py-8'>
          <div className='flex items-center justify-between gap-3'>
            <Badge variant='secondary'>Validating link</Badge>
            <Loader2 className='h-4 w-4 animate-spin text-primary' aria-hidden='true' />
          </div>
          <div className='space-y-3'>
            <Skeleton className='h-7 w-40 rounded-full' />
            <Skeleton className='h-4 w-full' />
            <Skeleton className='h-4 w-5/6' />
          </div>
          <div className='space-y-3 rounded-2xl border border-border bg-muted/30 p-4'>
            <Skeleton className='h-10 w-full' />
            <Skeleton className='h-10 w-full' />
            <Skeleton className='h-11 w-full' />
          </div>
        </CardContent>
      ) : isLinkInvalid ? (
        <CardContent className='space-y-5 px-6 py-6 sm:px-8 sm:py-8'>
          <div className='flex items-center gap-3'>
            <Badge variant='outline'>Link check failed</Badge>
          </div>
          <Alert variant='destructive'>
            <AlertTriangle className='h-4 w-4' />
            <AlertTitle>{invalidStateCopy.title}</AlertTitle>
            <AlertDescription>
              {invalidStateCopy.description}
              {validationErrorMessage ? ` ${validationErrorMessage}` : ''}
            </AlertDescription>
          </Alert>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Button asChild className='h-10'>
              <Link to='/forgot-password'>Request new link</Link>
            </Button>
            <Button asChild className='h-10' variant='outline'>
              <Link to='/login'>Back to login</Link>
            </Button>
          </div>
        </CardContent>
      ) : isSuccess ? (
        <CardContent className='space-y-5 px-6 py-6 sm:px-8 sm:py-8'>
          <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
            <CheckCircle2 className='h-7 w-7' aria-hidden='true' />
          </div>
          <Alert className='border-green-200 bg-green-50 text-green-800'>
            <AlertTitle>{entry.message?.title ?? 'Password reset complete'}</AlertTitle>
            <AlertDescription>{entry.message?.description}</AlertDescription>
          </Alert>
          <Button
            className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
            onClick={handleBackToLogin}
            type='button'
          >
            Back to login
          </Button>
        </CardContent>
      ) : isLinkValid ? (
        <>
          <CardHeader className='space-y-4 p-6 sm:p-8'>
            <div className='flex items-start justify-between gap-3'>
              <div className='space-y-2'>
                <div className='flex items-center gap-3'>
                  <div className='flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
                    <KeyRound className='h-7 w-7' aria-hidden='true' />
                  </div>
                  <Badge variant='secondary'>Validated</Badge>
                </div>
                <div>
                  <CardTitle className='text-xl font-semibold text-neutral-dark'>
                    Set a new password
                  </CardTitle>
                  <CardDescription className='mt-2 leading-relaxed text-muted-foreground'>
                    This reset link is valid for {validationResult.emailHint}. Enter a new password,
                    then return to /login to continue securely.
                  </CardDescription>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className='space-y-4 px-6 pb-6 sm:px-8 sm:pb-8'>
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

            <form className='space-y-4' noValidate onSubmit={(event) => void handleSubmit(event)}>
              <AuthFormField
                description={
                  <>
                    <div aria-hidden='true' className='mt-2 flex gap-1'>
                      {[1, 2, 3, 4].map((index) => (
                        <div
                          className={
                            passwordStrength.score >= index && passwordStrength.score === 1
                              ? 'h-1 flex-1 rounded bg-red-400 transition-colors duration-200'
                              : passwordStrength.score >= index && passwordStrength.score === 2
                                ? 'h-1 flex-1 rounded bg-amber-400 transition-colors duration-200'
                                : passwordStrength.score >= index && passwordStrength.score >= 3
                                  ? 'h-1 flex-1 rounded bg-primary transition-colors duration-200'
                                  : 'h-1 flex-1 rounded bg-border transition-colors duration-200'
                          }
                          key={index}
                        />
                      ))}
                    </div>
                    <p
                      className='mt-1 text-xs text-neutral-500'
                      id='reset-password-strength'
                      aria-live='polite'
                    >
                      {passwordStrength.label}
                    </p>
                    <ul className='mt-1 space-y-0.5 text-xs' aria-live='polite'>
                      {[
                        [passwordStrength.hasMinLength, 'At least 8 characters'],
                        [passwordStrength.hasUpper, 'One uppercase letter'],
                        [passwordStrength.hasNumber, 'One number'],
                        [passwordStrength.hasSpecial, 'One special character'],
                      ].map(([met, label]) => (
                        <li
                          className={met ? 'text-primary' : 'text-neutral-500/70'}
                          key={label as string}
                        >
                          {met ? '✓' : '◯'} {label}
                        </li>
                      ))}
                    </ul>
                  </>
                }
                error={fieldErrors.password}
                id='reset-password'
                label='New password'
                required
              >
                <div className='relative'>
                  <Input
                    aria-describedby={getFieldDescribedBy(
                      'reset-password',
                      Boolean(fieldErrors.password),
                      'reset-password-strength',
                    )}
                    aria-invalid={Boolean(fieldErrors.password)}
                    autoComplete='new-password'
                    className='pr-10'
                    disabled={isBusy}
                    id='reset-password'
                    onBlur={() => setSingleFieldError('password')}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      if (fieldErrors.password) {
                        setSingleFieldError('password')
                      }
                      if (confirmTouched && confirmPassword) {
                        setSingleFieldError('confirmPassword')
                      }
                    }}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                  />
                  <Button
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className='absolute right-1 top-1 h-8 w-8 p-0 text-neutral-500 hover:text-neutral-dark'
                    disabled={isBusy}
                    onClick={() => setShowPassword((current) => !current)}
                    size='icon'
                    type='button'
                    variant='ghost'
                  >
                    {showPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
                  </Button>
                </div>
              </AuthFormField>

              <AuthFormField
                error={fieldErrors.confirmPassword}
                id='reset-confirm-password'
                label='Confirm new password'
                required
              >
                <Input
                  aria-describedby={getFieldDescribedBy(
                    'reset-confirm-password',
                    Boolean(fieldErrors.confirmPassword),
                  )}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  autoComplete='new-password'
                  disabled={isBusy}
                  id='reset-confirm-password'
                  onBlur={() => {
                    setConfirmTouched(true)
                    setSingleFieldError('confirmPassword')
                  }}
                  onChange={(event) => {
                    setConfirmTouched(true)
                    setConfirmPassword(event.target.value)
                    if (fieldErrors.confirmPassword) {
                      setSingleFieldError('confirmPassword')
                    }
                  }}
                  type='password'
                  value={confirmPassword}
                />
                {passwordsMatch ? (
                  <p className='mt-1 text-xs text-primary'>✓ Passwords match</p>
                ) : null}
              </AuthFormField>

              <Button
                aria-busy={isBusy}
                className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
                disabled={isBusy}
                type='submit'
              >
                {isBusy ? <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' /> : null}
                <span>{isBusy ? 'Updating password...' : 'Update password'}</span>
              </Button>

              {entry.errorCode === 'AUTH_PROVIDER_UNAVAILABLE' ? (
                <Button
                  className='h-10 w-full'
                  type='button'
                  variant='outline'
                  onClick={retryValidation}
                >
                  Retry link check
                </Button>
              ) : null}

              <div className='grid gap-3 sm:grid-cols-2'>
                <Button asChild className='h-10' variant='outline'>
                  <Link to='/forgot-password'>Request new link</Link>
                </Button>
                <Button asChild className='h-10' variant='outline'>
                  <Link to='/login'>Back to login</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </>
      ) : (
        <CardContent className='space-y-4 px-6 py-6 sm:px-8 sm:py-8'>
          <Alert variant='destructive'>
            <AlertTitle>Recovery state unavailable</AlertTitle>
            <AlertDescription>
              Cauppo could not determine whether this reset link is usable. Retry the link check or
              request a fresh recovery email.
            </AlertDescription>
          </Alert>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Button className='h-10' onClick={retryValidation} type='button' variant='outline'>
              Retry link check
            </Button>
            <Button asChild className='h-10'>
              <Link to='/forgot-password'>Request new link</Link>
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  )
}
