import { Eye, LogOut, RefreshCw, ShoppingBag, UtensilsCrossed } from 'lucide-react'

import type {
  ActiveTableSession,
  GetTableSessionSuccessResponse,
  SessionParticipationMode,
  TableSessionParticipantRole,
  TableSessionStatus,
} from '@/contracts/rest/menu.contract'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

type SessionViewPanelProps = {
  activeSession: ActiveTableSession
  actionError?: string | null
  participantRole?: TableSessionParticipantRole | null
  sessionDetail: GetTableSessionSuccessResponse
  onOpenMenu: () => void
}

const participationModeLabels: Record<SessionParticipationMode, string> = {
  BROWSE_ONLY: 'Browsing',
  INDEPENDENT_ORDER: 'Independent',
  SHARED_ORDER: 'Shared',
}

const sessionStatusClasses: Record<TableSessionStatus, string> = {
  ACTIVE: 'bg-primary/10 text-primary',
  CANCELLED: 'bg-red-50 text-red-600',
  COMPLETED: 'bg-neutral-100 text-neutral-500',
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

function getInitials(value: string) {
  const parts = value
    .split(' ')
    .map((part) => part.trim())
    .filter(Boolean)

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function SessionViewPanel({
  activeSession,
  actionError,
  participantRole,
  sessionDetail,
  onOpenMenu,
}: SessionViewPanelProps) {
  const participantCount = sessionDetail.tableSession.participantCount
  const myMode = sessionDetail.tableSession.myParticipationMode
  const independentOrder = sessionDetail.orders.independent[0] ?? null
  const sharedOrder = sessionDetail.orders.shared

  return (
    <div className='pb-6'>
      <div className='sticky top-16 z-40 border-b border-neutral-100 bg-surface/90 px-4 py-2 backdrop-blur-sm'>
        <div className='mx-auto flex w-full max-w-md items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <Badge className='border-0 bg-primary/10 text-xs text-primary'>
              {participationModeLabels[myMode]}
            </Badge>
            <span className='text-xs text-neutral-500'>
              {activeSession.participantCount} participant
              {activeSession.participantCount === 1 ? '' : 's'}
            </span>
          </div>
          {participantRole === 'ORGANIZER' ? (
            <Badge className='border-0 bg-accent/20 text-xs text-accent'>
              Organizer
            </Badge>
          ) : null}
        </div>
      </div>

      <div className='space-y-4 px-4 py-4'>
        {actionError ? (
          <Alert variant='destructive'>
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        ) : null}

        <Card className='border border-neutral-200 bg-surface shadow-sm'>
          <CardContent className='space-y-3 p-4'>
            <div className='flex items-center justify-between gap-3'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>
                  Session #{sessionDetail.tableSession.id.slice(-6).toUpperCase()}
                </p>
                <p className='mt-0.5 text-xs text-neutral-500'>
                  {participantCount} participant{participantCount === 1 ? '' : 's'}
                </p>
              </div>
              <Badge
                className={cn(
                  'border-0 text-xs',
                  sessionStatusClasses[sessionDetail.tableSession.status],
                )}
              >
                {sessionDetail.tableSession.status}
              </Badge>
            </div>
            <Separator />
            <p className='text-xs text-neutral-500'>
              Organizer:{' '}
              <span className='font-medium text-neutral-dark'>
                {activeSession.organizerName}
              </span>
            </p>
          </CardContent>
        </Card>

        <div className='space-y-2'>
          <p className='text-xs font-medium uppercase tracking-[0.16em] text-neutral-500'>
            Participants
          </p>
          <ScrollArea className='w-full whitespace-nowrap'>
            <div className='flex gap-2 pb-1' role='list'>
              <div
                className='flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-200 bg-surface px-2.5 py-1.5'
                role='listitem'
              >
                <div className='flex size-5 items-center justify-center rounded-full bg-primary/20 text-[8px] font-bold text-primary'>
                  {getInitials(activeSession.organizerName)}
                </div>
                <span className='text-xs font-medium text-neutral-dark'>
                  {activeSession.organizerName}
                </span>
                <Badge className='h-4 border-0 bg-accent/20 px-1 text-[9px] text-accent'>
                  Organizer
                </Badge>
              </div>
              {participantCount > 1 ? (
                <div
                  className='flex shrink-0 items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-500'
                  role='listitem'
                >
                  +{participantCount - 1} more
                </div>
              ) : null}
              <Badge
                className='h-6 shrink-0 border-0 bg-neutral-100 px-2 text-[9px] text-neutral-500'
                role='listitem'
              >
                {sessionDetail.tableSession.myParticipationMode}
              </Badge>
            </div>
          </ScrollArea>
        </div>

        {myMode === 'BROWSE_ONLY' ? (
          <Alert className='border-neutral-200 bg-neutral-50'>
            <Eye aria-hidden='true' className='size-4 text-neutral-400' />
            <AlertDescription className='text-xs text-neutral-500'>
              You&apos;re browsing only. Order submission will be available in a future update.
            </AlertDescription>
          </Alert>
        ) : null}

        {myMode === 'SHARED_ORDER' ? (
          <Card className='border border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='space-y-3 p-4'>
              <div className='flex items-center gap-2'>
                <ShoppingBag aria-hidden='true' className='size-4 text-primary' />
                <p className='text-sm font-medium text-neutral-dark'>
                  {participantRole === 'ORGANIZER'
                    ? 'You manage the shared order'
                    : 'Organizer is managing the shared order'}
                </p>
              </div>
              <p className='text-xs text-neutral-500'>
                {sharedOrder
                  ? `${sharedOrder.itemCount} item${sharedOrder.itemCount === 1 ? '' : 's'} in the shared order · ${formatPrice(sharedOrder.totalPrice)}`
                  : 'The shared order is still empty in this session.'}
              </p>
            </CardContent>
          </Card>
        ) : null}

        {myMode === 'INDEPENDENT_ORDER' ? (
          independentOrder ? (
            <Card className='border border-neutral-200 bg-surface shadow-sm'>
              <CardContent className='space-y-2 p-4'>
                <div className='flex items-center justify-between gap-3'>
                  <p className='text-sm font-medium text-neutral-dark'>Your independent order</p>
                  <Badge className='border-0 bg-primary/10 text-xs text-primary'>
                    {independentOrder.status}
                  </Badge>
                </div>
                <p className='text-xs text-neutral-500'>
                  {independentOrder.itemCount} item{independentOrder.itemCount === 1 ? '' : 's'} ·{' '}
                  {formatPrice(independentOrder.totalPrice)}
                </p>
              </CardContent>
            </Card>
          ) : (
            <Alert>
              <AlertDescription className='text-xs text-neutral-500'>
                You&apos;re set to order independently once ordering opens in a later sprint.
              </AlertDescription>
            </Alert>
          )
        ) : null}

        <div className='space-y-2 pb-4'>
          <Button
            className='h-11 w-full gap-2 bg-primary text-white hover:bg-primary/90'
            onClick={onOpenMenu}
            type='button'
          >
            <UtensilsCrossed aria-hidden='true' className='size-4' />
            Open Menu
          </Button>
          <Button className='h-11 w-full gap-2' disabled type='button' variant='outline'>
            <RefreshCw aria-hidden='true' className='size-4' />
            Change Participation
          </Button>
          <Button className='h-10 w-full gap-2 text-red-500 hover:bg-red-50 hover:text-red-700' disabled type='button' variant='ghost'>
            <LogOut aria-hidden='true' className='size-4' />
            Leave Session
          </Button>
          <p className='text-center text-xs text-neutral-400'>
            Session mutations beyond joining remain deferred in Sprint 8.
          </p>
        </div>
      </div>
    </div>
  )
}