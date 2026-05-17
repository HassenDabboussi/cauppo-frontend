import { Eye, ShoppingBag, UtensilsCrossed } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import type {
  ActiveTableSession,
  GetTableSessionSuccessResponse,
  SessionParticipationMode,
  TableSessionParticipantRole,
  TableSessionStatus,
} from '@/contracts/rest/menu.contract'
import { cn } from '@/lib/utils'

type SessionViewPanelProps = {
  activeOrderId?: string | null
  activeSession: ActiveTableSession
  actionError?: string | null
  canManageSharedCart?: boolean
  participantRole?: TableSessionParticipantRole | null
  sessionDetail: GetTableSessionSuccessResponse
  onOpenCart?: () => void
  onOpenMenu: () => void
  onOpenOrder?: () => void
}

const participationModeLabels: Record<SessionParticipationMode, string> = {
  BROWSE_ONLY: 'Browsing',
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
  activeOrderId,
  activeSession,
  actionError,
  canManageSharedCart = false,
  participantRole,
  sessionDetail,
  onOpenCart,
  onOpenMenu,
  onOpenOrder,
}: SessionViewPanelProps) {
  const participantCount = sessionDetail.tableSession.participantCount
  const myMode = sessionDetail.tableSession.myParticipationMode
  const sharedCart = sessionDetail.sharedCart
  const placedOrder = sessionDetail.placedOrder
  const mySection = sharedCart.participants.find((participant) =>
    participant.lines.some((line) => line.canEdit),
  )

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
            <Badge className='border-0 bg-accent/20 text-xs text-accent'>Organizer</Badge>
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
              <span className='font-medium text-neutral-dark'>{activeSession.organizerName}</span>
            </p>
          </CardContent>
        </Card>

        <div className='space-y-2'>
          <p className='text-xs font-medium uppercase tracking-[0.16em] text-neutral-500'>
            Participants
          </p>
          <ScrollArea className='w-full whitespace-nowrap'>
            <ul className='flex list-none gap-2 pb-1'>
              <li className='flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-200 bg-surface px-2.5 py-1.5'>
                <div className='flex size-5 items-center justify-center rounded-full bg-primary/20 text-[8px] font-bold text-primary'>
                  {getInitials(activeSession.organizerName)}
                </div>
                <span className='text-xs font-medium text-neutral-dark'>
                  {activeSession.organizerName}
                </span>
                <Badge className='h-4 border-0 bg-accent/20 px-1 text-[9px] text-accent'>
                  Organizer
                </Badge>
              </li>
              {participantCount > 1 ? (
                <li className='flex shrink-0 items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-500'>
                  +{participantCount - 1} more
                </li>
              ) : null}
              <li>
                <Badge className='h-6 shrink-0 border-0 bg-neutral-100 px-2 text-[9px] text-neutral-500'>
                  {sessionDetail.tableSession.myParticipationMode}
                </Badge>
              </li>
            </ul>
          </ScrollArea>
        </div>

        {myMode === 'BROWSE_ONLY' ? (
          <Alert className='border-neutral-200 bg-neutral-50'>
            <Eye aria-hidden='true' className='size-4 text-neutral-400' />
            <AlertDescription className='text-xs text-neutral-500'>
              You&apos;re browsing only. Menu access stays open, but order submission remains locked
              until you join in an ordering mode.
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
                {`${sharedCart.participants.reduce((sum, section) => sum + section.lines.reduce((lineSum, line) => lineSum + line.quantity, 0), 0)} item${sharedCart.participants.reduce((sum, section) => sum + section.lines.reduce((lineSum, line) => lineSum + line.quantity, 0), 0) === 1 ? '' : 's'} in the shared cart · ${formatPrice(sharedCart.tableTotal)}`}
              </p>
              {mySection ? (
                <p className='text-xs text-neutral-500'>
                  Your section is {mySection.ready ? 'ready' : 'not ready'} ·{' '}
                  {formatPrice(mySection.subtotal)}
                </p>
              ) : null}
              {placedOrder ? (
                <Button className='w-full' onClick={onOpenOrder} type='button' variant='outline'>
                  Track placed table order
                </Button>
              ) : null}
              {canManageSharedCart ? (
                <Button className='w-full' onClick={onOpenCart} type='button' variant='outline'>
                  Open shared cart
                </Button>
              ) : (
                <p className='text-xs text-neutral-500'>
                  Each diner can edit their own shared-cart lines before marking ready.
                </p>
              )}
            </CardContent>
          </Card>
        ) : null}

        {activeOrderId && myMode === 'SHARED_ORDER' ? (
          <Button className='w-full' onClick={onOpenOrder} type='button' variant='outline'>
            Track active order
          </Button>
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
          {onOpenCart ? (
            <Button
              className='h-11 w-full gap-2'
              onClick={onOpenCart}
              type='button'
              variant='outline'
            >
              <ShoppingBag aria-hidden='true' className='size-4' />
              Open Cart
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
