import { Eye, Loader2, LogIn, User, Users2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import type {
  GetTableContextSuccessResponse,
  SessionParticipationMode,
} from '@/contracts/rest/menu.contract'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

type SessionChoicePanelProps = {
  context: GetTableContextSuccessResponse
  actionError?: string | null
  isJoining?: boolean
  isStarting?: boolean
  onBrowseOnly: () => void
  onIndependentBrowse: () => void
  onJoinSession: (mode: SessionParticipationMode) => Promise<void>
  onStartSharedSession: () => Promise<void>
}

const modeDescriptions: Record<SessionParticipationMode, string> = {
  BROWSE_ONLY: 'Browse the menu without placing orders',
  INDEPENDENT_ORDER: 'Keep your own bill separate from the table',
  SHARED_ORDER: 'Join the organizer-managed shared order',
}

const explainerTiles: Array<{
  description: string
  icon: typeof Users2
  label: string
}> = [
  {
    description: 'One bill, everyone follows the organizer',
    icon: Users2,
    label: 'Shared Order',
  },
  {
    description: 'Separate orders and separate billing',
    icon: User,
    label: 'Independent',
  },
  {
    description: 'Read the menu without ordering',
    icon: Eye,
    label: 'Browse Only',
  },
]

function modeLabel(mode: SessionParticipationMode) {
  switch (mode) {
    case 'SHARED_ORDER':
      return 'Shared Order'
    case 'INDEPENDENT_ORDER':
      return 'Independent Order'
    default:
      return 'Browse Only'
  }
}

export function SessionChoicePanel({
  context,
  actionError,
  isJoining = false,
  isStarting = false,
  onBrowseOnly,
  onIndependentBrowse,
  onJoinSession,
  onStartSharedSession,
}: SessionChoicePanelProps) {
  const hasActiveSession = context.activeSession !== null
  const [isJoinSheetOpen, setIsJoinSheetOpen] = useState(false)
  const [selectedMode, setSelectedMode] = useState<SessionParticipationMode | null>(
    context.activeSession?.joinOptions[0] ?? null,
  )

  useEffect(() => {
    setSelectedMode(context.activeSession?.joinOptions[0] ?? null)
  }, [context.activeSession])

  const handleJoinSubmit = async () => {
    if (!selectedMode) {
      return
    }

    await onJoinSession(selectedMode)
    setIsJoinSheetOpen(false)
  }

  return (
    <div className='px-4 py-6'>
      <div className='space-y-4'>
        <Card className='border border-neutral-200 bg-surface shadow-sm'>
          <CardContent className='space-y-3 p-4'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>
                  {context.restaurant.name}
                </p>
                <p className='mt-0.5 text-xs text-neutral-500'>
                  Table {context.table.number} ·{' '}
                  {hasActiveSession ? 'Session is active at this table' : 'No active session'}
                </p>
              </div>
              <Badge
                className={cn(
                  'border-0 text-xs',
                  hasActiveSession
                    ? 'bg-accent/20 text-accent'
                    : 'bg-neutral-100 text-neutral-500',
                )}
              >
                {hasActiveSession ? 'Active' : 'Open'}
              </Badge>
            </div>
            {hasActiveSession ? (
              <div className='rounded-xl border border-primary/15 bg-primary/5 p-3'>
                <p className='text-xs font-medium text-neutral-dark'>
                  Organized by {context.activeSession.organizerName}
                </p>
                <p className='mt-1 text-xs text-neutral-500'>
                  {context.activeSession.participantCount} participant
                  {context.activeSession.participantCount === 1 ? '' : 's'} already joined.
                  Choose how you want to participate before opening the menu.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {actionError ? (
          <Alert variant='destructive'>
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        ) : null}

        <div className='grid grid-cols-3 gap-2'>
          {explainerTiles.map(({ description, icon: Icon, label }) => (
            <div
              className='flex min-h-28 flex-col items-center space-y-1 rounded-lg border border-neutral-100 bg-surface p-3 text-center'
              key={label}
            >
              <div className='flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <Icon aria-hidden='true' className='size-4' />
              </div>
              <p className='text-xs font-medium leading-tight text-neutral-dark'>{label}</p>
              <p className='text-[10px] leading-tight text-neutral-400'>{description}</p>
            </div>
          ))}
        </div>

        <div className='space-y-3'>
          {hasActiveSession ? (
            <Button
              className='h-12 w-full gap-2 bg-primary text-white hover:bg-primary/90'
              disabled={isJoining || !context.activeSession}
              onClick={() => setIsJoinSheetOpen(true)}
              type='button'
            >
              <LogIn aria-hidden='true' className='size-4' />
              Join Existing Session
            </Button>
          ) : (
            <Button
              className='h-12 w-full gap-2 bg-primary text-white hover:bg-primary/90'
              disabled={isStarting}
              onClick={() => void onStartSharedSession()}
              type='button'
            >
              {isStarting ? (
                <Loader2 aria-hidden='true' className='size-4 animate-spin' />
              ) : (
                <Users2 aria-hidden='true' className='size-4' />
              )}
              Start Shared Session
            </Button>
          )}

          <div className='relative'>
            <div className='absolute inset-0 flex items-center'>
              <Separator />
            </div>
            <div className='relative flex justify-center text-xs'>
              <span className='bg-background px-2 text-neutral-400'>
                or continue without a session
              </span>
            </div>
          </div>

          <Button
            className='h-12 w-full gap-2'
            onClick={onIndependentBrowse}
            type='button'
            variant='secondary'
          >
            <User aria-hidden='true' className='size-4' />
            Order Independently
          </Button>

          <Button
            className='h-10 w-full gap-2 text-neutral-500 hover:text-neutral-dark'
            onClick={onBrowseOnly}
            type='button'
            variant='ghost'
          >
            <Eye aria-hidden='true' className='size-4' />
            Browse Menu Only
          </Button>
        </div>
      </div>

      <Sheet onOpenChange={setIsJoinSheetOpen} open={isJoinSheetOpen}>
        <SheetContent className='px-4 pb-8 pt-6' side='bottom'>
          <div className='mx-auto mb-6 h-1 w-12 rounded-full bg-neutral-200' />
          <SheetHeader className='space-y-1 text-left'>
            <SheetTitle>Join Session</SheetTitle>
            <SheetDescription>
              {context.activeSession
                ? `Organized by ${context.activeSession.organizerName} · ${context.activeSession.participantCount} participant${context.activeSession.participantCount === 1 ? '' : 's'} already joined`
                : 'Choose how you want to participate at this table.'}
            </SheetDescription>
          </SheetHeader>

          <div className='mt-5 space-y-3'>
            <Label className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
              Participation mode
            </Label>
            <div className='space-y-2'>
              {(context.activeSession?.joinOptions ?? []).map((mode) => {
                const isSelected = selectedMode === mode

                return (
                  <Button
                    aria-pressed={isSelected}
                    className={cn(
                      'h-auto w-full justify-start rounded-2xl border px-4 py-3 text-left',
                      isSelected
                        ? 'border-primary bg-primary/5 hover:bg-primary/10'
                        : 'border-neutral-200 bg-surface hover:border-primary/40 hover:bg-surface',
                    )}
                    key={mode}
                    onClick={() => setSelectedMode(mode)}
                    type='button'
                    variant='ghost'
                  >
                    <div className='flex w-full items-start justify-between gap-3'>
                      <div>
                        <p className='text-sm font-medium text-neutral-dark'>
                          {modeLabel(mode)}
                        </p>
                        <p className='mt-1 text-xs text-neutral-500'>
                          {modeDescriptions[mode]}
                        </p>
                      </div>
                      <div
                        className={cn(
                          'mt-0.5 size-4 rounded-full border',
                          isSelected
                            ? 'border-primary bg-primary shadow-[inset_0_0_0_3px_white]'
                            : 'border-neutral-300 bg-surface',
                        )}
                      />
                    </div>
                  </Button>
                )
              })}
            </div>

            <div className='space-y-2 pt-2'>
              <Button
                className='h-12 w-full bg-primary text-white hover:bg-primary/90'
                disabled={isJoining || !selectedMode}
                onClick={() => void handleJoinSubmit()}
                type='button'
              >
                {isJoining ? (
                  <Loader2 aria-hidden='true' className='size-4 animate-spin' />
                ) : null}
                Join Session
              </Button>
              <Button
                className='w-full'
                onClick={() => setIsJoinSheetOpen(false)}
                type='button'
                variant='ghost'
              >
                Cancel
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}