import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { AuthFormField, getFieldDescribedBy } from '@/components/auth/auth-form-field'
import {
  focusField,
  getApiErrorMessage,
  getPasswordStrength,
  hasFieldErrors,
  isApiError,
  joinFullName,
  pruneFieldErrors,
  validateEmail,
  validatePassword,
  validateRequiredName,
  createAccountCreatedLoginNotice,
  createLegacyAuthRouteNotice,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { AuthRegisterRequest, AuthSex } from '@/contracts/rest/auth.contract'
import { clearAuthSession } from '@/lib/auth-storage'
import { cn } from '@/lib/utils'
import {
  createAuthEntryApiErrorState,
  createScopedAuthEntryState,
  createAuthEntryRuntimeFailureState,
  createAuthEntrySubmittingState,
  createAuthEntryValidationState,
  useAuthEntryState,
} from '@/services/auth/auth-entry-state'
import { useLoginMutation, useRegisterMutation } from '@/services/api/auth-api'
import { clearCredentials, setAuthenticatedSession } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'
import type { AuthRouteLocationState } from '@/types/auth'

type RegisterStep = 1 | 2

type RegisterFieldName =
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'password'
  | 'confirmPassword'
  | 'terms'

const invitationAutoSignInRetryDelaysMs = [250, 500, 1_000, 2_000, 4_000] as const

const waitForInvitationAutoSignInRetry = (delayMs: number) =>
  new Promise((resolve) => window.setTimeout(resolve, delayMs))

const shouldRetryInvitationAutoSignIn = (error: unknown) =>
  isApiError(error) &&
  (error.code === 'INVALID_CREDENTIALS' || error.code === 'AUTH_PROVIDER_UNAVAILABLE')

export function RegisterForm() {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const [registerUser, { isLoading }] = useRegisterMutation()
  const [loginUser] = useLoginMutation()
  const { clearEntry, entry, setEntry } = useAuthEntryState('register')
  const [step, setStep] = useState<RegisterStep>(1)
  const [isStepContentVisible, setIsStepContentVisible] = useState(true)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [sex, setSex] = useState<AuthSex | ''>('')
  const [birthDate, setBirthDate] = useState('')
  const [province, setProvince] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [confirmTouched, setConfirmTouched] = useState(false)
  const stepTransitionTimeoutRef = useRef<number | null>(null)
  const fieldErrors = entry.fieldErrors as Partial<Record<RegisterFieldName, string>>
  const routeState = location.state as AuthRouteLocationState | null
  const returnToPath = routeState?.returnToPath ?? null
  const isInvitationContinuation = Boolean(returnToPath?.startsWith('/invitation/'))

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password])
  const passwordStrengthValue = useMemo(
    () => (password.length > 0 ? (passwordStrength.score / 4) * 100 : 0),
    [password.length, passwordStrength.score],
  )
  const passwordsMatch = confirmPassword.length > 0 && confirmPassword === password
  const isMismatch = confirmPassword.length > 0 && confirmPassword !== password
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const isFormDisabled = isLoading || entry.status === 'submitting' || entry.status === 'continuing'

  useEffect(() => {
    return () => {
      if (stepTransitionTimeoutRef.current !== null) {
        window.clearTimeout(stepTransitionTimeoutRef.current)
      }
    }
  }, [])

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
    const nextFieldErrors = pruneFieldErrors<RegisterFieldName>({
      ...fieldErrors,
      [fieldName]: validateField(fieldName) ?? undefined,
    })

    if (hasFieldErrors(nextFieldErrors)) {
      setEntry(createAuthEntryValidationState('register', nextFieldErrors))
      return
    }

    clearEntry()
  }

  const handleStepChange = (nextStep: RegisterStep, focusTargetId?: string) => {
    const nextFocusTargetId =
      focusTargetId ?? (nextStep === 2 ? 'reg-sex-trigger' : 'reg-first-name')

    if (step === nextStep) {
      focusField(nextFocusTargetId)
      return
    }

    if (stepTransitionTimeoutRef.current !== null) {
      window.clearTimeout(stepTransitionTimeoutRef.current)
    }

    setIsStepContentVisible(false)
    stepTransitionTimeoutRef.current = window.setTimeout(() => {
      setStep(nextStep)
      requestAnimationFrame(() => {
        setIsStepContentVisible(true)
        focusField(nextFocusTargetId)
      })
      stepTransitionTimeoutRef.current = null
    }, 125)
  }

  const validateStepOne = () => {
    const nextErrors = pruneFieldErrors<RegisterFieldName>({
      firstName: validateField('firstName') ?? undefined,
      lastName: validateField('lastName') ?? undefined,
      email: validateField('email') ?? undefined,
      password: validateField('password') ?? undefined,
      confirmPassword: validateField('confirmPassword') ?? undefined,
      terms: validateField('terms') ?? undefined,
    })

    if (hasFieldErrors(nextErrors)) {
      setEntry(createAuthEntryValidationState('register', nextErrors))
    } else if (entry.errorCode === 'VALIDATION_ERROR') {
      clearEntry()
    }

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
    }

    return firstInvalidField
  }

  const buildRegisterBody = (): AuthRegisterRequest['body'] => ({
    name: joinFullName(firstName, lastName),
    email: email.trim(),
    password,
    ...(sex ? { sex } : {}),
    ...(birthDate ? { birthDate } : {}),
    ...(province.trim() ? { province: province.trim() } : {}),
  })

  const signInInvitedAccount = async () => {
    let lastError: unknown = null

    for (
      let attemptIndex = 0;
      attemptIndex <= invitationAutoSignInRetryDelaysMs.length;
      attemptIndex += 1
    ) {
      try {
        return await loginUser({
          email: email.trim(),
          password,
        }).unwrap()
      } catch (error) {
        lastError = error

        if (!shouldRetryInvitationAutoSignIn(error)) {
          break
        }

        const retryDelayMs = invitationAutoSignInRetryDelaysMs[attemptIndex]

        if (retryDelayMs === undefined) {
          break
        }

        await waitForInvitationAutoSignInRetry(retryDelayMs)
      }
    }

    throw lastError
  }

  const submitRegistration = async () => {
    setEntry(createAuthEntrySubmittingState('register'))

    try {
      await registerUser(buildRegisterBody()).unwrap()

      if (isInvitationContinuation && returnToPath) {
        setEntry(
          createScopedAuthEntryState('register', {
            message: {
              tone: 'info',
              title: 'Signing you in',
              description:
                'Cauppo is completing invitation onboarding and returning you to the manager invitation.',
            },
            status: 'continuing',
          }),
        )

        try {
          const response = await signInInvitedAccount()

          dispatch(
            setAuthenticatedSession({
              tokenSet: response.session.tokenSet,
              binding: response.session.binding,
              roles: [],
              activeRole: null,
              user: response.session.user,
            }),
          )
          navigate(returnToPath, { replace: true })
          return
        } catch (error) {
          clearAuthSession()
          dispatch(clearCredentials())
          navigate('/login', {
            replace: true,
            state: {
              authRouteNotice: createLegacyAuthRouteNotice(
                'Your account was created, but Cauppo could not finish invitation sign-in automatically. Sign in to continue the invitation.',
                'Invitation sign-in required',
              ),
              returnToPath,
            },
          })
          return
        }
      }

      clearAuthSession()
      dispatch(clearCredentials())
      navigate('/login', {
        replace: true,
        state: {
          authRouteNotice: createAccountCreatedLoginNotice(),
          returnToPath,
        },
      })
    } catch (error) {
      if (isApiError(error)) {
        const nextEntryState = createAuthEntryApiErrorState('register', error)

        setEntry(nextEntryState)

        if (nextEntryState.errorCode === 'EMAIL_EXISTS') {
          handleStepChange(1, 'reg-email')
        }

        return
      }

      setEntry(
        createAuthEntryRuntimeFailureState(
          'register',
          getApiErrorMessage(error, 'Unable to create your account right now. Please try again.'),
          {
            tone: 'destructive',
          },
        ),
      )
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (step === 1) {
      if (!validateStepOne()) {
        handleStepChange(2, 'reg-sex-trigger')
      }
      return
    }

    if (validateStepOne()) {
      handleStepChange(1)
      return
    }

    await submitRegistration()
  }

  const handleBackToStepOne = () => {
    if (entry.errorCode !== 'EMAIL_EXISTS') {
      clearEntry()
    }
    handleStepChange(1)
  }

  return (
    <Card className='w-full rounded-3xl border border-border bg-surface/95 text-card-foreground shadow-lg'>
      <CardHeader className='space-y-4 p-6 sm:p-8'>
        <div className='flex items-start justify-between gap-3'>
          <div className='space-y-1'>
            <CardTitle>{step === 1 ? 'Create your account' : 'About you'}</CardTitle>
            <CardDescription className='leading-relaxed'>
              {step === 1
                ? isInvitationContinuation
                  ? 'Complete the invited account setup here. Cauppo will sign you in directly and return you to the invitation.'
                  : 'New self-service accounts start with default CUSTOMER access. After registration, you return to sign in on /login.'
                : 'These profile details are optional and can be skipped for now.'}
            </CardDescription>
          </div>
          <p aria-live='polite' className='pt-1 text-right text-xs text-muted-foreground'>
            Step <span className='text-primary'>{step}</span> of 2
          </p>
        </div>
        <Progress className='h-2 bg-border' value={step === 1 ? 50 : 100} />
      </CardHeader>
      <CardContent className='space-y-4 px-6 pb-6 sm:px-8 sm:pb-8'>
        {entry.message && entry.errorCode !== 'EMAIL_EXISTS' ? (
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

        {step === 1 ? (
          <Alert className='border-accent/30 bg-accent/10 text-accent-foreground'>
            <AlertTitle>Default role</AlertTitle>
            <AlertDescription>
              {isInvitationContinuation
                ? 'Your invited account still starts with CUSTOMER access. After onboarding, Cauppo signs you in and returns you to the invitation so the manager role can be granted authoritatively.'
                : 'Your first self-service account is created with CUSTOMER access by default. No role choice happens here, and successful registration returns you to /login.'}
            </AlertDescription>
          </Alert>
        ) : null}

        {returnToPath?.startsWith('/invitation/') ? (
          <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
            <AlertTitle>Invitation continuation</AlertTitle>
            <AlertDescription>
              After creating the invited account, Cauppo signs you in and returns you to the
              invitation so user-service can complete the access grant.
            </AlertDescription>
          </Alert>
        ) : null}

        {entry.errorCode === 'EMAIL_EXISTS' ? (
          <Alert className='border-accent/30 bg-accent/10 text-accent-foreground'>
            <AlertTitle>Email already in use</AlertTitle>
            <AlertDescription>
              {entry.message?.description ??
                'This email already has a Cauppo account. Use sign in or password recovery instead of creating a second account.'}{' '}
              <Link className='font-medium underline underline-offset-2' to='/login'>
                Sign in
              </Link>{' '}
              or{' '}
              <Link className='font-medium underline underline-offset-2' to='/forgot-password'>
                recover your password
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}

        <form className='space-y-4' noValidate onSubmit={handleSubmit}>
          <div className='min-h-136'>
            <div
              className={cn(
                'space-y-4 transition-all duration-250 ease-out motion-reduce:transition-none',
                isStepContentVisible ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0',
              )}
            >
              {step === 1 ? (
                <>
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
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
                        className='h-10'
                        disabled={isFormDisabled}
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
                        className='h-10'
                        disabled={isFormDisabled}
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
                      aria-describedby={getFieldDescribedBy(
                        'reg-email',
                        Boolean(fieldErrors.email),
                      )}
                      aria-invalid={Boolean(fieldErrors.email)}
                      autoComplete='email'
                      className='h-10'
                      disabled={isFormDisabled}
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
                      <div className='space-y-2'>
                        <Progress
                          aria-hidden='true'
                          className='mt-2 h-2 bg-border'
                          value={passwordStrengthValue}
                        />
                        <p
                          className='text-xs text-muted-foreground'
                          id='reg-password-strength'
                          aria-live='polite'
                        >
                          {passwordStrength.label || 'Use a strong password to continue'}
                        </p>
                        <ul className='space-y-1 text-xs text-muted-foreground' aria-live='polite'>
                          {[
                            [passwordStrength.hasMinLength, 'At least 8 characters'],
                            [passwordStrength.hasUpper, 'One uppercase letter'],
                            [passwordStrength.hasNumber, 'One number'],
                            [passwordStrength.hasSpecial, 'One special character'],
                          ].map(([met, label]) => (
                            <li className={met ? 'text-primary' : undefined} key={label as string}>
                              {met ? '✓' : '◯'} {label}
                            </li>
                          ))}
                        </ul>
                      </div>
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
                        className='h-10 pr-10'
                        disabled={isFormDisabled}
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
                        disabled={isFormDisabled}
                        onClick={() => setShowPassword((current) => !current)}
                        size='icon'
                        type='button'
                        variant='ghost'
                      >
                        {showPassword ? (
                          <EyeOff className='h-4 w-4' />
                        ) : (
                          <Eye className='h-4 w-4' />
                        )}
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
                      className='h-10'
                      disabled={isFormDisabled}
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
                        disabled={isFormDisabled}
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
                        I agree to Cauppo&apos;s Terms of Service and Privacy Notice.
                      </Label>
                    </div>
                    <p className='text-xs leading-relaxed text-muted-foreground'>
                      Your first account keeps default CUSTOMER access. For invited onboarding,
                      Cauppo signs you in and returns you to the invitation to finish the access
                      grant.
                    </p>
                    {fieldErrors.terms ? (
                      <p className='mt-1 text-xs text-red-600' id='reg-terms-error' role='alert'>
                        {fieldErrors.terms}
                      </p>
                    ) : null}
                  </div>

                  <Button
                    aria-busy={isLoading}
                    className='h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90'
                    disabled={isFormDisabled}
                    type='submit'
                  >
                    {isLoading ? (
                      <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                    ) : null}
                    <span>{isLoading ? 'Creating account...' : 'Next'}</span>
                  </Button>
                </>
              ) : (
                <>
                  <AuthFormField id='reg-sex' label='Sex'>
                    <Select
                      disabled={isFormDisabled}
                      onValueChange={(value) => setSex(value as AuthSex)}
                      value={sex}
                    >
                      <SelectTrigger
                        className='h-10 w-full data-placeholder:text-muted-foreground'
                        id='reg-sex-trigger'
                      >
                        <SelectValue placeholder='Select sex' />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='MALE'>Male</SelectItem>
                        <SelectItem value='FEMALE'>Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </AuthFormField>

                  <AuthFormField id='reg-birth-date' label='Date of Birth'>
                    <Input
                      autoComplete='bday'
                      className='h-10'
                      disabled={isFormDisabled}
                      id='reg-birth-date'
                      max={today}
                      onChange={(event) => setBirthDate(event.target.value)}
                      type='date'
                      value={birthDate}
                    />
                  </AuthFormField>

                  <AuthFormField id='reg-province' label='Province'>
                    <Input
                      className='h-10'
                      disabled={isFormDisabled}
                      id='reg-province'
                      maxLength={100}
                      onChange={(event) => setProvince(event.target.value.slice(0, 100))}
                      placeholder='Province'
                      type='text'
                      value={province}
                    />
                  </AuthFormField>

                  <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
                    <AlertTitle>What happens next</AlertTitle>
                    <AlertDescription>
                      After account creation, Cauppo signs you in and returns you to the invitation
                      so user-service can complete the manager access grant. A new self-service
                      account still starts as CUSTOMER by default.
                    </AlertDescription>
                  </Alert>

                  <div className='grid gap-3 pt-2 sm:grid-cols-2'>
                    <Button
                      className='h-11'
                      disabled={isFormDisabled}
                      onClick={handleBackToStepOne}
                      type='button'
                      variant='outline'
                    >
                      Back
                    </Button>
                    <Button
                      aria-busy={isLoading}
                      className='h-11 gap-2 bg-primary text-primary-foreground hover:bg-primary/90'
                      disabled={isFormDisabled}
                      type='submit'
                    >
                      {isLoading ? (
                        <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                      ) : (
                        'Create account'
                      )}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </form>

        <div className='rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground'>
          Already have an account?{' '}
          <Button asChild className='h-auto px-0 text-sm font-medium' variant='link'>
            <Link to='/login'>Sign in</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
