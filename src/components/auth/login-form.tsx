import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { getApiErrorMessage } from '@/components/auth/auth-helpers'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { beginPkceLogin } from '@/services/auth/zitadel-auth'

type LoginFormProps = {
  initialMessage?: string | null
}

type LocationState = {
  authNotice?: string
  returnToPath?: string | null
}

export function LoginForm({ initialMessage }: LoginFormProps) {
  const location = useLocation()
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [authNotice, setAuthNotice] = useState<string | null>(initialMessage ?? null)
  const [authError, setAuthError] = useState<string | null>(null)
  const returnToPath = (location.state as LocationState | null)?.returnToPath ?? null

  const handleSecureSignIn = async () => {
    setAuthError(null)
    setAuthNotice(null)
    setIsRedirecting(true)

    try {
      await beginPkceLogin({ returnToPath })
    } catch (error) {
      setIsRedirecting(false)
      setAuthError(
        getApiErrorMessage(error, 'Unable to start secure sign in right now. Please try again.'),
      )
    }
  }

  return (
    <Card className='w-full rounded-3xl border-border bg-surface/95 shadow-lg'>
      <CardHeader className='space-y-4 text-center'>
        <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
          <ShieldCheck className='h-7 w-7' aria-hidden='true' />
        </div>
        <div className='space-y-2'>
          <CardTitle className='text-2xl'>Secure Sign In</CardTitle>
          <CardDescription>
            Continue with the Zitadel PKCE flow. Cauppo will only trust session binding from the
            returned id_token and will stop immediately if that proof is missing.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 px-8 pb-8'>
        {authNotice ? (
          <Alert className='border-green-200 bg-green-50 text-green-800'>
            <AlertDescription>{authNotice}</AlertDescription>
          </Alert>
        ) : null}

        {authError ? (
          <Alert variant='destructive'>
            <AlertDescription>{authError}</AlertDescription>
          </Alert>
        ) : null}

        <Button
          aria-busy={isRedirecting}
          className='h-11 w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90'
          disabled={isRedirecting}
          onClick={() => void handleSecureSignIn()}
          type='button'
        >
          {isRedirecting ? (
            <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          ) : (
            <>
              <span>Continue to secure sign in</span>
              <ArrowRight className='h-4 w-4' aria-hidden='true' />
            </>
          )}
        </Button>

        <div className='relative my-1'>
          <div className='absolute inset-0 flex items-center'>
            <Separator />
          </div>
          <div className='relative flex justify-center text-xs'>
            <span className='bg-surface px-2 text-neutral-500'>Need account help?</span>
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
      </CardContent>
    </Card>
  )
}
