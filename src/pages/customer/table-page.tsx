import { startTransition, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

import { CustomerShell } from '@/components/customer/customer-shell'
import { MenuBrowse } from '@/components/customer/menu-browse'
import { SessionChoicePanel } from '@/components/customer/session-choice-panel'
import { SessionViewPanel } from '@/components/customer/session-view-panel'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  ActiveTableSession,
  SessionParticipationMode,
  TableSessionParticipantRole,
} from '@/contracts/rest/menu.contract'
import type { ApiError } from '@/services/api/base-api'
import {
  useCreateTableSessionMutation,
  useGetTableContextQuery,
  useGetTableSessionQuery,
  useJoinTableSessionMutation,
} from '@/services/api/table-api'

function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'message' in value
}

function getErrorMessage(error: unknown, fallback: string) {
  if (isApiError(error)) {
    return error.message
  }

  return fallback
}

function TableExperienceSkeleton() {
  return (
    <div className='space-y-4 px-4 py-6'>
      <Card className='border border-neutral-200 bg-surface shadow-sm'>
        <CardContent className='space-y-3 p-4'>
          <Skeleton className='h-4 w-1/3' />
          <Skeleton className='h-4 w-2/3' />
        </CardContent>
      </Card>
      <div className='grid grid-cols-3 gap-2'>
        {Array.from({ length: 3 }, (_, index) => `choice-skeleton-${index + 1}`).map((key) => (
          <div className='space-y-2 rounded-lg border border-neutral-100 bg-surface p-3' key={key}>
            <Skeleton className='mx-auto size-8 rounded-full' />
            <Skeleton className='h-4 w-full' />
            <Skeleton className='h-3 w-4/5' />
          </div>
        ))}
      </div>
      {Array.from({ length: 3 }, (_, index) => `action-skeleton-${index + 1}`).map((key) => (
        <Skeleton className='h-12 w-full rounded-xl' key={key} />
      ))}
    </div>
  )
}

