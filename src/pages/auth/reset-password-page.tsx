import { useEffect, useState } from 'react'

import { AlertTriangle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { AuthFormField, getFieldDescribedBy } from '@/components/auth/auth-form-field'
import { focusField, getPasswordStrength, validatePassword } from '@/components/auth/auth-helpers'
import { AuthShell } from '@/components/auth/auth-shell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useResetPasswordMutation, useResetPasswordValidateQuery } from '@/services/api/auth-api'

type ResetPasswordFieldName = 'password' | 'confirmPassword'

const resetSubmitErrorMessage =
  'This link has already been used or expired. Please request a new reset link.'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const userID = searchParams.get('userID') ?? ''
  const code = searchParams.get('code') ?? ''
  const hasParams = userID.length > 0 && code.length > 0
  const [resetPassword, { isLoading: isSubmitting }] = useResetPasswordMutation()
  const {
    data: validationResult,
    error: validationError,
    isFetching,
    isLoading,
  } = useResetPasswordValidateQuery({ userID, code }, { skip: !hasParams })
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [confirmTouched, setConfirmTouched] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ResetPasswordFieldName, string>>>(
    {},
  )
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isResetSuccessful, setIsResetSuccessful] = useState(false)

  const passwordStrength = getPasswordStrength(password)
  const passwordsMatch = confirmPassword.length > 0 && confirmPassword === password
  const isMismatch = confirmPassword.length > 0 && confirmPassword !== password
  const isTokenValid = validationResult?.valid === true
  const isTokenInvalid = !hasParams || Boolean(validationError) || validationResult?.valid === false

  useEffect(() => {
    if (isTokenValid) {
      focusField('reset-password')
    }
  }, [isTokenValid])

  useEffect(() => {
    if (!isResetSuccessful) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      navigate('/login', {
        replace: true,
        state: { authNotice: 'Password updated. Sign in with your new password.' },
      })
    }, 2000)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [isResetSuccessful, navigate])

  const validateField = (fieldName: ResetPasswordFieldName, value: string) => {
    if (fieldName === 'password') {
      return validatePassword(value)
    }

    if (!value) {
      return 'Confirm your password'
    }

    if (value !== password) {
      return 'Passwords do not match'
    }

    return null
  }

  const handleFieldBlur = (fieldName: ResetPasswordFieldName, value: string) => {
    const nextError = validateField(fieldName, value)

    setFieldErrors((current) => ({
      ...current,
      [fieldName]: nextError ?? undefined,
    }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!hasParams) {
      return
    }

    const nextErrors = {
      password: validateField('password', password) ?? undefined,
      confirmPassword: validateField('confirmPassword', confirmPassword) ?? undefined,
    }

    setFieldErrors(nextErrors)
    setSubmitError(null)
    setConfirmTouched(true)

    const firstInvalidField = (Object.entries(nextErrors).find(([, value]) => value)?.[0] ??
      null) as ResetPasswordFieldName | null

    if (firstInvalidField) {
      focusField(firstInvalidField === 'password' ? 'reset-password' : 'reset-confirm-password')
      return
    }

    try {
      await resetPassword({ userID, code, newPassword: password }).unwrap()
      setIsResetSuccessful(true)
      setSubmitError(null)
    } catch {
      setSubmitError(resetSubmitErrorMessage)
      setIsResetSuccessful(false)
    }
  }

  return (
    <AuthShell
      description='Use your recovery link to set a new password and sign back in.'
      title='Set new password'
    >
      <Card className='w-full rounded-lg border-border bg-surface shadow-sm'>
        {isLoading || isFetching ? (
          <CardContent className='flex flex-col items-center justify-center gap-4 px-8 py-12 text-center'>
            <Loader2 className='h-12 w-12 animate-spin text-primary' aria-hidden='true' />
            <p aria-live='polite' className='text-sm text-muted-foreground animate-pulse'>
              Verifying link...
            </p>
          </CardContent>
        ) : isTokenInvalid ? (
          <CardContent className='space-y-6 px-8 py-8 text-center'>
            <div className='space-y-4'>
              <div className='mx-auto flex h-12 w-12 items-center justify-center text-amber-500'>
                <AlertTriangle className='h-12 w-12' aria-hidden='true' />
              </div>
              <div className='space-y-2'>
                <h2 className='text-xl font-semibold text-neutral-dark'>Link expired or invalid</h2>
                <p className='text-sm leading-relaxed text-muted-foreground'>
                  This password reset link is no longer valid. Request a new one to continue.
                </p>
              </div>
            </div>

            <div className='space-y-3'>
              <Button asChild className='w-full'>
                <Link to='/forgot-password'>Request new link</Link>
              </Button>
              <Link
                className='inline-flex text-sm text-primary underline-offset-4 hover:underline'
                to='/login'
              >
                Back to login
              </Link>
            </div>
          </CardContent>
        ) : validationResult?.valid ? (
          <>
            <CardHeader className='space-y-2 pb-4'>
              <CardTitle className='text-xl font-semibold text-neutral-dark'>
                Set new password
              </CardTitle>
              <CardDescription className='text-sm leading-relaxed text-muted-foreground'>
                Setting a new password for {validationResult.emailHint}
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4 px-8 pb-8'>
              {isResetSuccessful ? (
                <Alert className='border-primary/20 bg-primary/10 text-primary [&>svg]:text-primary'>
                  <CheckCircle2 className='h-4 w-4' />
                  <AlertDescription>Your password has been updated successfully.</AlertDescription>
                </Alert>
              ) : null}

              {submitError ? (
                <Alert variant='destructive'>
                  <AlertDescription>{submitError}</AlertDescription>
                </Alert>
              ) : null}

              <form className='space-y-4' onSubmit={handleSubmit} noValidate>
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
                      disabled={isSubmitting || isResetSuccessful}
                      id='reset-password'
                      onBlur={() => handleFieldBlur('password', password)}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        if (fieldErrors.password) {
                          handleFieldBlur('password', event.target.value)
                        }
                        if (confirmTouched && confirmPassword) {
                          handleFieldBlur('confirmPassword', confirmPassword)
                        }
                      }}
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                    />
                    <Button
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className='absolute right-1 top-1 h-8 w-8 p-0 text-neutral-500 hover:text-neutral-dark'
                      disabled={isSubmitting || isResetSuccessful}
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
                    disabled={isSubmitting || isResetSuccessful}
                    id='reset-confirm-password'
                    onBlur={() => {
                      setConfirmTouched(true)
                      handleFieldBlur('confirmPassword', confirmPassword)
                    }}
                    onChange={(event) => {
                      setConfirmTouched(true)
                      setConfirmPassword(event.target.value)
                      if (fieldErrors.confirmPassword) {
                        handleFieldBlur('confirmPassword', event.target.value)
                      }
                    }}
                    type='password'
                    value={confirmPassword}
                  />
                  {confirmTouched && passwordsMatch ? (
                    <p className='mt-1 text-xs text-primary'>✓ Passwords match</p>
                  ) : null}
                </AuthFormField>

                <Button
                  aria-busy={isSubmitting}
                  className='h-10 w-full'
                  disabled={isSubmitting || isResetSuccessful}
                  type='submit'
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className='mr-2 h-4 w-4 animate-spin' aria-hidden='true' />
                      Updating...
                    </>
                  ) : (
                    'Update Password'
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
        ) : null}
      </Card>
    </AuthShell>
  )
}
