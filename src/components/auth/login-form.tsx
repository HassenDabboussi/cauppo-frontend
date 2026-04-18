import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { AuthFormField, getFieldDescribedBy } from '@/components/auth/auth-form-field'
import {
  focusField,
  getApiErrorMessage,
  getRoleHomePath,
  isApiError,
  validateEmail,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { clearAuthSession, saveAuthSession } from '@/lib/auth-storage'
import { useLoginMutation } from '@/services/api/auth-api'
import { setCredentials, setTempToken } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'

type LoginFormProps = {
  initialMessage?: string | null
}

type LoginFieldName = 'email' | 'password'

type LocationState = {
  authNotice?: string
  tableId?: string
}

export function LoginForm({ initialMessage }: LoginFormProps) {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const [login, { isLoading }] = useLoginMutation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<LoginFieldName, string>>>({})
  const [authNotice, setAuthNotice] = useState<string | null>(initialMessage ?? null)
  const [authError, setAuthError] = useState<string | null>(null)

  const tableId = (location.state as LocationState | null)?.tableId ?? null

  const validateField = (fieldName: LoginFieldName, value: string) => {
    if (fieldName === 'email') {
      return validateEmail(value)
    }

    if (!value) {
      return 'Password is required'
    }

    return null
  }

  const handleFieldBlur = (fieldName: LoginFieldName, value: string) => {
    const nextError = validateField(fieldName, value)

    setFieldErrors((current) => ({
      ...current,
      [fieldName]: nextError ?? undefined,
    }))
  }

  const handleProviderClick = (providerLabel: 'Google' | 'Apple') => {
    setAuthError(`${providerLabel} sign-in is not configured in this environment yet.`)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = {
      email: validateField('email', email) ?? undefined,
      password: validateField('password', password) ?? undefined,
    }

    setFieldErrors(nextErrors)
    setAuthError(null)
    setAuthNotice(null)

    const firstInvalidField = (Object.entries(nextErrors).find(([, value]) => value)?.[0] ??
      null) as LoginFieldName | null

    if (firstInvalidField) {
      focusField(firstInvalidField === 'email' ? 'login-email' : 'login-password')
      return
    }

    try {
      const response = await login({
        email: email.trim(),
        password,
      }).unwrap()

      if (response.requiresRoleSelection) {
        clearAuthSession()
        dispatch(
          setTempToken({
            tempToken: response.tempToken,
            roles: [...response.roles],
            user: response.user,
          }),
        )
        navigate('/role-picker', { replace: true, state: { tableId } })
        return
      }

      saveAuthSession({
        refreshToken: response.refreshToken,
        roles: [response.selectedRole],
        user: response.user,
      })
      dispatch(
        setCredentials({
          token: response.accessToken,
          refreshToken: response.refreshToken,
          roles: [response.selectedRole],
          user: response.user,
        }),
      )
      navigate(getRoleHomePath(response.selectedRole.role, tableId), { replace: true })
    } catch (error) {
      setPassword('')
      focusField('login-password')

      if (isApiError(error) && error.status === 401) {
        setAuthError('Invalid email or password.')
        return
      }

      setAuthError(getApiErrorMessage(error, 'Unable to sign in right now. Please try again.'))
    }
  }

  return (
    <Card className='w-full rounded-lg border-border bg-surface shadow-sm'>
      <CardContent className='space-y-4 px-8 pb-8 pt-6'>
        <div className='grid grid-cols-2 gap-3'>
          <Button
            aria-label='Sign in with Google'
            className='h-10 gap-2 border-border bg-surface text-neutral-dark hover:bg-background'
            disabled={isLoading}
            onClick={() => handleProviderClick('Google')}
            type='button'
            variant='outline'
          >
            <span aria-hidden='true' className='text-sm font-semibold text-primary'>
              G
            </span>
            <span className='text-sm'>Google</span>
          </Button>
          <Button
            aria-label='Sign in with Apple'
            className='h-10 gap-2 border-border bg-surface text-neutral-dark hover:bg-background'
            disabled={isLoading}
            onClick={() => handleProviderClick('Apple')}
            type='button'
            variant='outline'
          >
            <span aria-hidden='true' className='text-sm font-semibold text-primary'>
              A
            </span>
            <span className='text-sm'>Apple</span>
          </Button>
        </div>

        <div className='relative my-1'>
          <div className='absolute inset-0 flex items-center'>
            <Separator />
          </div>
          <div className='relative flex justify-center text-xs'>
            <span className='bg-surface px-2 text-neutral-500'>or sign in with email</span>
          </div>
        </div>

        <form className='space-y-3' id='login-form' onSubmit={handleSubmit} noValidate>
          <AuthFormField error={fieldErrors.email} id='login-email' label='Email'>
            <Input
              aria-describedby={getFieldDescribedBy('login-email', Boolean(fieldErrors.email))}
              aria-invalid={Boolean(fieldErrors.email)}
              autoComplete='email'
              disabled={isLoading}
              id='login-email'
              onBlur={() => handleFieldBlur('email', email)}
              onChange={(event) => {
                setEmail(event.target.value)
                setAuthError(null)
                if (fieldErrors.email) {
                  handleFieldBlur('email', event.target.value)
                }
              }}
              placeholder='you@example.com'
              type='email'
              value={email}
            />
          </AuthFormField>

          <AuthFormField error={fieldErrors.password} id='login-password' label='Password'>
            <div className='relative'>
              <Input
                aria-describedby={getFieldDescribedBy(
                  'login-password',
                  Boolean(fieldErrors.password),
                )}
                aria-invalid={Boolean(fieldErrors.password)}
                autoComplete='current-password'
                className='pr-10'
                disabled={isLoading}
                id='login-password'
                onBlur={() => handleFieldBlur('password', password)}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setAuthError(null)
                  if (fieldErrors.password) {
                    handleFieldBlur('password', event.target.value)
                  }
                }}
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <Button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className='absolute right-1 top-1 h-8 w-8 px-0 text-neutral-500 hover:text-neutral-dark'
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

          <div className='flex items-center justify-between gap-4'>
            <div className='flex items-center gap-2'>
              <Checkbox
                checked={rememberMe}
                disabled={isLoading}
                id='remember-me'
                onCheckedChange={(checked) => setRememberMe(checked === true)}
              />
              <Label className='cursor-pointer font-normal text-neutral-dark' htmlFor='remember-me'>
                Remember me
              </Label>
            </div>
            <Link
              className='text-sm text-primary underline-offset-4 hover:underline'
              to='/forgot-password'
            >
              Forgot password?
            </Link>
          </div>

          {authNotice ? (
            <Alert className='border-green-200 bg-green-50 text-green-800 transition-all duration-150 ease-out dark:border-green-800 dark:bg-green-950 dark:text-green-200'>
              <AlertDescription>{authNotice}</AlertDescription>
            </Alert>
          ) : null}

          {authError ? (
            <Alert className='transition-all duration-150 ease-out' variant='destructive'>
              <AlertDescription>{authError}</AlertDescription>
            </Alert>
          ) : null}

          <Button
            aria-busy={isLoading}
            className='h-10 w-full bg-primary text-primary-foreground hover:bg-primary/90'
            disabled={isLoading}
            type='submit'
          >
            {isLoading ? (
              <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
            ) : (
              'Sign In'
            )}
          </Button>
        </form>

        <p className='pt-1 text-center text-sm text-neutral-500'>
          No account?{' '}
          <Link className='font-medium text-primary hover:underline' to='/register'>
            Create one
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