export function TablePage() {
  const { tableId } = useParams<{ tableId: string }>()
  const [activeView, setActiveView] = useState<'menu' | 'session'>('session')
  const [entryMode, setEntryMode] = useState<SessionParticipationMode | null>(null)
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null)
  const [participantRole, setParticipantRole] = useState<TableSessionParticipantRole | null>(null)

  const {
    data: context,
    error: contextError,
    isError: isContextError,
    isFetching: isContextFetching,
    isLoading: isContextLoading,
    refetch: refetchContext,
  } = useGetTableContextQuery(
    { tableId: tableId ?? '' },
    {
      skip: !tableId,
    },
  )

  const [createTableSession, createTableSessionState] = useCreateTableSessionMutation()
  const [joinTableSession, joinTableSessionState] = useJoinTableSessionMutation()

  const resolvedSessionId = context?.activeSession?.id ?? pendingSessionId

  const {
    data: sessionDetail,
    error: sessionError,
    isError: isSessionError,
    isFetching: isSessionFetching,
    isLoading: isSessionLoading,
    refetch: refetchSession,
  } = useGetTableSessionQuery(
    { tableSessionId: resolvedSessionId ?? '' },
    {
      skip: !resolvedSessionId,
    },
  )

  useEffect(() => {
    if (context?.activeSession?.id) {
      setPendingSessionId(context.activeSession.id)
    }
  }, [context?.activeSession?.id])

  useEffect(() => {
    if (sessionDetail) {
      setEntryMode(null)
    }
  }, [sessionDetail])

  const openMenu = () => {
    startTransition(() => {
      setActiveView('menu')
    })
  }

  const openSession = () => {
    startTransition(() => {
      setActiveView('session')
    })
  }

  const handleStartSharedSession = async () => {
    if (!tableId) {
      return
    }

    const response = await createTableSession({
      participationMode: 'SHARED_ORDER',
      tableId,
    }).unwrap()

    setParticipantRole(response.participant.role)
    setPendingSessionId(response.tableSession.id)
    setEntryMode(null)
    openSession()
  }

  const handleJoinSession = async (participationMode: SessionParticipationMode) => {
    if (!context?.activeSession || !tableId) {
      return
    }

    const response = await joinTableSession({
      participationMode,
      tableId,
      tableSessionId: context.activeSession.id,
    }).unwrap()

    setParticipantRole(response.participant.role)
    setPendingSessionId(response.tableSession.id)
    setEntryMode(null)
    openSession()
  }

  const handleBrowseOnly = () => {
    setEntryMode('BROWSE_ONLY')
    openMenu()
  }

  const handleIndependentBrowse = () => {
    setEntryMode('INDEPENDENT_ORDER')
    openMenu()
  }

  const sessionAccessError = isSessionError ? (sessionError as ApiError) : null
  const sessionDetailUnavailableForGuest =
    sessionAccessError?.status === 403 || sessionAccessError?.status === 404

  const mutationError = createTableSessionState.isError
    ? getErrorMessage(createTableSessionState.error, 'The session could not be started.')
    : joinTableSessionState.isError
      ? getErrorMessage(joinTableSessionState.error, 'The session could not be joined.')
      : null

  const sessionPanelError =
    isSessionError && !sessionDetailUnavailableForGuest
      ? getErrorMessage(
          sessionError,
          'Session details are unavailable right now. You can still browse the menu.',
        )
      : null

  const activeSession: ActiveTableSession | null = context?.activeSession ?? null
  const hasJoinedSession = Boolean(activeSession && sessionDetail)
  const menuSessionMode = sessionDetail?.tableSession.myParticipationMode ?? entryMode

  if (!tableId) {
    return (
      <CustomerShell activeView='session' onOpenMenu={() => {}}>
        <div className='px-4 py-6'>
          <Alert variant='destructive'>
            <AlertDescription>The table link is missing a table identifier.</AlertDescription>
          </Alert>
        </div>
      </CustomerShell>
    )
  }

  if (isContextLoading) {
    return (
      <CustomerShell activeView={activeView} isLoading onOpenMenu={openMenu}>
        <TableExperienceSkeleton />
      </CustomerShell>
    )
  }

  if (isContextError || !context) {
    return (
      <CustomerShell activeView='session' onOpenMenu={() => {}}>
        <div className='px-4 py-6'>
          <Alert variant='destructive'>
            <AlertDescription>
              {getErrorMessage(contextError, 'The table context could not be loaded.')}
            </AlertDescription>
          </Alert>
          <Button className='mt-3 w-full' onClick={() => void refetchContext()} type='button'>
            Retry
          </Button>
        </div>
      </CustomerShell>
    )
  }

  return (
    <CustomerShell
      activeView={activeView}
      context={context}
      isLoading={isContextFetching}
      onOpenMenu={openMenu}
    >
      {activeView === 'menu' ? (
        <MenuBrowse
          hasSessionView={hasJoinedSession}
          menuId={context.menuId}
          onViewSession={openSession}
          restaurantName={context.restaurant.name}
          serviceMode={context.restaurant.serviceMode}
          sessionMode={menuSessionMode}
        />
      ) : activeSession && (isSessionLoading || isSessionFetching) ? (
        <TableExperienceSkeleton />
      ) : activeSession && sessionDetail ? (
        <SessionViewPanel
          activeSession={activeSession}
          actionError={sessionPanelError}
          participantRole={participantRole}
          sessionDetail={sessionDetail}
          onOpenMenu={openMenu}
        />
      ) : (
        <>
          <SessionChoicePanel
            actionError={mutationError ?? sessionPanelError}
            context={context}
            isJoining={joinTableSessionState.isLoading}
            isStarting={createTableSessionState.isLoading}
            onBrowseOnly={handleBrowseOnly}
            onIndependentBrowse={handleIndependentBrowse}
            onJoinSession={handleJoinSession}
            onStartSharedSession={handleStartSharedSession}
          />
          {activeSession && !sessionDetailUnavailableForGuest && isSessionError ? (
            <div className='px-4 pb-6'>
              <Button
                className='w-full'
                onClick={() => void refetchSession()}
                type='button'
                variant='outline'
              >
                Retry session details
              </Button>
            </div>
          ) : null}
        </>
      )}
    </CustomerShell>
  )
}
