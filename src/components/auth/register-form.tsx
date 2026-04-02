import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { AuthFormField, getFieldDescribedBy } from '@/components/auth/auth-form-field'
import {
  focusField,
  getApiErrorMessage,
  getPasswordStrength,
  isApiError,
  joinFullName,
  validateEmail,
  validatePassword,
  validateRequiredName,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRegisterMutation } from '@/services/api/auth-api'

type RegisterFieldName =
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'password'
  | 'confirmPassword'
  | 'terms'

export function RegisterForm() {
  const navigate = useNavigate()
  const [registerUser, { isLoading }] = useRegisterMutation()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<RegisterFieldName, string>>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmTouched, setConfirmTouched] = useState(false)

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password])
  const passwordsMatch = confirmPassword.length > 0 && confirmPassword === password
  const isMismatch = confirmPassword.length > 0 && confirmPassword !== password

  const validateField = (fieldName: RegisterFieldName) => {
    switch (fieldName) {
      case 'firstName':
        return validateRequiredName(firstName, 'First name')
      case 'lastName':
        return validateRequiredName(lastName, 'Last name')
      case 'email':
        return validateEmail(email)
      case 'password':
        return validatePassword(password)
      case 'confirmPassword':
        if (!confirmPassword) {
          return 'Confirm your password'
        }

        if (isMismatch) {
          return 'Passwords do not match'
        }

        return null
      case 'terms':
        return termsAccepted ? null : 'Please accept to continue'
      default:
        return null
    }
  }

  const setSingleFieldError = (fieldName: RegisterFieldName) => {
    const nextError = validateField(fieldName)

    setFieldErrors((current) => ({
      ...current,
      [fieldName]: nextError ?? undefined,
    }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Partial<Record<RegisterFieldName, string>> = {
      firstName: validateField('firstName') ?? undefined,
      lastName: validateField('lastName') ?? undefined,
      email: validateField('email') ?? undefined,
      password: validateField('password') ?? undefined,
      confirmPassword: validateField('confirmPassword') ?? undefined,
      terms: validateField('terms') ?? undefined,
    }

    setFieldErrors(nextErrors)
    setSubmitError(null)
    setConfirmTouched(true)

    const firstInvalidField = (Object.entries(nextErrors).find(([, value]) => value)?.[0] ??
      null) as RegisterFieldName | null

    if (firstInvalidField) {
      const fieldIdMap: Record<RegisterFieldName, string> = {
        confirmPassword: 'reg-confirm-password',
        email: 'reg-email',
        firstName: 'reg-first-name',
        lastName: 'reg-last-name',
        password: 'reg-password',
        terms: 'reg-terms',
      }

      focusField(fieldIdMap[firstInvalidField])
      return
    }

    try {
      await registerUser({
        email: email.trim(),
        name: joinFullName(firstName, lastName),
        password,
      }).unwrap()

      navigate('/login', {
        replace: true,
        state: { authNotice: 'Account created. Sign in to continue.' },
      })
    } catch (error) {
      if (isApiError(error) && error.code === 'EMAIL_EXISTS') {
        setFieldErrors((current) => ({
          ...current,
          email: 'An account with this email already exists',
        }))
        focusField('reg-email')
        return
      }

      setSubmitError(
        getApiErrorMessage(error, 'Unable to create your account right now. Please try again.'),
      )
    }
  }

  return (
    <Card className='w-full rounded-lg border-border bg-surface shadow-sm'>
      <CardHeader className='space-y-2 pb-4'>
        <div className='flex items-center gap-2'>
          <Button
            aria-label='Back to login'
            className='h-8 w-8 p-0 text-neutral-500 hover:text-neutral-dark'
            onClick={() => navigate('/login')}
            size='icon'
            type='button'
            variant='ghost'
          >
            <ArrowLeft className='h-4 w-4' />
          </Button>
          <CardTitle className='text-xl font-semibold text-neutral-dark'>Create Account</CardTitle>
        </div>
        <p className='text-xs text-neutral-500'>Step 1 of 2</p>
      </CardHeader>
      <CardContent className='space-y-4 px-8 pb-8'>
        <form className='space-y-4' onSubmit={handleSubmit} noValidate>
          <div className='grid grid-cols-2 gap-3'>
            <AuthFormField
              error={fieldErrors.firstName}
              id='reg-first-name'
              label='First name'
              required
            >
              <Input
                aria-describedby={getFieldDescribedBy(
                  'reg-first-name',
                  Boolean(fieldErrors.firstName),
                )}
                aria-invalid={Boolean(fieldErrors.firstName)}
                autoComplete='given-name'
                disabled={isLoading}
                id='reg-first-name'
                onBlur={() => setSingleFieldError('firstName')}
                onChange={(event) => {
                  setFirstName(event.target.value)
                  if (fieldErrors.firstName) {
                    setSingleFieldError('firstName')
                  }
                }}
                placeholder='Jane'
                value={firstName}
              />
            </AuthFormField>
            <AuthFormField
              error={fieldErrors.lastName}
              id='reg-last-name'
              label='Last name'
              required
            >
              <Input
                aria-describedby={getFieldDescribedBy(
                  'reg-last-name',
                  Boolean(fieldErrors.lastName),
                )}
                aria-invalid={Boolean(fieldErrors.lastName)}
                autoComplete='family-name'
                disabled={isLoading}
                id='reg-last-name'
                onBlur={() => setSingleFieldError('lastName')}
                onChange={(event) => {
                  setLastName(event.target.value)
                  if (fieldErrors.lastName) {
                    setSingleFieldError('lastName')
                  }
                }}
                placeholder='Doe'
                value={lastName}
              />
            </AuthFormField>
          </div>

          <AuthFormField error={fieldErrors.email} id='reg-email' label='Email' required>
            <Input
              aria-describedby={getFieldDescribedBy('reg-email', Boolean(fieldErrors.email))}
              aria-invalid={Boolean(fieldErrors.email)}
              autoComplete='email'
              disabled={isLoading}
              id='reg-email'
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
          </AuthFormField>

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
                  id='reg-password-strength'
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
            id='reg-password'
            label='Password'
            required
          >
            <div className='relative'>
              <Input
                aria-describedby={getFieldDescribedBy(
                  'reg-password',
                  Boolean(fieldErrors.password),
                  'reg-password-strength',
                )}
                aria-invalid={Boolean(fieldErrors.password)}
                autoComplete='new-password'
                className='pr-10'
                disabled={isLoading}
                id='reg-password'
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
                disabled={isLoading}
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
            id='reg-confirm-password'
            label='Confirm password'
            required
          >
            <Input
              aria-describedby={getFieldDescribedBy(
                'reg-confirm-password',
                Boolean(fieldErrors.confirmPassword),
              )}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              autoComplete='new-password'
              disabled={isLoading}
              id='reg-confirm-password'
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
            {confirmTouched && passwordsMatch ? (
              <p className='mt-1 text-xs text-primary'>✓ Passwords match</p>
            ) : null}
          </AuthFormField>

          <div className='space-y-1'>
            <div className='flex items-start gap-2 pt-1'>
              <Checkbox
                checked={termsAccepted}
                className='mt-0.5'
                disabled={isLoading}
                id='reg-terms'
                onCheckedChange={(checked) => {
                  setTermsAccepted(checked === true)
                  if (fieldErrors.terms) {
                    setSingleFieldError('terms')
                  }
                }}
              />
              <Label
                className='cursor-pointer text-sm font-normal leading-snug text-neutral-500'
                htmlFor='reg-terms'
              >
                I agree to the{' '}
                <a
                  className='text-primary underline underline-offset-2'
                  href='/terms'
                  rel='noopener noreferrer'
                  target='_blank'
                >
                  Terms of Service
                </a>{' '}
                and{' '}
                <a
                  className='text-primary underline underline-offset-2'
                  href='/privacy'
                  rel='noopener noreferrer'
                  target='_blank'
                >
                  Privacy Policy
                </a>
              </Label>
            </div>
            {fieldErrors.terms ? (
              <p className='mt-1 text-xs text-red-600' id='reg-terms-error' role='alert'>
                {fieldErrors.terms}
              </p>
            ) : null}
          </div>

          {submitError ? (
            <Alert className='transition-all duration-150 ease-out' variant='destructive'>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <Button
            aria-busy={isLoading}
            className='h-10 w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90'
            disabled={isLoading || !termsAccepted || isMismatch || passwordStrength.score < 2}
            type='submit'
          >
            {isLoading ? (
              <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
            ) : (
              'Create Account'
            )}
          </Button>
        </form>

        <p className='pt-1 text-center text-sm text-neutral-500'>
          Already have an account?{' '}
          <Link className='font-medium text-primary hover:underline' to='/login'>
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
