import { Loader2, MailPlus, Search, UsersRound } from 'lucide-react'
import { useMemo, useState } from 'react'

import { getApiErrorMessage } from '@/components/auth/auth-helpers'
import { EditStaffDialog } from '@/components/manager/staff/edit-staff-dialog'
import { InviteStaffDialog } from '@/components/manager/staff/invite-staff-dialog'
import { StaffInvitationsTable } from '@/components/manager/staff/staff-invitations-table'
import { StaffRosterTable } from '@/components/manager/staff/staff-roster-table'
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
  ManagerStaffMember,
  ManagerStaffRole,
  ManagerStaffStatus,
  ManagerStaffUpdateBody,
} from '@/contracts/rest/manager-staff.contract'
import {
  useCancelManagerStaffInvitationMutation,
  useCreateManagerStaffInvitationMutation,
  useDeleteManagerStaffMutation,
  useManagerStaffListQuery,
  useResendManagerStaffInvitationMutation,
  useUpdateManagerStaffMutation,
  useUpdateManagerStaffStatusMutation,
} from '@/services/api/manager-api'

type WorkspaceNotice = {
  description: string
  title: string
  tone: 'destructive' | 'success' | 'warning'
} | null

type PreviewActionState = {
  id: string
  kind: 'cancel' | 'delete' | 'resend' | 'status' | 'update'
} | null

const roleLabels: Record<ManagerStaffRole, string> = {
  CASHIER: 'Cashier',
  CHEF: 'Chef',
  WAITER: 'Waiter',
}

const rosterStatusLabels: Record<'ALL' | ManagerStaffStatus, string> = {
  ACTIVE: 'Active roster',
  ALL: 'All roster rows',
  INACTIVE: 'Inactive roster',
  PENDING: 'Pending roster',
}

