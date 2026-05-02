import { useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { createLegacyAuthRouteNotice } from '@/components/auth/auth-helpers'
import { Button } from '@/components/ui/button'
import { clearAuthSession } from '@/lib/auth-storage'
import { clearCredentials, clearRecoveryState } from '@/store/auth-slice'
import { useAppDispatch } from '@/store/store'

export function AuthRecoveryDialog() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { recovery } = useAuthSession()

  if (!recovery) {
    return null
  }

  const handleContinue = () => {
    dispatch(clearRecoveryState())

    clearAuthSession()
    dispatch(clearCredentials())
    navigate('/login', {
      replace: true,
      state: { authRouteNotice: createLegacyAuthRouteNotice(recovery.notice, recovery.title) },
    })
  }

  return (
    <div
      aria-labelledby='auth-recovery-title'
      aria-describedby='auth-recovery-description'
      aria-modal='true'
      className='fixed inset-0 z-50 flex items-center justify-center bg-neutral-dark/45 px-4 backdrop-blur-sm'
      role='dialog'
    >
      <div className='w-full max-w-lg rounded-3xl border border-border bg-surface p-6 shadow-lg'>
        <div className='space-y-2'>
          <h2 className='text-lg font-semibold text-neutral-dark' id='auth-recovery-title'>
            {recovery.title}
          </h2>
          <p className='text-sm leading-relaxed text-neutral-500' id='auth-recovery-description'>
            {recovery.description}
          </p>
        </div>
        <div className='mt-6 flex justify-end'>
          <Button
            className='w-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto'
            onClick={handleContinue}
            type='button'
          >
            Sign In Again
          </Button>
        </div>
      </div>
    </div>
  )
}
