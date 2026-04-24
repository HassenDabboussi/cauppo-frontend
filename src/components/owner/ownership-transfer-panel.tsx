import { CircleAlert, Clock3, Loader2, ShieldAlert } from 'lucide-react'
import { useState } from 'react'

import { getApiErrorMessage, isApiError, validateEmail } from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  OwnerOrganizationTransferState,
  OwnerVisibleOrganizationTransferStatus,
} from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'

const TRANSFER_CONFIRMATION_VALUE = 'TRANSFER'
const warningAlertClassName = 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'
const missingOwnerContextPattern =
  /(owner|organization)\s+context|selected\s+owner|select\s+an?\s+owner|owner\s+scope/i

type TransferFormField = 'confirmation' | 'targetEmail'

type TransferNotice = {
  title: string
  description: string
  tone: 'default' | 'destructive' | 'warning'
} | null

type OwnershipTransferPanelProps = {
  transfer: OwnerOrganizationTransferState | null
  refreshStateNotice?: TransferNotice
  isLoading: boolean
  isRefreshing: boolean
  isCreatingTransfer: boolean
  isCancellingTransfer: boolean
  onCancelTransfer: (transferId: string) => Promise<void>
  onInitiateTransfer: (targetEmail: string) => Promise<void>
  onRefresh: () => void
}

const statusBadgeClassNames: Record<OwnerVisibleOrganizationTransferStatus, string> = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
  CANCELLED: 'border-neutral-200 bg-background text-neutral-600',
  EXPIRED: 'border-slate-200 bg-slate-100 text-slate-700',
}

const statusCardClassNames: Record<OwnerVisibleOrganizationTransferStatus, string> = {
  PENDING: 'border-amber-200 bg-amber-50/70',
  CANCELLED: 'border-neutral-200 bg-background',
  EXPIRED: 'border-slate-200 bg-slate-50/70',
}

