import { Eye, Loader2, Users2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type {
  GetTableContextSuccessResponse,
  SessionParticipationMode,
} from '@/contracts/rest/menu.contract'
import { cn } from '@/lib/utils'

type SessionChoicePanelProps = {
  context: GetTableContextSuccessResponse
  actionError?: string | null
  isJoining?: boolean
  onBrowseOnly: () => Promise<void>
  onJoinSession: (mode: SessionParticipationMode) => Promise<void>
}

const modeDescriptions: Record<SessionParticipationMode, string> = {
  BROWSE_ONLY: 'Browse the menu without placing an order.',
  SHARED_ORDER: 'Join the table shared order and add your own items.',
}

const explainerTiles: Array<{
  description: string
  icon: typeof Users2
  label: string
}> = [
  {
    description: 'Add your own items to one table order',
    icon: Users2,
    label: 'Join shared order',
  },
  {
    description: 'Read the menu without ordering',
    icon: Eye,
    label: 'Browse only',
  },
]

function modeLabel(mode: SessionParticipationMode) {
  switch (mode) {
    case 'SHARED_ORDER':
      return 'Join shared order'
    default:
      return 'Browse only'
  }
}

export function SessionChoicePanel({
  context,
  actionError,
  isJoining = false,
  onBrowseOnly,
  onJoinSession,
}: SessionChoicePanelProps) {
  const hasActiveSession = context.activeSession !== null
  const [selectedMode, setSelectedMode] = useState<SessionParticipationMode | null>(
    context.activeSession?.joinOptions[0] ?? null,
  )

  useEffect(() => {
    setSelectedMode(context.activeSession?.joinOptions[0] ?? null)
  }, [context.activeSession])

  const handleJoinSubmit = async (mode: SessionParticipationMode | null = selectedMode) => {
    if (!mode) {
      return
    }

    await onJoinSession(mode)
  }

  return (
    <div className='px-4 py-6'>
      <div className='mx-auto w-full max-w-md space-y-4'>
        <Card className='border border-neutral-200 bg-surface shadow-sm'>
          <CardContent className='space-y-3 p-4'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>{context.restaurant.name}</p>
                <p className='mt-0.5 text-xs text-neutral-500'>
                  Table {context.table.number} ·{' '}
                  {hasActiveSession ? 'Session is active at this table' : 'No active session'}
                </p>
              </div>
              <Badge
                className={cn(
                  'border-0 text-xs',
                  hasActiveSession ? 'bg-accent/20 text-accent' : 'bg-neutral-100 text-neutral-500',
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
                  Choose once how you want to participate. After this prompt, you&apos;ll land
                  directly in the menu.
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

        <div className='grid grid-cols-2 gap-2'>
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

        {hasActiveSession ? (
          <div className='space-y-3'>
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
                  disabled={isJoining}
                  key={mode}
                  onClick={() => {
                    setSelectedMode(mode)
                    if (mode === 'BROWSE_ONLY') {
                      onBrowseOnly()
                      return
                    }

                    void handleJoinSubmit(mode)
                  }}
                  type='button'
                  variant='ghost'
                >
                  <div className='flex w-full items-start justify-between gap-3'>
                    <div>
                      <p className='text-sm font-medium text-neutral-dark'>{modeLabel(mode)}</p>
                      <p className='mt-1 text-xs text-neutral-500'>{modeDescriptions[mode]}</p>
                    </div>
                    {isJoining && isSelected ? (
                      <Loader2
                        aria-hidden='true'
                        className='mt-0.5 size-4 animate-spin text-primary'
                      />
                    ) : null}
                  </div>
                </Button>
              )
            })}
          </div>
        ) : null}
      </div>
    </div>
  )
}
