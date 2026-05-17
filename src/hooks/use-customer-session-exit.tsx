import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import type { TableSessionParticipantRole } from '@/contracts/rest/menu.contract'
import { useLogout } from '@/hooks/use-logout'
import { useCustomerActiveWorkspace } from '@/hooks/use-customer-active-workspace'
import {
  clearCustomerActiveWorkspace,
  type CustomerActiveWorkspace,
} from '@/lib/customer-active-workspace'
import { useLeaveTableSessionMutation } from '@/services/api/table-api'

type ExitAction = 'logout' | 'scan'

type ActiveSessionExitTarget = Pick<
  CustomerActiveWorkspace,
  'participantRole' | 'restaurantName' | 'tableId' | 'tableNumber' | 'tableSessionId'
>

type PendingExit = {
  action: ExitAction
  target: ActiveSessionExitTarget
}

function resolveFallbackRole(participationMode: unknown): TableSessionParticipantRole | null {
  if (participationMode === 'SHARED_ORDER') {
    return 'ORGANIZER'
  }

  if (participationMode === 'BROWSE_ONLY') {
    return 'PARTICIPANT'
  }

  return null
}

function getExitDescription(target: ActiveSessionExitTarget) {
  const tableLabel = target.tableNumber ? ` at table ${target.tableNumber}` : ''

  if (target.participantRole === 'ORGANIZER') {
    return `End this dining session${tableLabel}? Everyone at this table will be removed from the ordering session before you continue.`
  }

  return `Leave this dining session${tableLabel}? You will leave the ordering session, but the rest of the table can continue.`
}

export function useCustomerSessionExit() {
  const navigate = useNavigate()
  const activeWorkspace = useCustomerActiveWorkspace()
  const { isLoggingOut, logout } = useLogout()
  const [leaveTableSession, leaveTableSessionState] = useLeaveTableSessionMutation()
  const [pendingExit, setPendingExit] = useState<PendingExit | null>(null)
  const [exitMessage, setExitMessage] = useState<string | null>(null)

  const activeSessionExitTarget = activeWorkspace

  const requestScanToOrder = () => {
    if (!activeSessionExitTarget) {
      navigate('/scanner')
      return
    }

    setExitMessage(null)
    setPendingExit({ action: 'scan', target: activeSessionExitTarget })
  }

  const requestLogout = () => {
    if (!activeSessionExitTarget) {
      void logout()
      return
    }

    setExitMessage(null)
    setPendingExit({ action: 'logout', target: activeSessionExitTarget })
  }

  const confirmExit = async () => {
    if (!pendingExit) {
      return
    }

    try {
      setExitMessage(null)
      await leaveTableSession({
        tableId: pendingExit.target.tableId,
        tableSessionId: pendingExit.target.tableSessionId,
      }).unwrap()
      clearCustomerActiveWorkspace(pendingExit.target.tableId, pendingExit.target.tableSessionId)
      setPendingExit(null)

      if (pendingExit.action === 'logout') {
        await logout()
        return
      }

      try {
        sessionStorage.setItem('cauppo_ended_table_session', pendingExit.target.tableId)
      } catch {
        /* ignore */
      }
      window.location.replace('/scanner')
    } catch (error) {
      setExitMessage(
        error instanceof Error
          ? error.message
          : 'The dining session could not be left right now. Try again before scanning or logging out.',
      )
    }
  }

  const exitDialog = (
    <AlertDialog onOpenChange={(open) => !open && setPendingExit(null)} open={pendingExit !== null}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {pendingExit?.action === 'logout'
              ? 'Log out and leave this session?'
              : 'Scan another table?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pendingExit ? getExitDescription(pendingExit.target) : ''}
          </AlertDialogDescription>
          {exitMessage ? (
            <Alert className='mt-3' variant='destructive'>
              <AlertDescription>{exitMessage}</AlertDescription>
            </Alert>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay here</AlertDialogCancel>
          <AlertDialogAction
            disabled={leaveTableSessionState.isLoading || isLoggingOut}
            onClick={(event) => {
              event.preventDefault()
              void confirmExit()
            }}
          >
            {leaveTableSessionState.isLoading || isLoggingOut
              ? 'Leaving...'
              : pendingExit?.action === 'logout'
                ? 'Leave and log out'
                : 'Leave and scan'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return {
    activeSessionExitTarget,
    activeWorkspace,
    exitDialog,
    isExiting: leaveTableSessionState.isLoading || isLoggingOut,
    requestLogout,
    requestScanToOrder,
  }
}
