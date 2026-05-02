import {
  CircleAlert,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'
import { useEffect, useState, useTransition } from 'react'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { ManagerInviteSheet } from '@/components/owner/manager-invite-sheet'
import { ManagerRosterTable } from '@/components/owner/manager-roster-table'
import { PendingManagerInvitations } from '@/components/owner/pending-manager-invitations'
import {
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
  StateBanner,
} from '@/components/state/read-state'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type {
  OwnerCreateRestaurantManagerBody,
  OwnerManagerInvitation,
  OwnerRestaurantManager,
} from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'
import {
  useCancelOwnerInvitationMutation,
  useCreateOwnerRestaurantManagerMutation,
  useDeleteOwnerRestaurantManagerMutation,
  useGetOwnerInvitationsQuery,
  useGetOwnerOrganizationQuery,
  useGetOwnerRestaurantManagersQuery,
  useGetOwnerRestaurantsQuery,
  useLazyGetOwnerInvitationsQuery,
  useUpdateOwnerRestaurantManagerMutation,
} from '@/services/api/owner-api'

type ManagersNotice = {
  description: string
  title: string
  tone: 'destructive' | 'success' | 'warning'
} | null

type ManagerActionState = {
  kind: 'activate' | 'deactivate' | 'remove'
  managerId: string
} | null

type InvitationStatusFilter = 'ALL' | 'CANCELLED' | 'EXPIRED' | 'PENDING'

type ResendConfirmationOutcome =
  | {
      invitation: OwnerManagerInvitation
      invitations: ReadonlyArray<OwnerManagerInvitation>
      kind: 'refreshed' | 'replacement'
    }
  | {
      invitations: ReadonlyArray<OwnerManagerInvitation>
      kind: 'missing' | 'still-expired' | 'unchanged'
      invitation?: OwnerManagerInvitation
    }

const successNoticeClassName =
  'border-emerald-200 bg-emerald-50 text-emerald-800 [&>svg]:text-emerald-700'
const warningNoticeClassName = 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'
const pendingBadgeClassName = 'border-blue-200 bg-blue-50 text-blue-700'
const ownerInvitationListQuery = { page: 1, limit: 100 } as const

const isVisibleInvitationStatus = (
  status: OwnerManagerInvitation['status'],
): status is 'CANCELLED' | 'EXPIRED' | 'PENDING' =>
  status === 'PENDING' || status === 'EXPIRED' || status === 'CANCELLED'

const filterOwnerManagerInvitations = (
  invitations: ReadonlyArray<OwnerManagerInvitation>,
  restaurantId: string,
) =>
  invitations.filter(
    (invitation) =>
      invitation.role === 'MANAGER' &&
      invitation.contextId === restaurantId &&
      isVisibleInvitationStatus(invitation.status),
  )

const resolveManagerMutationId = (manager: OwnerRestaurantManager) => manager.roleId ?? manager.id

const normalizeInvitationEmail = (value: string) => value.trim().toLowerCase()

const normalizeSearchValue = (value: string) => value.trim().toLowerCase()

const resolveTimestamp = (value: string) => {
  const parsed = Date.parse(value)

  return Number.isNaN(parsed) ? null : parsed
}

const isInvitationExpired = (invitation: OwnerManagerInvitation) => {
  if (invitation.status === 'EXPIRED') {
    return true
  }

  const expiresAt = resolveTimestamp(invitation.expiresAt)

  return expiresAt !== null && expiresAt <= Date.now()
}

const isSameInvitationThread = (left: OwnerManagerInvitation, right: OwnerManagerInvitation) =>
  normalizeInvitationEmail(left.email) === normalizeInvitationEmail(right.email) &&
  left.role === right.role &&
  left.contextId === right.contextId

const hasInvitationAdvanced = (
  previousInvitation: OwnerManagerInvitation,
  nextInvitation: OwnerManagerInvitation,
) => {
  if (previousInvitation.invitationId !== nextInvitation.invitationId) {
    return true
  }

  const previousExpiresAt = resolveTimestamp(previousInvitation.expiresAt)
  const nextExpiresAt = resolveTimestamp(nextInvitation.expiresAt)

  if (previousExpiresAt !== null && nextExpiresAt !== null && nextExpiresAt > previousExpiresAt) {
    return true
  }

  const previousCreatedAt = resolveTimestamp(previousInvitation.createdAt)
  const nextCreatedAt = resolveTimestamp(nextInvitation.createdAt)

  return previousCreatedAt !== null && nextCreatedAt !== null && nextCreatedAt > previousCreatedAt
}

const compareInvitationRecency = (left: OwnerManagerInvitation, right: OwnerManagerInvitation) => {
  const leftCreatedAt = resolveTimestamp(left.createdAt) ?? resolveTimestamp(left.expiresAt) ?? 0
  const rightCreatedAt = resolveTimestamp(right.createdAt) ?? resolveTimestamp(right.expiresAt) ?? 0

  if (leftCreatedAt !== rightCreatedAt) {
    return rightCreatedAt - leftCreatedAt
  }

  const leftExpiresAt = resolveTimestamp(left.expiresAt) ?? 0
  const rightExpiresAt = resolveTimestamp(right.expiresAt) ?? 0

  if (leftExpiresAt !== rightExpiresAt) {
    return rightExpiresAt - leftExpiresAt
  }

  return right.invitationId.localeCompare(left.invitationId)
}

const resolveResendConfirmationOutcome = (
  invitations: ReadonlyArray<OwnerManagerInvitation>,
  previousInvitation: OwnerManagerInvitation,
): ResendConfirmationOutcome => {
  const [matchingInvitation] = invitations
    .filter((invitation) => isSameInvitationThread(invitation, previousInvitation))
    .sort(compareInvitationRecency)

  if (!matchingInvitation) {
    return { kind: 'missing', invitations }
  }

  if (isInvitationExpired(matchingInvitation)) {
    return {
      kind: 'still-expired',
      invitation: matchingInvitation,
      invitations,
    }
  }

  if (!hasInvitationAdvanced(previousInvitation, matchingInvitation)) {
    return {
      kind: 'unchanged',
      invitation: matchingInvitation,
      invitations,
    }
  }

  return {
    kind:
      previousInvitation.invitationId === matchingInvitation.invitationId
        ? 'refreshed'
        : 'replacement',
    invitation: matchingInvitation,
    invitations,
  }
}

const buildInviteFeedback = (error: unknown): Exclude<ManagersNotice, null> => {
  if (isApiError(error)) {
    if (error.status === 403) {
      return {
        title: 'Invitation blocked for this owner scope',
        description: error.message,
        tone: 'destructive',
      }
    }

    if (error.status === 409) {
      return {
        title: 'Invitation already pending or role already assigned',
        description: error.message,
        tone: 'warning',
      }
    }
  }

  return {
    title: 'Unable to send invitation',
    description: getApiErrorMessage(error, 'The manager invitation could not be sent.'),
    tone: 'destructive',
  }
}

const buildResendFeedback = (error: unknown): Exclude<ManagersNotice, null> => {
  if (isApiError(error)) {
    if (error.status === 403) {
      return {
        title: 'Invitation resend blocked for this owner scope',
        description: error.message,
        tone: 'destructive',
      }
    }

    if (error.status === 409) {
      return {
        title: 'Invitation resend could not be applied',
        description: error.message,
        tone: 'warning',
      }
    }
  }

  return {
    title: 'Unable to resend invitation',
    description: getApiErrorMessage(error, 'The manager invitation could not be resent.'),
    tone: 'destructive',
  }
}

const buildResendReadFeedback = (
  invitation: OwnerManagerInvitation,
  error: unknown,
): Exclude<ManagersNotice, null> => ({
  title: 'Invitation resent, but the latest read failed',
  description: getApiErrorMessage(
    error,
    `${invitation.email} was resent, but the canonical invitations feed could not be refreshed. The last successful invitation snapshot remains visible until the next successful read.`,
  ),
  tone: 'warning',
})

const buildCancelFeedback = (error: unknown): Exclude<ManagersNotice, null> => {
  if (isApiError(error)) {
    if (error.status === 403) {
      return {
        title: 'Invitation cancellation blocked for this owner scope',
        description: error.message,
        tone: 'destructive',
      }
    }

    if (error.status === 409) {
      return {
        title: 'Invitation state changed elsewhere',
        description: error.message,
        tone: 'warning',
      }
    }
  }

  return {
    title: 'Unable to cancel invitation',
    description: getApiErrorMessage(error, 'The manager invitation could not be cancelled.'),
    tone: 'destructive',
  }
}

const buildResendConfirmationFeedback = (
  outcome: ResendConfirmationOutcome,
  invitation: OwnerManagerInvitation,
  restaurantName?: string | null,
): Exclude<ManagersNotice, null> => {
  const restaurantLabel = restaurantName ?? 'the selected restaurant'

  if (outcome.kind === 'replacement') {
    return {
      title: 'Invitation replaced',
      description: `${invitation.email} now shows a fresh 7-day manager invitation window for ${restaurantLabel}.`,
      tone: 'success',
    }
  }

  if (outcome.kind === 'refreshed') {
    return {
      title: 'Invitation resent',
      description: `${invitation.email} now shows the latest pending invitation state for ${restaurantLabel}.`,
      tone: 'success',
    }
  }

  if (outcome.kind === 'still-expired') {
    return {
      title: 'Invitation resend still reads as expired',
      description:
        'The resend request completed, but the latest invitation read still shows an expired row. The last successful invitation snapshot remains visible so the owner does not lose the prior handoff state.',
      tone: 'warning',
    }
  }

  if (outcome.kind === 'missing') {
    return {
      title: 'Invitation resend is awaiting a confirmed read',
      description:
        'The resend request completed, but the canonical invitations feed did not yet return the refreshed manager invitation row. The last successful invitation snapshot remains visible until the next successful read.',
      tone: 'warning',
    }
  }

  return {
    title: 'Invitation resend needs a fresh pending read',
    description:
      'The resend request completed, but the latest invitation read has not advanced beyond the prior row yet. The last successful invitation snapshot remains visible to avoid stale local drift.',
    tone: 'warning',
  }
}

const buildLifecycleFeedback = (
  action: 'activate' | 'deactivate' | 'remove',
  error: unknown,
): Exclude<ManagersNotice, null> => {
  const fallbackMessage =
    action === 'remove'
      ? 'The manager could not be removed from this restaurant.'
      : `The manager could not be ${action === 'activate' ? 'activated' : 'deactivated'}.`

  if (isApiError(error)) {
    if (error.status === 403) {
      return {
        title: 'Action blocked for this owner scope',
        description: error.message,
        tone: 'destructive',
      }
    }

    if (error.status === 409) {
      return {
        title: 'Manager state changed elsewhere',
        description: error.message,
        tone: 'warning',
      }
    }
  }

  return {
    title: 'Manager action failed',
    description: getApiErrorMessage(error, fallbackMessage),
    tone: 'destructive',
  }
}

const getNoticeClassName = (tone: NonNullable<ManagersNotice>['tone']) => {
  if (tone === 'success') {
    return successNoticeClassName
  }

  if (tone === 'warning') {
    return warningNoticeClassName
  }

  return undefined
}

export function OwnerManagersPage() {
  const organizationQuery = useGetOwnerOrganizationQuery()
  const restaurantsQuery = useGetOwnerRestaurantsQuery({ status: 'active' })
  const [cancelOwnerInvitation] = useCancelOwnerInvitationMutation()
  const [createOwnerRestaurantManager, createOwnerRestaurantManagerState] =
    useCreateOwnerRestaurantManagerMutation()
  const [resendOwnerRestaurantManager] = useCreateOwnerRestaurantManagerMutation()
  const [fetchOwnerInvitations] = useLazyGetOwnerInvitationsQuery()
  const [updateOwnerRestaurantManager] = useUpdateOwnerRestaurantManagerMutation()
  const [deleteOwnerRestaurantManager] = useDeleteOwnerRestaurantManagerMutation()

  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>()
  const [rosterTab, setRosterTab] = useState<'active' | 'inactive'>('active')
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [managerSearchQuery, setManagerSearchQuery] = useState('')
  const [invitationStatusFilter, setInvitationStatusFilter] =
    useState<InvitationStatusFilter>('ALL')
  const [inviteFeedback, setInviteFeedback] = useState<ManagersNotice>(null)
  const [invitationFeedback, setInvitationFeedback] = useState<ManagersNotice>(null)
  const [rosterFeedback, setRosterFeedback] = useState<ManagersNotice>(null)
  const [pageNotice, setPageNotice] = useState<ManagersNotice>(null)
  const [confirmingRemovalManagerId, setConfirmingRemovalManagerId] = useState<string | null>(null)
  const [actionState, setActionState] = useState<ManagerActionState>(null)
  const [rosterSnapshots, setRosterSnapshots] = useState<
    Record<string, ReadonlyArray<OwnerRestaurantManager>>
  >({})
  const [invitationSnapshots, setInvitationSnapshots] = useState<
    Record<string, ReadonlyArray<OwnerManagerInvitation>>
  >({})
  const [resendingInvitationId, setResendingInvitationId] = useState<string | null>(null)
  const [cancelingInvitationId, setCancelingInvitationId] = useState<string | null>(null)
  const [confirmedInvitationId, setConfirmedInvitationId] = useState<string | null>(null)
  const [pendingResendInvitation, setPendingResendInvitation] =
    useState<OwnerManagerInvitation | null>(null)
  const [resendConfirmationInvitation, setResendConfirmationInvitation] =
    useState<OwnerManagerInvitation | null>(null)
  const [cancelConfirmationInvitation, setCancelConfirmationInvitation] =
    useState<OwnerManagerInvitation | null>(null)
  const [isRefreshingInvitations, setIsRefreshingInvitations] = useState(false)
  const [isRestaurantTransitionPending, startRestaurantTransition] = useTransition()

  const organization = organizationQuery.data
  const restaurants = restaurantsQuery.data?.restaurants ?? []
  const selectedRestaurant =
    restaurants.find((restaurant) => restaurant.id === selectedRestaurantId) ?? null
  const isRestricted = organization?.isActive === false
  const isForbidden =
    (isApiError(organizationQuery.error) && organizationQuery.error.status === 403) ||
    (isApiError(restaurantsQuery.error) && restaurantsQuery.error.status === 403)
  const isNotFound = isApiError(organizationQuery.error) && organizationQuery.error.status === 404
  const isUnavailable =
    (!organization && Boolean(organizationQuery.error) && !isForbidden && !isNotFound) ||
    (!restaurantsQuery.data && Boolean(restaurantsQuery.error) && !isForbidden)

  const rosterQuery = useGetOwnerRestaurantManagersQuery(
    selectedRestaurantId
      ? {
          restaurantId: selectedRestaurantId,
          page: 1,
          limit: 100,
        }
      : ({ restaurantId: '' } as never),
    {
      skip: !selectedRestaurantId,
    },
  )

  const invitationsQuery = useGetOwnerInvitationsQuery(
    selectedRestaurantId
      ? {
          page: 1,
          limit: 100,
        }
      : undefined,
    {
      skip: !selectedRestaurantId,
    },
  )

  useEffect(() => {
    if (
      selectedRestaurantId &&
      !restaurants.some((restaurant) => restaurant.id === selectedRestaurantId)
    ) {
      setSelectedRestaurantId(undefined)
      setInviteOpenState(false)
      setInvitationFeedback(null)
      setConfirmingRemovalManagerId(null)
      setActionState(null)
      setResendingInvitationId(null)
      setCancelingInvitationId(null)
      setConfirmedInvitationId(null)
      setPendingResendInvitation(null)
      setResendConfirmationInvitation(null)
      setCancelConfirmationInvitation(null)
    }
  }, [restaurants, selectedRestaurantId])

  useEffect(() => {
    const rosterData = rosterQuery.data

    if (selectedRestaurantId && rosterData) {
      setRosterSnapshots((current) => ({
        ...current,
        [selectedRestaurantId]: rosterData.managers,
      }))
    }
  }, [rosterQuery.data, selectedRestaurantId])

  useEffect(() => {
    const invitationsData = invitationsQuery.data

    if (selectedRestaurantId && invitationsData) {
      const filteredInvitations = filterOwnerManagerInvitations(
        invitationsData.invitations,
        selectedRestaurantId,
      )

      if (pendingResendInvitation?.contextId === selectedRestaurantId) {
        const resendOutcome = resolveResendConfirmationOutcome(
          filteredInvitations,
          pendingResendInvitation,
        )

        if (resendOutcome.kind === 'replacement' || resendOutcome.kind === 'refreshed') {
          setInvitationSnapshots((current) => ({
            ...current,
            [selectedRestaurantId]: resendOutcome.invitations,
          }))
          setConfirmedInvitationId(resendOutcome.invitation.invitationId)
          setPendingResendInvitation(null)
        }

        return
      }

      setInvitationSnapshots((current) => ({
        ...current,
        [selectedRestaurantId]: filteredInvitations,
      }))
    }
  }, [invitationsQuery.data, pendingResendInvitation, selectedRestaurantId])

  useEffect(() => {
    if (
      confirmingRemovalManagerId &&
      selectedRestaurantId &&
      rosterQuery.data &&
      !rosterQuery.data.managers.some((manager) => manager.id === confirmingRemovalManagerId)
    ) {
      setConfirmingRemovalManagerId(null)
    }
  }, [confirmingRemovalManagerId, rosterQuery.data, selectedRestaurantId])

  const rosterSource = selectedRestaurantId
    ? (rosterQuery.data?.managers ?? rosterSnapshots[selectedRestaurantId] ?? [])
    : []
  const managerInvitations = selectedRestaurantId
    ? pendingResendInvitation?.contextId === selectedRestaurantId
      ? (invitationSnapshots[selectedRestaurantId] ?? [])
      : invitationsQuery.data
        ? filterOwnerManagerInvitations(invitationsQuery.data.invitations, selectedRestaurantId)
        : (invitationSnapshots[selectedRestaurantId] ?? [])
    : []
  const normalizedSearch = normalizeSearchValue(managerSearchQuery)
  const rosterRows = rosterSource.filter((manager) => {
    const matchesTab = rosterTab === 'active' ? manager.isActive : !manager.isActive
    const matchesSearch = normalizedSearch
      ? normalizeSearchValue(`${manager.name} ${manager.email}`).includes(normalizedSearch)
      : true

    return matchesTab && matchesSearch
  })
  const visibleManagerInvitations = managerInvitations.filter((invitation) => {
    const matchesStatus =
      invitationStatusFilter === 'ALL' || invitation.status === invitationStatusFilter
    const matchesSearch = normalizedSearch
      ? normalizeSearchValue(`${invitation.name} ${invitation.email}`).includes(normalizedSearch)
      : true

    return matchesStatus && matchesSearch
  })
  const activeManagerCount = rosterSource.filter((manager) => manager.isActive).length
  const inactiveManagerCount = rosterSource.filter((manager) => !manager.isActive).length
  const pendingInvitationCount = managerInvitations.filter(
    (invitation) => invitation.status === 'PENDING',
  ).length
  const expiredOrCancelledInvitationCount = managerInvitations.filter(
    (invitation) => invitation.status === 'EXPIRED' || invitation.status === 'CANCELLED',
  ).length
  const hasRosterSnapshot = Boolean(selectedRestaurantId && rosterSnapshots[selectedRestaurantId])
  const hasInvitationSnapshot = Boolean(
    selectedRestaurantId && invitationSnapshots[selectedRestaurantId],
  )

  const setInviteOpenState = (open: boolean) => {
    setIsInviteOpen(open)

    if (!open) {
      setInviteFeedback(null)
    }
  }

  const refreshManagersWorkspace = async () => {
    await Promise.all([
      organizationQuery.refetch(),
      restaurantsQuery.refetch(),
      ...(selectedRestaurantId ? [rosterQuery.refetch(), invitationsQuery.refetch()] : []),
    ])
  }

  const applyInvitationSnapshot = (
    restaurantId: string,
    invitations: ReadonlyArray<OwnerManagerInvitation>,
  ) => {
    setInvitationSnapshots((current) => ({
      ...current,
      [restaurantId]: invitations,
    }))
  }

  const applyCancelledInvitationSnapshot = (
    invitation: OwnerManagerInvitation,
    cancelledAt: string,
  ) => {
    if (!selectedRestaurantId) {
      return
    }

    const currentInvitations = invitationSnapshots[selectedRestaurantId] ?? managerInvitations
    applyInvitationSnapshot(
      selectedRestaurantId,
      currentInvitations.map((candidate) =>
        candidate.invitationId === invitation.invitationId
          ? { ...candidate, status: 'CANCELLED', cancelledAt }
          : candidate,
      ),
    )
  }

  const handleRefreshInvitations = async () => {
    if (!selectedRestaurantId) {
      return
    }

    setInvitationFeedback(null)
    setIsRefreshingInvitations(true)

    try {
      const refreshedInvitations = await fetchOwnerInvitations(ownerInvitationListQuery).unwrap()
      const nextInvitations = filterOwnerManagerInvitations(
        refreshedInvitations.invitations,
        selectedRestaurantId,
      )

      if (pendingResendInvitation?.contextId === selectedRestaurantId) {
        const resendOutcome = resolveResendConfirmationOutcome(
          nextInvitations,
          pendingResendInvitation,
        )

        if (resendOutcome.kind === 'replacement' || resendOutcome.kind === 'refreshed') {
          applyInvitationSnapshot(selectedRestaurantId, resendOutcome.invitations)
          setConfirmedInvitationId(resendOutcome.invitation.invitationId)
          setPendingResendInvitation(null)
          setInvitationFeedback(
            buildResendConfirmationFeedback(
              resendOutcome,
              pendingResendInvitation,
              selectedRestaurant?.name,
            ),
          )
          return
        }

        setInvitationFeedback(
          buildResendConfirmationFeedback(
            resendOutcome,
            pendingResendInvitation,
            selectedRestaurant?.name,
          ),
        )
        return
      }

      applyInvitationSnapshot(selectedRestaurantId, nextInvitations)
      setConfirmedInvitationId((current) =>
        nextInvitations.some((invitation) => invitation.invitationId === current) ? current : null,
      )
    } catch (error) {
      setInvitationFeedback({
        title: 'Unable to refresh invitations',
        description: getApiErrorMessage(
          error,
          'The latest invitation read could not be loaded. The last successful invitation snapshot remains visible.',
        ),
        tone: 'warning',
      })
    } finally {
      setIsRefreshingInvitations(false)
    }
  }

  const handleRestaurantChange = (restaurantId: string) => {
    startRestaurantTransition(() => {
      setSelectedRestaurantId(restaurantId)
      setRosterFeedback(null)
      setInviteFeedback(null)
      setInvitationFeedback(null)
      setPageNotice(null)
      setConfirmingRemovalManagerId(null)
      setActionState(null)
      setResendingInvitationId(null)
      setCancelingInvitationId(null)
      setConfirmedInvitationId(null)
      setPendingResendInvitation(null)
      setResendConfirmationInvitation(null)
      setCancelConfirmationInvitation(null)
    })
  }

  const handleInviteSubmit = async (values: OwnerCreateRestaurantManagerBody) => {
    if (!selectedRestaurantId) {
      return
    }

    setInviteFeedback(null)
    setPageNotice(null)
    setConfirmedInvitationId(null)
    setPendingResendInvitation(null)

    try {
      await createOwnerRestaurantManager({
        restaurantId: selectedRestaurantId,
        body: values,
      }).unwrap()

      await invitationsQuery.refetch()

      setInviteFeedback({
        title: 'Invitation sent',
        description: `${values.email} was invited to manage ${selectedRestaurant?.name ?? 'the selected restaurant'}.`,
        tone: 'success',
      })
      setPageNotice({
        title: 'Sent invitations refreshed',
        description:
          'The invitations section now reflects the canonical owner invitation feed for this restaurant.',
        tone: 'success',
      })
    } catch (error) {
      setInviteFeedback(buildInviteFeedback(error))
    }
  }

  const handleResendInvitation = async (invitation: OwnerManagerInvitation) => {
    if (!selectedRestaurantId) {
      return
    }

    setInvitationFeedback(null)
    setPageNotice(null)
    setConfirmedInvitationId(null)
    setPendingResendInvitation(invitation)
    setResendingInvitationId(invitation.invitationId)

    let resendSubmitted = false

    try {
      await resendOwnerRestaurantManager({
        restaurantId: selectedRestaurantId,
        body: {
          email: invitation.email,
          name: invitation.name,
        },
      }).unwrap()

      resendSubmitted = true

      let resendOutcome: ResendConfirmationOutcome | null = null

      for (const _attempt of [0, 1]) {
        const refreshedInvitations = await fetchOwnerInvitations(ownerInvitationListQuery).unwrap()
        const nextInvitations = filterOwnerManagerInvitations(
          refreshedInvitations.invitations,
          selectedRestaurantId,
        )

        resendOutcome = resolveResendConfirmationOutcome(nextInvitations, invitation)

        if (resendOutcome.kind === 'replacement' || resendOutcome.kind === 'refreshed') {
          applyInvitationSnapshot(selectedRestaurantId, resendOutcome.invitations)
          setConfirmedInvitationId(resendOutcome.invitation.invitationId)
          setPendingResendInvitation(null)
          setInvitationFeedback(
            buildResendConfirmationFeedback(resendOutcome, invitation, selectedRestaurant?.name),
          )
          return
        }
      }

      if (resendOutcome) {
        setInvitationFeedback(
          buildResendConfirmationFeedback(resendOutcome, invitation, selectedRestaurant?.name),
        )
      }
    } catch (error) {
      if (resendSubmitted) {
        setInvitationFeedback(buildResendReadFeedback(invitation, error))
      } else {
        setPendingResendInvitation(null)
        setInvitationFeedback(buildResendFeedback(error))
      }
    } finally {
      setResendingInvitationId(null)
    }
  }

  const handleRequestResendInvitation = (invitation: OwnerManagerInvitation) => {
    setInvitationFeedback(null)
    setResendConfirmationInvitation(invitation)
  }

  const handleConfirmResendInvitation = async () => {
    const invitation = resendConfirmationInvitation

    if (!invitation) {
      return
    }

    setResendConfirmationInvitation(null)
    await handleResendInvitation(invitation)
  }

  const handleRequestCancelInvitation = (invitation: OwnerManagerInvitation) => {
    setInvitationFeedback(null)
    setCancelConfirmationInvitation(invitation)
  }

  const handleCancelInvitation = async (invitation: OwnerManagerInvitation) => {
    if (!selectedRestaurantId) {
      return
    }

    setInvitationFeedback(null)
    setPageNotice(null)
    setCancelingInvitationId(invitation.invitationId)

    try {
      const cancelledInvitation = await cancelOwnerInvitation(invitation.invitationId).unwrap()

      try {
        const refreshedInvitations = await fetchOwnerInvitations(ownerInvitationListQuery).unwrap()
        const nextInvitations = filterOwnerManagerInvitations(
          refreshedInvitations.invitations,
          selectedRestaurantId,
        )

        applyInvitationSnapshot(selectedRestaurantId, nextInvitations)
      } catch (readError) {
        applyCancelledInvitationSnapshot(invitation, cancelledInvitation.cancelledAt)
        setInvitationFeedback({
          title: 'Invitation cancelled, but the latest read failed',
          description: getApiErrorMessage(
            readError,
            `${invitation.email} was cancelled, but the canonical invitations feed could not be refreshed. The local row is marked cancelled from the mutation receipt until the next successful read.`,
          ),
          tone: 'warning',
        })
        return
      }

      setConfirmedInvitationId(null)
      setInvitationFeedback({
        title: 'Invitation cancelled',
        description: `${invitation.email} can no longer accept the manager invitation for ${selectedRestaurant?.name ?? 'the selected restaurant'}.`,
        tone: 'success',
      })
    } catch (error) {
      setInvitationFeedback(buildCancelFeedback(error))
    } finally {
      setCancelingInvitationId(null)
    }
  }

  const handleConfirmCancelInvitation = async () => {
    const invitation = cancelConfirmationInvitation

    if (!invitation) {
      return
    }

    setCancelConfirmationInvitation(null)
    await handleCancelInvitation(invitation)
  }

  const handleManagerStatusChange = async (
    manager: OwnerRestaurantManager,
    nextIsActive: boolean,
  ) => {
    if (!selectedRestaurantId) {
      return
    }

    const kind = nextIsActive ? 'activate' : 'deactivate'

    setActionState({ kind, managerId: manager.id })
    setRosterFeedback(null)
    setPageNotice(null)

    try {
      await updateOwnerRestaurantManager({
        restaurantId: selectedRestaurantId,
        managerId: resolveManagerMutationId(manager),
        body: { isActive: nextIsActive },
      }).unwrap()

      await rosterQuery.refetch()

      setPageNotice({
        title: nextIsActive ? 'Manager activated' : 'Manager deactivated',
        description: `${manager.name} is now ${nextIsActive ? 'active' : 'inactive'} for ${selectedRestaurant?.name ?? 'this restaurant'}.`,
        tone: 'success',
      })
    } catch (error) {
      setRosterFeedback(buildLifecycleFeedback(kind, error))
    } finally {
      setActionState(null)
    }
  }

  const handleRequestRemove = (manager: OwnerRestaurantManager) => {
    setConfirmingRemovalManagerId(manager.id)
    setRosterFeedback(null)
    setPageNotice(null)
  }

  const handleConfirmRemove = async (manager: OwnerRestaurantManager) => {
    if (!selectedRestaurantId) {
      return
    }

    setActionState({ kind: 'remove', managerId: manager.id })
    setRosterFeedback(null)
    setPageNotice(null)

    try {
      await deleteOwnerRestaurantManager({
        restaurantId: selectedRestaurantId,
        managerId: resolveManagerMutationId(manager),
      }).unwrap()

      await rosterQuery.refetch()

      setConfirmingRemovalManagerId(null)
      setPageNotice({
        title: 'Manager removed',
        description: `${manager.name} no longer has manager access for ${selectedRestaurant?.name ?? 'this restaurant'}.`,
        tone: 'success',
      })
    } catch (error) {
      setRosterFeedback(buildLifecycleFeedback('remove', error))
    } finally {
      setActionState(null)
    }
  }

  if (isForbidden) {
    return (
      <ContentForbiddenState description='Your current session cannot manage manager access for this owner workspace. Switch roles or return to a route that matches your access scope.' />
    )
  }

  if (isNotFound) {
    return (
      <div className='space-y-4'>
        <Alert variant='destructive'>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Organization context unavailable</AlertTitle>
          <AlertDescription>
            The selected owner organization could not be resolved, so manager access cannot load.
          </AlertDescription>
        </Alert>
        <ContentEmptyState
          description='Manager oversight depends on a valid owner organization context.'
          icon={Users}
          title='No owner manager workspace available'
        />
      </div>
    )
  }

  if (isUnavailable) {
    return (
      <SectionUnavailableCard
        action={{ label: 'Retry', onClick: () => void refreshManagersWorkspace() }}
        description={getApiErrorMessage(
          organizationQuery.error ?? restaurantsQuery.error,
          'Unable to load the owner managers workspace right now.',
        )}
        title='Managers workspace unavailable'
      />
    )
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>Managers</h1>
            <Badge className={pendingBadgeClassName} variant='outline'>
              Separate pending feed
            </Badge>
            {selectedRestaurant ? (
              <Badge variant='secondary'>{selectedRestaurant.name}</Badge>
            ) : null}
          </div>
          <p className='mt-1 max-w-2xl text-sm text-neutral-500'>
            Switch restaurants to review active or inactive manager assignments while keeping
            pending invitations isolated in the canonical invitations section.
          </p>
        </div>

        <div className='flex flex-col gap-3 sm:flex-row sm:items-end'>
          <div className='w-full sm:min-w-72'>
            <Label
              className='mb-2 block text-sm text-neutral-500'
              htmlFor='owner-managers-restaurant'
            >
              Restaurant Scope
            </Label>
            {restaurantsQuery.isLoading && !restaurantsQuery.data ? (
              <Skeleton className='h-10 rounded-md' />
            ) : (
              <Select onValueChange={handleRestaurantChange} value={selectedRestaurantId}>
                <SelectTrigger className='w-full' id='owner-managers-restaurant'>
                  <SelectValue placeholder='Select a restaurant' />
                </SelectTrigger>
                <SelectContent>
                  {restaurants.map((restaurant) => (
                    <SelectItem key={restaurant.id} value={restaurant.id}>
                      {restaurant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <Button
            className='sm:min-w-40'
            disabled={!selectedRestaurantId || isRestricted || restaurants.length === 0}
            onClick={() => setInviteOpenState(true)}
            type='button'
          >
            {createOwnerRestaurantManagerState.isLoading ? (
              <Loader2 className='h-4 w-4 animate-spin' />
            ) : null}
            Invite Manager
          </Button>
        </div>
      </div>

      {pageNotice ? (
        <Alert
          className={cn(getNoticeClassName(pageNotice.tone))}
          variant={pageNotice.tone === 'destructive' ? 'destructive' : 'default'}
        >
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{pageNotice.title}</AlertTitle>
          <AlertDescription>{pageNotice.description}</AlertDescription>
        </Alert>
      ) : null}

      {isRestricted ? (
        <Alert className={warningNoticeClassName}>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Manager writes are restricted</AlertTitle>
          <AlertDescription>
            The selected organization is inactive. Roster and pending invitation data stay readable,
            but invite and lifecycle actions are blocked until reactivation.
          </AlertDescription>
        </Alert>
      ) : null}

      {restaurants.length === 0 && !restaurantsQuery.isLoading ? (
        <ContentEmptyState
          description='Add a restaurant before sending manager invitations or reviewing handoff status.'
          icon={Users}
          title='No restaurants available for manager handoff'
        />
      ) : null}

      {selectedRestaurantId ? (
        <div className='grid gap-4 md:grid-cols-4'>
          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='flex items-center gap-4 p-4'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
                <Users className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-xs font-medium uppercase text-neutral-500'>Total Managers</p>
                <p className='text-2xl font-semibold text-neutral-dark'>{rosterSource.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='flex items-center gap-4 p-4'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700'>
                <UserCheck className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-xs font-medium uppercase text-neutral-500'>Active</p>
                <p className='text-2xl font-semibold text-neutral-dark'>{activeManagerCount}</p>
              </div>
            </CardContent>
          </Card>
          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='flex items-center gap-4 p-4'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-700'>
                <UserX className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-xs font-medium uppercase text-neutral-500'>Inactive</p>
                <p className='text-2xl font-semibold text-neutral-dark'>{inactiveManagerCount}</p>
              </div>
            </CardContent>
          </Card>
          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='flex items-center gap-4 p-4'>
              <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700'>
                <Clock className='h-5 w-5' aria-hidden='true' />
              </div>
              <div>
                <p className='text-xs font-medium uppercase text-neutral-500'>Pending Invites</p>
                <p className='text-2xl font-semibold text-neutral-dark'>{pendingInvitationCount}</p>
                {expiredOrCancelledInvitationCount > 0 ? (
                  <p className='text-xs text-neutral-500'>
                    {expiredOrCancelledInvitationCount} expired or cancelled
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {selectedRestaurantId ? (
        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardContent className='grid gap-4 p-4 lg:grid-cols-[1fr_16rem]'>
            <div className='space-y-2'>
              <Label htmlFor='owner-manager-search'>Search managers and invitations</Label>
              <div className='relative'>
                <Search
                  className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400'
                  aria-hidden='true'
                />
                <Input
                  className='pl-9'
                  id='owner-manager-search'
                  onChange={(event) => setManagerSearchQuery(event.target.value)}
                  placeholder='Search by name or email'
                  value={managerSearchQuery}
                />
              </div>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='owner-invitation-status-filter'>Invitation status</Label>
              <Select
                onValueChange={(value) =>
                  setInvitationStatusFilter(value as InvitationStatusFilter)
                }
                value={invitationStatusFilter}
              >
                <SelectTrigger className='w-full' id='owner-invitation-status-filter'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>All lifecycle states</SelectItem>
                  <SelectItem value='PENDING'>Pending only</SelectItem>
                  <SelectItem value='EXPIRED'>Expired only</SelectItem>
                  <SelectItem value='CANCELLED'>Cancelled only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='space-y-4'>
          <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
            <div>
              <CardTitle>Manager Roster</CardTitle>
              <CardDescription>
                The roster reads only from the restaurant manager assignment contract and excludes
                pending invite metadata.
              </CardDescription>
            </div>

            <div className='flex flex-wrap items-center gap-3'>
              {selectedRestaurantId ? (
                <Badge
                  className={
                    rosterTab === 'active'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }
                  variant='outline'
                >
                  {rosterRows.length} {rosterTab === 'active' ? 'active' : 'inactive'}
                </Badge>
              ) : null}
              <Tabs
                onValueChange={(value) => setRosterTab(value as 'active' | 'inactive')}
                value={rosterTab}
              >
                <TabsList className='rounded-2xl bg-background p-1'>
                  <TabsTrigger className='rounded-xl px-3 py-2' value='active'>
                    Active Roster
                  </TabsTrigger>
                  <TabsTrigger className='rounded-xl px-3 py-2' value='inactive'>
                    Inactive Roster
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardHeader>
        <CardContent className='space-y-4'>
          {selectedRestaurantId && rosterQuery.error && hasRosterSnapshot ? (
            <StateBanner
              action={{ label: 'Retry', onClick: () => void rosterQuery.refetch() }}
              description={getApiErrorMessage(
                rosterQuery.error,
                'The latest roster refresh failed, so the last successful assignment snapshot is still shown.',
              )}
              title='Using the last roster snapshot'
            />
          ) : null}

          {rosterFeedback ? (
            <Alert
              className={cn(getNoticeClassName(rosterFeedback.tone))}
              variant={rosterFeedback.tone === 'destructive' ? 'destructive' : 'default'}
            >
              <CircleAlert className='h-4 w-4' aria-hidden='true' />
              <AlertTitle>{rosterFeedback.title}</AlertTitle>
              <AlertDescription>{rosterFeedback.description}</AlertDescription>
            </Alert>
          ) : null}

          {!selectedRestaurantId ? (
            <ContentEmptyState
              description='Please select a restaurant to view its managers.'
              icon={Users}
              title='No restaurant selected'
            />
          ) : rosterQuery.error && !hasRosterSnapshot ? (
            <SectionUnavailableCard
              action={{ label: 'Retry', onClick: () => void rosterQuery.refetch() }}
              description={getApiErrorMessage(
                rosterQuery.error,
                'The manager roster could not be loaded for the selected restaurant.',
              )}
              title='Roster unavailable'
            />
          ) : (
            <ManagerRosterTable
              actionState={actionState}
              confirmingRemovalManagerId={confirmingRemovalManagerId}
              emptyDescription={
                rosterTab === 'active'
                  ? 'Invite a manager to start the owner handoff flow for this restaurant.'
                  : 'Inactive managers appear here after their restaurant scope is disabled.'
              }
              emptyTitle='No managers found'
              isLoading={
                Boolean(selectedRestaurantId) &&
                (rosterQuery.isLoading || isRestaurantTransitionPending)
              }
              isWriteRestricted={isRestricted}
              onActivate={(manager) => void handleManagerStatusChange(manager, true)}
              onCancelRemove={() => setConfirmingRemovalManagerId(null)}
              onConfirmRemove={(manager) => void handleConfirmRemove(manager)}
              onDeactivate={(manager) => void handleManagerStatusChange(manager, false)}
              onInvite={selectedRestaurantId ? () => setInviteOpenState(true) : undefined}
              onRequestRemove={handleRequestRemove}
              rows={rosterRows}
              title={
                selectedRestaurant
                  ? `${selectedRestaurant.name} manager roster`
                  : 'Restaurant manager roster'
              }
            />
          )}
        </CardContent>
      </Card>

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='space-y-4'>
          <div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
            <div>
              <CardTitle>Sent Invitations</CardTitle>
              <CardDescription>
                Invitations are valid for 7 days. This section reads from the shared invitations
                contract and shows the selected restaurant&apos;s pending, expired, and cancelled
                manager invites.
              </CardDescription>
            </div>
            {selectedRestaurantId ? (
              <div className='flex items-center gap-3'>
                <Badge className={pendingBadgeClassName} variant='outline'>
                  {visibleManagerInvitations.length} invitations
                </Badge>
                <Button
                  className='gap-2 border-neutral-200 bg-surface text-neutral-dark'
                  disabled={
                    !selectedRestaurantId ||
                    invitationsQuery.isFetching ||
                    isRefreshingInvitations ||
                    Boolean(resendingInvitationId)
                  }
                  onClick={() => void handleRefreshInvitations()}
                  size='sm'
                  type='button'
                  variant='outline'
                >
                  {invitationsQuery.isFetching || isRefreshingInvitations ? (
                    <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                  ) : (
                    <RefreshCw className='h-4 w-4' aria-hidden='true' />
                  )}
                  Refresh
                </Button>
              </div>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className='space-y-4'>
          {selectedRestaurantId && invitationsQuery.error && hasInvitationSnapshot ? (
            <StateBanner
              action={{ label: 'Retry', onClick: () => void invitationsQuery.refetch() }}
              description={getApiErrorMessage(
                invitationsQuery.error,
                'The latest invitation refresh failed, so the last successful invitation snapshot is still shown.',
              )}
              title='Using the last invitations snapshot'
            />
          ) : null}

          {invitationFeedback ? (
            <Alert
              className={cn(getNoticeClassName(invitationFeedback.tone))}
              variant={invitationFeedback.tone === 'destructive' ? 'destructive' : 'default'}
            >
              <CircleAlert className='h-4 w-4' aria-hidden='true' />
              <AlertTitle>{invitationFeedback.title}</AlertTitle>
              <AlertDescription>{invitationFeedback.description}</AlertDescription>
            </Alert>
          ) : null}

          {!selectedRestaurantId ? (
            <ContentEmptyState
              description='Please select a restaurant to view its pending invitations.'
              icon={Users}
              title='No restaurant selected'
            />
          ) : invitationsQuery.error && !hasInvitationSnapshot ? (
            <SectionUnavailableCard
              action={{ label: 'Retry', onClick: () => void invitationsQuery.refetch() }}
              description={getApiErrorMessage(
                invitationsQuery.error,
                'The invitations feed could not be loaded for the selected restaurant.',
              )}
              title='Invitations unavailable'
            />
          ) : (
            <PendingManagerInvitations
              cancelingInvitationId={cancelingInvitationId}
              confirmedInvitationId={confirmedInvitationId}
              invitations={visibleManagerInvitations}
              isLoading={
                Boolean(selectedRestaurantId) &&
                (invitationsQuery.isLoading || isRestaurantTransitionPending)
              }
              isWriteRestricted={isRestricted}
              onCancel={handleRequestCancelInvitation}
              onResend={handleRequestResendInvitation}
              resendingInvitationId={resendingInvitationId}
              title={
                selectedRestaurant
                  ? `${selectedRestaurant.name} manager invitations`
                  : 'Manager invitations'
              }
            />
          )}
        </CardContent>
      </Card>

      <ManagerInviteSheet
        feedback={inviteFeedback}
        isRestricted={isRestricted}
        isSubmitting={createOwnerRestaurantManagerState.isLoading}
        onOpenChange={setInviteOpenState}
        onSubmit={handleInviteSubmit}
        open={isInviteOpen}
        restaurantName={selectedRestaurant?.name}
      />

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) {
            setResendConfirmationInvitation(null)
          }
        }}
        open={Boolean(resendConfirmationInvitation)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resend manager invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will create a fresh 7-day manager invitation for{' '}
              {resendConfirmationInvitation?.email ?? 'the selected invitee'} and preserve the prior
              invitation row as lifecycle history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Current Invitation</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmResendInvitation()}>
              Resend Invitation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) {
            setCancelConfirmationInvitation(null)
          }
        }}
        open={Boolean(cancelConfirmationInvitation)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel manager invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              This prevents {cancelConfirmationInvitation?.email ?? 'the selected invitee'} from
              accepting the pending manager invitation. The invitation stays visible as cancelled
              lifecycle history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Invitation</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmCancelInvitation()}>
              Cancel Invitation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