const emptyStaffState: ManagerStaffListResponse = {
  staff: [],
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
    totalActive: 0,
    totalInactive: 0,
    totalPending: 0,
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
  const [rosterStatusFilter, setRosterStatusFilter] = useState<'ALL' | ManagerStaffStatus>('ALL')
  const [invitationStatusFilter, setInvitationStatusFilter] = useState<
    'ALL' | ManagerStaffInvitationLifecycle['status']
  >('ALL')
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<ManagerStaffMember | null>(null)
  const [pendingRemovalMember, setPendingRemovalMember] = useState<ManagerStaffMember | null>(null)
  const [previewAction, setPreviewAction] = useState<PreviewActionState>(null)
  const [pendingCancelInvitationId, setPendingCancelInvitationId] = useState<string | null>(null)
  const [notice, setNotice] = useState<WorkspaceNotice>(null)
  const managerStaffQuery = useManagerStaffListQuery(undefined)
  const [createInvitation, { isLoading: isCreatingInvitation }] =
    useCreateManagerStaffInvitationMutation()
  const [resendInvitation] = useResendManagerStaffInvitationMutation()
  const [cancelInvitation] = useCancelManagerStaffInvitationMutation()
  const [updateStaff, { isLoading: isUpdatingStaff }] = useUpdateManagerStaffMutation()
  const [updateStaffStatus] = useUpdateManagerStaffStatusMutation()
  const [deleteStaff] = useDeleteManagerStaffMutation()

  const workspaceState = managerStaffQuery.data ?? emptyStaffState
  const summary = workspaceState.summary
  const restaurantName =
    workspaceState.staff[0]?.invitation?.contextName ??
    workspaceState.invitations[0]?.contextName ??
    'your restaurant'

  const normalizedSearchValue = searchValue.trim().toLowerCase()

  const filteredStaff = useMemo(() => {
    return workspaceState.staff.filter((member) => {
      const matchesRole = roleFilter === 'ALL' || member.role === roleFilter
      const matchesStatus = rosterStatusFilter === 'ALL' || member.status === rosterStatusFilter
      const matchesSearch =
        normalizedSearchValue.length === 0 ||
        `${member.name} ${member.email} ${roleLabels[member.role]} ${member.status}`
          .toLowerCase()
          .includes(normalizedSearchValue)

      return matchesRole && matchesStatus && matchesSearch
    })
  }, [normalizedSearchValue, roleFilter, rosterStatusFilter, workspaceState.staff])

  const filteredInvitations = useMemo(() => {
    return workspaceState.invitations.filter((invitation) => {
      const matchesRole = roleFilter === 'ALL' || invitation.role === roleFilter
      const matchesStatus =
        invitationStatusFilter === 'ALL' || invitation.status === invitationStatusFilter
      const matchesSearch =
        normalizedSearchValue.length === 0 ||
        `${invitation.name} ${invitation.email} ${roleLabels[invitation.role]} ${invitation.status}`
          .toLowerCase()
          .includes(normalizedSearchValue)

      return matchesRole && matchesStatus && matchesSearch
    })
  }, [invitationStatusFilter, normalizedSearchValue, roleFilter, workspaceState.invitations])

  const handleResendInvitation = async (invitation: ManagerStaffInvitationLifecycle) => {
    setPreviewAction({ id: invitation.invitationId, kind: 'resend' })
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
        description: `${invitation.name} now has a refreshed invitation lifecycle for this restaurant.`,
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

    setPreviewAction({ id: pendingCancelInvitationId, kind: 'cancel' })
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
        description: `${invitation.name} now appears in the invitation lifecycle list with the current pending window.`,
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

  const handleUpdateStaff = async (values: ManagerStaffUpdateBody) => {
    if (!editingMember) {
      return
    }

    setPreviewAction({ id: editingMember.id, kind: 'update' })
    setNotice(null)

    try {
      const updated = await updateStaff({
        staffId: editingMember.id,
        body: values,
      }).unwrap()
      setNotice({
        title: 'Staff member updated',
        description: `${updated.name} now reflects the latest roster assignment details.`,
        tone: 'success',
      })
      setEditingMember(null)
    } catch (error) {
      setNotice({
        title: 'Staff member could not be updated',
        description: getApiErrorMessage(error, 'The roster update failed.'),
        tone: 'destructive',
      })
    } finally {
      setPreviewAction(null)
    }
  }

  const handleToggleStatus = async (member: ManagerStaffMember) => {
    setPreviewAction({ id: member.id, kind: 'status' })
    setNotice(null)

    try {
      const updated = await updateStaffStatus({
        staffId: member.id,
        body: {
          isActive: !member.isActive,
        },
      }).unwrap()
      setNotice({
        title: updated.isActive ? 'Staff member reactivated' : 'Staff member deactivated',
        description: `${updated.name} now reflects the latest restaurant access state.`,
        tone: updated.isActive ? 'success' : 'warning',
      })
    } catch (error) {
      setNotice({
        title: 'Staff status could not be updated',
        description: getApiErrorMessage(error, 'The roster status update failed.'),
        tone: 'destructive',
      })
    } finally {
      setPreviewAction(null)
    }
  }

  const handleConfirmDeleteStaff = async () => {
    if (!pendingRemovalMember) {
      return
    }

    setPreviewAction({ id: pendingRemovalMember.id, kind: 'delete' })
    setNotice(null)

    try {
      const deleted = await deleteStaff({ staffId: pendingRemovalMember.id }).unwrap()
      setNotice({
        title: 'Staff access removed',
        description: deleted.message,
        tone: 'warning',
      })
      setPendingRemovalMember(null)
    } catch (error) {
      setNotice({
        title: 'Staff member could not be removed',
        description: getApiErrorMessage(error, 'The roster removal failed.'),
        tone: 'destructive',
      })
    } finally {
      setPreviewAction(null)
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
              Active roster
            </Badge>
            <Badge
              className='border-accent/20 bg-accent/10 text-accent-foreground'
              variant='outline'
            >
              Invitation lifecycle
            </Badge>
          </div>
          <div>
            <h1 className='text-2xl font-semibold text-neutral-dark'>Staff</h1>
            <p className='mt-1 max-w-2xl text-sm leading-relaxed text-neutral-500'>
              Manage the assignment-backed staff roster for {restaurantName} while keeping the full
              invitation lifecycle visible in the same workspace.
            </p>
          </div>
        </div>

        <div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap'>
          <div className='relative min-w-0 sm:w-72'>
            <Search className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
            <Input
              className='h-11 pl-9'
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder='Search roster or invitations'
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
          <Select
            onValueChange={(value) => setRosterStatusFilter(value as 'ALL' | ManagerStaffStatus)}
            value={rosterStatusFilter}
          >
            <SelectTrigger className='h-11 sm:w-44'>
              <SelectValue placeholder='Filter roster state' />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(rosterStatusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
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

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
              <UsersRound className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Active staff</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.totalActive}</p>
            </div>
          </CardContent>
        </Card>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-900'>
              <UsersRound className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Inactive staff</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.totalInactive}</p>
            </div>
          </CardContent>
        </Card>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-900'>
              <MailPlus className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Pending roster</p>
              <p className='text-2xl font-semibold text-neutral-dark'>{summary.totalPending}</p>
            </div>
          </CardContent>
        </Card>
        <Card className='border-border bg-surface/95 shadow-sm'>
          <CardContent className='flex items-center gap-4 p-5'>
            <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-900/5 text-neutral-700'>
              <MailPlus className='h-5 w-5' aria-hidden='true' />
            </div>
            <div>
              <p className='text-sm text-neutral-500'>Terminal invitations</p>
              <p className='text-2xl font-semibold text-neutral-dark'>
                {summary.expiredInvitations + summary.cancelledInvitations + summary.declinedInvitations}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className='border-border bg-surface/95 shadow-sm'>
        <CardHeader>
          <CardTitle>Roster</CardTitle>
          <CardDescription>
            Assignment-backed roster rows stay separate from invitation history so managers can edit
            active access without hiding pending invitation work.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <StaffRosterTable
            deletingStaffId={previewAction?.kind === 'delete' ? previewAction.id : null}
            members={filteredStaff}
            onEdit={setEditingMember}
            onRemove={setPendingRemovalMember}
            onToggleStatus={(member) => void handleToggleStatus(member)}
            statusUpdatingStaffId={previewAction?.kind === 'status' ? previewAction.id : null}
            title={`${restaurantName} roster`}
          />
        </CardContent>
      </Card>

      <Card className='border-border bg-surface/95 shadow-sm'>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle>Invitation threads</CardTitle>
            <CardDescription>
              Pending and terminal invitation rows remain visible after resend, cancel, expiry, or
              decline events.
            </CardDescription>
          </div>
          <Select
            onValueChange={(value) =>
              setInvitationStatusFilter(value as 'ALL' | ManagerStaffInvitationLifecycle['status'])
            }
            value={invitationStatusFilter}
          >
            <SelectTrigger className='h-10 w-full sm:w-44'>
              <SelectValue placeholder='Filter invitation state' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='ALL'>All invitation states</SelectItem>
              <SelectItem value='PENDING'>Pending invites</SelectItem>
              <SelectItem value='EXPIRED'>Expired invites</SelectItem>
              <SelectItem value='CANCELLED'>Cancelled invites</SelectItem>
              <SelectItem value='DECLINED'>Declined invites</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <StaffInvitationsTable
            cancelingInvitationId={previewAction?.kind === 'cancel' ? previewAction.id : null}
            invitations={filteredInvitations}
            onCancel={(invitation) => setPendingCancelInvitationId(invitation.invitationId)}
            onResend={(invitation) => void handleResendInvitation(invitation)}
            resendingInvitationId={previewAction?.kind === 'resend' ? previewAction.id : null}
            title='Invitation lifecycle remains visible alongside the active roster.'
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

      <EditStaffDialog
        isSubmitting={isUpdatingStaff || previewAction?.kind === 'update'}
        member={editingMember}
        onOpenChange={(open) => {
          if (!open) {
            setEditingMember(null)
          }
        }}
        onSubmit={handleUpdateStaff}
        open={Boolean(editingMember)}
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
              This marks the invitation thread as cancelled and keeps the historical row visible in
              the invitation lifecycle list.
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

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) {
            setPendingRemovalMember(null)
          }
        }}
        open={Boolean(pendingRemovalMember)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove staff access?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the selected restaurant assignment and leaves the member out of the active
              roster until access is granted again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep access</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDeleteStaff()}>
              Remove access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
