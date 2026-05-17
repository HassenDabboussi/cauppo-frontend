import { Loader2, MailPlus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { getApiErrorMessage } from '@/components/auth/auth-helpers'
import { InviteStaffDialog } from '@/components/manager/staff/invite-staff-dialog'
import { StaffInvitationsTable } from '@/components/manager/staff/staff-invitations-table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  ManagerStaffCreateInvitationBody,
  ManagerStaffInvitationLifecycle,
  ManagerStaffListResponse,
  ManagerStaffRole,
} from '@/contracts/rest/manager-staff.contract'
import {
  useCancelManagerStaffInvitationMutation,
  useCreateManagerStaffInvitationMutation,
  useManagerStaffListQuery,
  useResendManagerStaffInvitationMutation,
} from '@/services/api/manager-api'

type WorkspaceNotice = {
  description: string
  title: string
  tone: 'destructive' | 'success' | 'warning'
} | null

type PreviewActionState = {
  invitationId: string
  kind: 'cancel' | 'resend'
} | null

const roleLabels: Record<ManagerStaffRole, string> = {
  CASHIER: 'Cashier',
  CHEF: 'Chef',
  WAITER: 'Waiter',
}

const emptyStaffState: ManagerStaffListResponse = {
  invitations: [],
  pagination: {
    total: 0,
    page: 1,
    limit: 100,
    totalPages: 0,
    hasNext: false,
    hasPrevious: false,
  },
  summary: {
    totalInvitations: 0,
    waitersCount: 0,
    chefsCount: 0,
    cashiersCount: 0,
    pendingInvitations: 0,
    expiredInvitations: 0,
    cancelledInvitations: 0,
    declinedInvitations: 0,
  },
}

