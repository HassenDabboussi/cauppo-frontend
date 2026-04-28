import { useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { createLegacyAuthRouteNotice } from '@/components/auth/auth-helpers'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
    <Dialog open>
      <DialogContent
        aria-describedby='auth-recovery-description'
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{recovery.title}</DialogTitle>
          <DialogDescription id='auth-recovery-description'>
            {recovery.description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            className='w-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto'
            onClick={handleContinue}
            type='button'
          >
            Sign In Again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
