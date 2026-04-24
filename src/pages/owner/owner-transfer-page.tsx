import { ArrowLeft, CircleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { OwnershipTransferPanel } from '@/components/owner/ownership-transfer-panel'
import { ContentForbiddenState, SectionUnavailableCard } from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { OwnerOrganizationTransferState } from '@/contracts/rest/owner.contract'
import {
  useCancelOwnerOrganizationTransferMutation,
  useCreateOwnerOrganizationTransferMutation,
  useGetOwnerOrganizationTransferQuery,
} from '@/services/api/owner-api'

const missingOwnerContextPattern =
  /(owner|organization)\s+context|selected\s+owner|select\s+an?\s+owner|owner\s+scope/i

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

const getTransferRefreshNotice = (error: unknown, hasOwnerTransferSnapshot: boolean) => {
  if (!error || !hasOwnerTransferSnapshot) {
    return null
  }

  if (isMissingOwnerContextError(error)) {
    return {
      title: 'Owner context required for refresh',
      description:
        'The selected owner organization context is missing, so the latest read could not refresh. The last confirmed current-owner transfer snapshot stays visible until the next successful owner read.',
      tone: 'warning' as const,
    }
  }

  if (isApiError(error) && error.status === 403) {
    return {
      title: 'Owner transfer refresh is forbidden',
      description:
        'Your session cannot refresh this owner transfer right now. The last confirmed current-owner transfer snapshot remains visible so the authoritative state does not disappear during this degraded read.',
      tone: 'destructive' as const,
    }
  }

  return {
    title: 'Showing the last confirmed transfer snapshot',
    description:
      'The latest owner transfer read could not refresh right now. The most recent confirmed current-owner state remains on screen, including its expiration timestamp, until a later refresh succeeds.',
    tone: 'warning' as const,
  }
}

export function OwnerTransferPage() {
  const transferQuery = useGetOwnerOrganizationTransferQuery()
  const [createTransfer, createTransferState] = useCreateOwnerOrganizationTransferMutation()
  const [cancelTransfer, cancelTransferState] = useCancelOwnerOrganizationTransferMutation()
  const [lastResolvedTransfer, setLastResolvedTransfer] =
    useState<OwnerOrganizationTransferState | null>(null)
  const [hasResolvedTransferSnapshot, setHasResolvedTransferSnapshot] = useState(false)

  useEffect(() => {
    if (transferQuery.data === undefined) {
      return
    }

    setLastResolvedTransfer(transferQuery.data.transfer ?? null)
    setHasResolvedTransferSnapshot(true)
  }, [transferQuery.data])

  const transfer =
    transferQuery.data?.transfer ?? (hasResolvedTransferSnapshot ? lastResolvedTransfer : null)
  const isMissingContext = isMissingOwnerContextError(transferQuery.error)
  const isForbidden =
    isApiError(transferQuery.error) && transferQuery.error.status === 403 && !isMissingContext
  const isUnavailable =
    !transferQuery.isLoading &&
    !hasResolvedTransferSnapshot &&
    Boolean(transferQuery.error) &&
    !isForbidden &&
    !isMissingContext
  const refreshNotice = getTransferRefreshNotice(transferQuery.error, hasResolvedTransferSnapshot)

  const handleRefresh = () => {
    void transferQuery.refetch()
  }

  const handleInitiateTransfer = async (targetEmail: string) => {
    await createTransfer({ targetEmail }).unwrap()
  }

  const handleCancelTransfer = async (transferId: string) => {
    await cancelTransfer(transferId).unwrap()
  }

  if (isForbidden && !hasResolvedTransferSnapshot) {
    return (
      <ContentForbiddenState description='Only organization owners can access the current-owner ownership-transfer workspace.' />
    )
  }

  if (isMissingContext && !hasResolvedTransferSnapshot) {
    return (
      <SectionUnavailableCard
        action={{ label: 'Retry', onClick: handleRefresh }}
        description='Select an owner organization context, then retry loading the current-owner ownership-transfer workspace.'
        title='Owner context required'
      />
    )
  }

  if (isUnavailable) {
    return (
      <SectionUnavailableCard
        action={{ label: 'Retry', onClick: handleRefresh }}
        description={getApiErrorMessage(
          transferQuery.error,
          'Unable to load the owner transfer state right now.',
        )}
        title='Ownership transfer unavailable'
      />
    )
  }

  return (
    <div className='space-y-8'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div className='space-y-3'>
          <Button asChild size='sm' variant='outline'>
            <Link to='/owner/profile'>
              <ArrowLeft className='h-4 w-4' aria-hidden='true' />
              Back to profile
            </Link>
          </Button>
          <div>
            <div className='flex flex-wrap items-center gap-3'>
              <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>
                Ownership Transfer
              </h1>
              <Badge
                className='border-destructive/20 bg-destructive/10 text-destructive'
                variant='outline'
              >
                Current owner only
              </Badge>
            </div>
            <p className='mt-1 max-w-3xl text-sm leading-6 text-neutral-500'>
              Initiate the current-owner transfer flow, monitor the latest pending, cancelled, or
              expired state, and expose cancel only while the request remains cancellable.
            </p>
          </div>
        </div>

        <Badge className='border-neutral-200 bg-background text-neutral-500' variant='outline'>
          Owner governance workspace
        </Badge>
      </div>

      <Alert>
        <CircleAlert className='h-4 w-4' aria-hidden='true' />
        <AlertTitle>Current-owner scope only</AlertTitle>
        <AlertDescription>
          This route handles initiation plus pending, cancelled, and expired visibility from the
          current owner’s perspective. Recipient acceptance, decline, and completion controls stay
          outside Sprint 10 scope.
        </AlertDescription>
      </Alert>

      <OwnershipTransferPanel
        isCancellingTransfer={cancelTransferState.isLoading}
        isCreatingTransfer={createTransferState.isLoading}
        isLoading={transferQuery.isLoading && !hasResolvedTransferSnapshot}
        isRefreshing={transferQuery.isFetching}
        onCancelTransfer={handleCancelTransfer}
        onInitiateTransfer={handleInitiateTransfer}
        onRefresh={handleRefresh}
        refreshStateNotice={refreshNotice}
        transfer={transfer}
      />
    </div>
  )
}