export function ManagerStaffPage() {
  const [searchValue, setSearchValue] = useState('')
  const [roleFilter, setRoleFilter] = useState<'ALL' | ManagerStaffRole>('ALL')
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [previewAction, setPreviewAction] = useState<PreviewActionState>(null)
  const [pendingCancelInvitationId, setPendingCancelInvitationId] = useState<string | null>(null)
  const [notice, setNotice] = useState<WorkspaceNotice>(null)
  const managerStaffQuery = useManagerStaffListQuery(undefined)
  const [createInvitation, { isLoading: isCreatingInvitation }] =
    useCreateManagerStaffInvitationMutation()
  const [resendInvitation] = useResendManagerStaffInvitationMutation()
  const [cancelInvitation] = useCancelManagerStaffInvitationMutation()

  const workspaceState = managerStaffQuery.data ?? emptyStaffState
  const summary = workspaceState.summary
  const restaurantName = workspaceState.invitations[0]?.contextName ?? 'your restaurant'

  const normalizedSearchValue = searchValue.trim().toLowerCase()

  const filteredInvitations = useMemo(() => {
    return workspaceState.invitations.filter((invitation) => {
      const matchesRole = roleFilter === 'ALL' || invitation.role === roleFilter
      const matchesSearch =
        normalizedSearchValue.length === 0 ||
        `${invitation.name} ${invitation.email} ${roleLabels[invitation.role]}`
          .toLowerCase()
          .includes(normalizedSearchValue)

      return matchesRole && matchesSearch
    })
  }, [normalizedSearchValue, roleFilter, workspaceState.invitations])

  const handleResendInvitation = async (invitation: ManagerStaffInvitationLifecycle) => {
    setPreviewAction({ invitationId: invitation.invitationId, kind: 'resend' })
    setNotice(null)

    try {
      await resendInvitation({
        invitationId: invitation.invitationId,
        email: invitation.email,
        name: invitation.name,
        role: invitation.role,
      }).unwrap()
      setNotice({
        title: 'Invitation resent',
        description: `${invitation.name} now has a refreshed invitation lifecycle backed by the manager staffing API.`,
        tone: 'success',
      })
    } catch (error) {
      setNotice({
        title: 'Invitation could not be resent',
        description: getApiErrorMessage(error, 'The invitation resend request failed.'),
        tone: 'destructive',
      })
    } finally {
      setPreviewAction(null)
    }
  }

  const handleConfirmCancelInvitation = async () => {
    if (!pendingCancelInvitationId) {
      return
    }

    setPreviewAction({ invitationId: pendingCancelInvitationId, kind: 'cancel' })
    setNotice(null)

    try {
      await cancelInvitation({ invitationId: pendingCancelInvitationId }).unwrap()
      setNotice({
        title: 'Invitation cancelled',
        description: 'The invitation thread now reflects the authoritative cancelled status.',
        tone: 'warning',
      })
    } catch (error) {
      setNotice({
        title: 'Invitation could not be cancelled',
        description: getApiErrorMessage(error, 'The cancellation request failed.'),
        tone: 'destructive',
      })
    } finally {
      setPreviewAction(null)
      setPendingCancelInvitationId(null)
    }
  }

  const handleInviteSubmit = async (values: ManagerStaffCreateInvitationBody) => {
    setNotice(null)

    try {
      const invitation = await createInvitation(values).unwrap()
      setNotice({
        title: 'Invitation sent',
        description: `${invitation.name} now appears in the invitation lifecycle list with the authoritative seven-day validity window.`,
        tone: 'success',
      })
      setIsInviteDialogOpen(false)
    } catch (error) {
      setNotice({
        title: 'Invitation could not be sent',
        description: getApiErrorMessage(error, 'The invitation request failed.'),
        tone: 'destructive',
      })
    }
  }

  const alertClassName =
    notice?.tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : notice?.tone === 'warning'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : undefined

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between'>
        <div className='space-y-2'>
          <div className='flex items-center gap-2'>
            <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
              Invitation-first staffing
            </Badge>
            <Badge
              className='border-accent/20 bg-accent/10 text-accent-foreground'
              variant='outline'
            >
              7-day validity
            </Badge>
          </div>
          <div>
            <h1 className='text-2xl font-semibold text-neutral-dark'>Staff</h1>
            <p className='mt-1 max-w-2xl text-sm leading-relaxed text-neutral-500'>
              Send, review, resend, and cancel invitation lifecycle rows while Sprint 23 stays
              scoped to delivery and readiness visibility only.
            </p>
          </div>
        </div>

        <div className='flex flex-col gap-3 sm:flex-row'>
          <div className='relative min-w-0 sm:w-72'>
            <Search className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
            <Input
              className='h-11 pl-9'
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder='Search invitations'
              value={searchValue}
            />
          </div>
          <Select
            onValueChange={(value) => setRoleFilter(value as 'ALL' | ManagerStaffRole)}
            value={roleFilter}
          >
            <SelectTrigger className='h-11 sm:w-44'>
              <SelectValue placeholder='Filter roles' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='ALL'>All roles</SelectItem>
              <SelectItem value='WAITER'>Waiters</SelectItem>
              <SelectItem value='CHEF'>Chefs</SelectItem>
              <SelectItem value='CASHIER'>Cashiers</SelectItem>
            </SelectContent>
          </Select>
          <Button
            className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
            onClick={() => setIsInviteDialogOpen(true)}
            type='button'
          >
            <MailPlus className='h-4 w-4' aria-hidden='true' />
            Invite staff
          </Button>
        </div>
      </div>

      {notice ? (
        <Alert
          className={alertClassName}
          variant={notice.tone === 'destructive' ? 'destructive' : 'default'}
        >
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      ) : null}

      {managerStaffQuery.isLoading ? (
        <Alert>
          <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
          <AlertTitle>Syncing staff workspace</AlertTitle>
          <AlertDescription>
            Cauppo is loading the authoritative staff roster and invitation lifecycle for this
            restaurant.
          </AlertDescription>
        </Alert>
      ) : null}

      {managerStaffQuery.isError ? (
        <Alert variant='destructive'>
          <AlertTitle>Staff workspace unavailable</AlertTitle>
          <AlertDescription className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <span>
              {getApiErrorMessage(
                managerStaffQuery.error,
                'The manager staff workspace could not be loaded.',
              )}
            </span>
            <Button
              onClick={() => void managerStaffQuery.refetch()}
              type='button'
              variant='outline'
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Alert>
        <AlertTitle>Invitation lifecycle only</AlertTitle>
        <AlertDescription>
          Invitation reads, create, resend, and cancel actions are live here. Staff acceptance,
          activation, and roster CRUD remain outside the approved Sprint 23 manager lane.
        </AlertDescription>
      </Alert>

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
              <MailPlus className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Total invitations</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.totalInvitations}</p>
            </div>
          </CardContent>
        </Card>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent-foreground'>
              <MailPlus className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Pending</p>
              <p className='text-2xl font-semibold text-neutral-dark'>
                {summary.pendingInvitations}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-900/5 text-neutral-700'>
              <MailPlus className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Expired</p>
              <p className='text-2xl font-semibold text-neutral-dark'>
                {summary.expiredInvitations}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-900'>
              <MailPlus className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Cancelled / Declined</p>
              <p className='text-2xl font-semibold text-neutral-dark'>
                {summary.cancelledInvitations} / {summary.declinedInvitations}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className='border-border bg-surface/95 shadow-sm'>
        <CardHeader>
          <CardTitle>Invitation threads</CardTitle>
          <CardDescription>
            Pending and historical invitation rows stay visible here so managers can prove delivery
            readiness without implying roster activation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StaffInvitationsTable
            cancelingInvitationId={
              previewAction?.kind === 'cancel' ? previewAction.invitationId : null
            }
            invitations={filteredInvitations}
            onCancel={(invitation) => setPendingCancelInvitationId(invitation.invitationId)}
            onResend={(invitation) => void handleResendInvitation(invitation)}
            resendingInvitationId={
              previewAction?.kind === 'resend' ? previewAction.invitationId : null
            }
            title='Invitation send, resend, and cancel remain in scope; roster appearance is intentionally deferred.'
          />
        </CardContent>
      </Card>

      <InviteStaffDialog
        isSubmitting={isCreatingInvitation}
        onOpenChange={setIsInviteDialogOpen}
        onSubmit={handleInviteSubmit}
        open={isInviteDialogOpen}
        restaurantName={restaurantName}
      />

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) {
            setPendingCancelInvitationId(null)
          }
        }}
        open={Boolean(pendingCancelInvitationId)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              This marks the invitation thread as cancelled through the shared invitation lifecycle
              endpoint and keeps the row out of the active roster.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep invitation</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmCancelInvitation()}>
              Confirm cancellation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