const formatDateTime = (value: string) => {
  if (!value) {
    return 'Unknown time'
  }

  const date = new Date(value)

  if (Number.isNaN(date.valueOf())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

const resolveTransferStateCopy = (transfer: OwnerOrganizationTransferState) => {
  switch (transfer.status) {
    case 'PENDING':
      return {
        detail: `Expires ${formatDateTime(transfer.expiresAt)}`,
        helper:
          'The recipient must accept within 24 hours. You can still cancel this request while it remains pending.',
        title: 'Awaiting recipient action',
      }
    case 'CANCELLED':
      return {
        detail: `Cancelled by you ${formatDateTime(transfer.cancelledAt ?? transfer.createdAt)}`,
        helper:
          'This request will stay visible as the latest owner-side terminal state until you replace it with a newer transfer.',
        title: 'Transfer cancelled',
      }
    case 'EXPIRED':
      return {
        detail: `Expired ${formatDateTime(transfer.expiredAt ?? transfer.expiresAt)}`,
        helper:
          'This request can no longer be accepted. Start a new transfer when you are ready to offer ownership again.',
        title: 'Transfer expired',
      }
  }
}

const isMissingOwnerContextError = (error: unknown) => {
  if (!isApiError(error)) {
    return false
  }

  return (
    missingOwnerContextPattern.test(error.message) ||
    error.code.toLowerCase().includes('context') ||
    error.code.toLowerCase().includes('scope')
  )
}

const resolveTransferActionFailureNotice = (
  error: unknown,
  fallbackTitle: string,
  fallbackMessage: string,
): Exclude<TransferNotice, null> => {
  if (isMissingOwnerContextError(error)) {
    return {
      title: 'Owner context required',
      description:
        'Select an owner organization context, then retry this ownership-transfer action.',
      tone: 'warning',
    }
  }

  if (isApiError(error) && error.status === 403) {
    return {
      title: 'Only organization owners can manage transfers',
      description:
        'This ownership-transfer action is restricted to the current owner for the selected organization.',
      tone: 'destructive',
    }
  }

  if (isApiError(error) && error.status === 409 && error.code === 'TRANSFER_PENDING') {
    return {
      title: 'A pending transfer already exists',
      description:
        'Cancel the existing ownership transfer or wait for it to resolve before starting another one.',
      tone: 'warning',
    }
  }

  return {
    title: fallbackTitle,
    description: getApiErrorMessage(error, fallbackMessage),
    tone: 'destructive',
  }
}

function TransferStateNotice({ notice }: { notice: Exclude<TransferNotice, null> }) {
  return (
    <Alert
      className={notice.tone === 'warning' ? warningAlertClassName : undefined}
      variant={notice.tone === 'destructive' ? 'destructive' : 'default'}
    >
      <CircleAlert className='h-4 w-4' aria-hidden='true' />
      <AlertTitle>{notice.title}</AlertTitle>
      <AlertDescription>{notice.description}</AlertDescription>
    </Alert>
  )
}

function TransferStatusSkeleton() {
  return (
    <div className='space-y-4'>
      <Skeleton className='h-20 rounded-2xl' />
      <Skeleton className='h-20 rounded-2xl' />
    </div>
  )
}

export function OwnershipTransferPanel({
  transfer,
  refreshStateNotice = null,
  isLoading,
  isRefreshing,
  isCreatingTransfer,
  isCancellingTransfer,
  onCancelTransfer,
  onInitiateTransfer,
  onRefresh,
}: OwnershipTransferPanelProps) {
  const [targetEmail, setTargetEmail] = useState('')
  const [confirmationValue, setConfirmationValue] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<TransferFormField, string>>>({})
  const [notice, setNotice] = useState<TransferNotice>(null)

  const emailValidationMessage = targetEmail.trim().length > 0 ? validateEmail(targetEmail) : null
  const hasPendingTransfer = transfer?.status === 'PENDING'
  const confirmationMatches = confirmationValue.trim().toUpperCase() === TRANSFER_CONFIRMATION_VALUE
  const isSubmitDisabled =
    hasPendingTransfer ||
    !targetEmail.trim() ||
    Boolean(emailValidationMessage) ||
    !confirmationMatches ||
    isCreatingTransfer

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Partial<Record<TransferFormField, string>> = {}
    const normalizedEmail = targetEmail.trim().toLowerCase()
    const nextEmailError = validateEmail(normalizedEmail)

    if (nextEmailError) {
      nextErrors.targetEmail = nextEmailError
    }

    if (!confirmationMatches) {
      nextErrors.confirmation = `Type ${TRANSFER_CONFIRMATION_VALUE} exactly to confirm this action.`
    }

    if (hasPendingTransfer) {
      setNotice({
        title: 'A pending transfer already exists',
        description:
          'Cancel the current request or wait for it to resolve before creating another ownership transfer.',
        tone: 'warning',
      })
      setFieldErrors(nextErrors)
      return
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    try {
      await onInitiateTransfer(normalizedEmail)
      setTargetEmail('')
      setConfirmationValue('')
      setFieldErrors({})
      setNotice({
        title: 'Transfer initiated',
        description:
          'The owner-side view will keep showing this transfer while it is pending, cancelled, or expired.',
        tone: 'default',
      })
    } catch (error) {
      setNotice(
        resolveTransferActionFailureNotice(
          error,
          'Unable to initiate transfer',
          'The ownership transfer could not be created right now. Please retry.',
        ),
      )
    }
  }

  const handleCancelTransfer = async () => {
    if (!transfer || transfer.status !== 'PENDING') {
      return
    }

    try {
      await onCancelTransfer(transfer.transferId)
      setNotice({
        title: 'Transfer cancelled',
        description:
          'The latest owner-visible transfer state will now remain visible as cancelled until a newer request replaces it.',
        tone: 'default',
      })
    } catch (error) {
      setNotice(
        resolveTransferActionFailureNotice(
          error,
          'Unable to cancel transfer',
          'The pending transfer could not be cancelled right now. Please retry.',
        ),
      )
    }
  }

  const stateCopy = transfer ? resolveTransferStateCopy(transfer) : null

  return (
    <div className='max-w-3xl space-y-6'>
      {notice ? <TransferStateNotice notice={notice} /> : null}
      {refreshStateNotice ? <TransferStateNotice notice={refreshStateNotice} /> : null}

      <Card className='border-destructive/30 shadow-sm'>
        <CardHeader className='space-y-3'>
          <div className='flex flex-wrap items-center gap-3'>
            <CardTitle className='text-destructive'>Initiate ownership transfer</CardTitle>
            <Badge
              className='border-destructive/20 bg-destructive/10 text-destructive'
              variant='outline'
            >
              High-friction confirmation
            </Badge>
          </div>
          <CardDescription className='max-w-2xl text-sm leading-6 text-neutral-500'>
            Transfer full organization ownership to another user. The recipient must accept within
            24 hours, and Sprint 10 intentionally excludes recipient acceptance, decline, or
            completion controls from this page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className='space-y-5' onSubmit={handleSubmit}>
            <div className='space-y-2'>
              <Label htmlFor='owner-transfer-target-email'>Recipient email</Label>
              <Input
                aria-invalid={fieldErrors.targetEmail ? 'true' : 'false'}
                autoComplete='email'
                disabled={isCreatingTransfer}
                id='owner-transfer-target-email'
                onChange={(event) => {
                  setTargetEmail(event.target.value)
                  setFieldErrors((current) => ({ ...current, targetEmail: undefined }))
                }}
                placeholder='newowner@example.com'
                type='email'
                value={targetEmail}
              />
              <p className='text-sm text-neutral-500'>
                Use the email the next owner will use for their Cauppo account. If they do not have
                one yet, they can register first and still accept the same transfer later.
              </p>
              {fieldErrors.targetEmail ? (
                <p className='text-sm text-red-700'>{fieldErrors.targetEmail}</p>
              ) : null}
            </div>

            {hasPendingTransfer ? (
              <Alert className={warningAlertClassName}>
                <Clock3 className='h-4 w-4' aria-hidden='true' />
                <AlertTitle>Pending transfer already in progress</AlertTitle>
                <AlertDescription>
                  Only one pending ownership transfer can exist at a time. Cancel the active request
                  below before creating a different one.
                </AlertDescription>
              </Alert>
            ) : null}

            <Alert variant='destructive'>
              <ShieldAlert className='h-4 w-4' aria-hidden='true' />
              <AlertTitle>Are you absolutely sure?</AlertTitle>
              <AlertDescription className='space-y-4'>
                <p>
                  This action offers full organization ownership to{' '}
                  <strong className='text-current'>
                    {targetEmail.trim() || 'the recipient email above'}
                  </strong>
                  . To continue, type {TRANSFER_CONFIRMATION_VALUE} exactly.
                </p>
                <div className='space-y-2'>
                  <Label htmlFor='owner-transfer-confirmation'>Confirmation</Label>
                  <Input
                    aria-invalid={fieldErrors.confirmation ? 'true' : 'false'}
                    className='border-destructive/40'
                    disabled={isCreatingTransfer}
                    id='owner-transfer-confirmation'
                    onChange={(event) => {
                      setConfirmationValue(event.target.value)
                      setFieldErrors((current) => ({ ...current, confirmation: undefined }))
                    }}
                    placeholder='Type TRANSFER to confirm'
                    value={confirmationValue}
                  />
                  {fieldErrors.confirmation ? (
                    <p className='text-sm text-red-100'>{fieldErrors.confirmation}</p>
                  ) : null}
                </div>
                <div className='flex justify-end'>
                  <Button disabled={isSubmitDisabled} type='submit' variant='destructive'>
                    {isCreatingTransfer ? (
                      <>
                        <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                        Initiating transfer
                      </>
                    ) : (
                      'Initiate transfer'
                    )}
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          </form>
        </CardContent>
      </Card>

      <Card className='shadow-sm'>
        <CardHeader className='space-y-3'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div>
              <CardTitle>Transfer request status</CardTitle>
              <CardDescription className='mt-1 max-w-2xl text-sm leading-6 text-neutral-500'>
                This current-owner view keeps the latest pending, cancelled, or expired transfer on
                screen. Cancel remains available only while the request is still pending.
              </CardDescription>
            </div>
            {isRefreshing && !isLoading ? (
              <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                Refreshing snapshot
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TransferStatusSkeleton />
          ) : !transfer ? (
            <div className='rounded-2xl border border-dashed border-neutral-300 bg-background px-5 py-6 text-sm text-neutral-500'>
              <p className='font-medium text-neutral-dark'>No active or past transfers</p>
              <p className='mt-2'>
                Once you initiate an ownership transfer, the latest pending, cancelled, or expired
                state will remain visible here for the current owner.
              </p>
              <div className='mt-4'>
                <Button onClick={onRefresh} type='button' variant='outline'>
                  Refresh transfer state
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                'space-y-4 rounded-2xl border p-5 shadow-sm transition-colors duration-150',
                statusCardClassNames[transfer.status],
              )}
            >
              <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
                <div className='space-y-2'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <p className='text-base font-semibold text-neutral-dark'>
                      To: {transfer.targetEmail}
                    </p>
                    <Badge className={statusBadgeClassNames[transfer.status]} variant='outline'>
                      {transfer.status}
                    </Badge>
                  </div>
                  <p className='text-sm text-neutral-600'>{stateCopy?.title}</p>
                  {transfer.targetUser?.name ? (
                    <p className='text-sm text-neutral-500'>
                      Recipient account: {transfer.targetUser.name}
                    </p>
                  ) : null}
                </div>

                {transfer.status === 'PENDING' ? (
                  <Button
                    className='border-red-200 text-red-700 hover:bg-red-50 hover:text-red-700'
                    disabled={isCancellingTransfer}
                    onClick={handleCancelTransfer}
                    type='button'
                    variant='outline'
                  >
                    {isCancellingTransfer ? (
                      <>
                        <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                        Cancelling
                      </>
                    ) : (
                      'Cancel transfer'
                    )}
                  </Button>
                ) : null}
              </div>

              <div className='space-y-2 text-sm text-neutral-600'>
                <p>
                  <span className='font-medium text-neutral-dark'>Created:</span>{' '}
                  {formatDateTime(transfer.createdAt)}
                </p>
                <p>
                  <span className='font-medium text-neutral-dark'>Expires:</span>{' '}
                  {formatDateTime(transfer.expiresAt)}
                </p>
                <p>
                  <span className='font-medium text-neutral-dark'>Current state:</span>{' '}
                  {stateCopy?.detail}
                </p>
              </div>

              <Alert>
                <CircleAlert className='h-4 w-4' aria-hidden='true' />
                <AlertTitle>Current-owner visibility</AlertTitle>
                <AlertDescription>{stateCopy?.helper}</AlertDescription>
              </Alert>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
