import { ClipboardList, PartyPopper, ReceiptText, Sparkles } from 'lucide-react'
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useNavigate, useParams } from 'react-router-dom'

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
import { CustomerCartPanel } from '@/components/customer/customer-cart-panel'
import { CustomerShell } from '@/components/customer/customer-shell'
import { MenuBrowse } from '@/components/customer/menu-browse'
import type { DraftCartItem } from '@/components/customer/menu-item-sheet'
import { SessionChoicePanel } from '@/components/customer/session-choice-panel'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type {
  CustomerSharedCartLineSummary,
  CustomerSharedCartParticipantSection,
} from '@/contracts/rest/customer-session.contract'
import type {
  ActiveTableSession,
  SessionParticipationMode,
  TableSessionParticipantRole,
} from '@/contracts/rest/menu.contract'
import type { ApiError } from '@/services/api/base-api'
import {
  useGetCustomerActiveOrderQuery,
  useValidateCustomerPromoMutation,
} from '@/services/api/customer-api'
import {
  useAddSharedCartLineMutation,
  useCreateTableSessionMutation,
  useDeleteSharedCartLineMutation,
  useGetTableContextQuery,
  useGetTableSessionQuery,
  useJoinTableSessionMutation,
  useLeaveTableSessionMutation,
  useUpdateSharedCartLineMutation,
  useUpdateTableSessionReadinessMutation,
} from '@/services/api/table-api'
import { useAppSelector } from '@/store/store'
import {
  clearCustomerActiveWorkspace,
  readCustomerActiveWorkspace,
  writeCustomerActiveWorkspace,
} from '@/lib/customer-active-workspace'

type CustomerTableView = 'cart' | 'menu'

type PromoState = {
  code: string
  description: string
  discount: number
  status: 'error' | 'stale' | 'success'
  title: string
}

function markPromoStale(current: PromoState | null) {
  if (!current || current.status !== 'success') {
    return current
  }

  return {
    ...current,
    description: 'Your cart changed. Reapply the promo to refresh the discount estimate.',
    discount: 0,
    status: 'stale' as const,
    title: 'Promo needs review',
  }
}

function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'message' in value
}

function getErrorMessage(error: unknown, fallback: string) {
  if (isApiError(error)) {
    return error.message
  }

  return fallback
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value)
}

function getPromoReasonMessage(reason: string) {
  switch (reason) {
    case 'PROMO_NOT_FOUND':
      return 'That code was not found.'
    case 'PROMO_EXPIRED':
      return 'That promo has expired.'
    case 'PROMO_NOT_STARTED':
      return 'That promo is not active yet.'
    case 'PROMO_INACTIVE':
      return 'That promo is currently inactive.'
    case 'NO_APPLICABLE_ITEMS':
      return 'That promo does not apply to the items in your cart.'
    case 'MAX_USES_REACHED':
      return 'That promo has reached its maximum uses.'
    case 'CUSTOMER_LIMIT_REACHED':
      return 'You have already used that promo.'
    case 'MIN_ORDER_NOT_MET':
      return 'Your current cart does not meet the minimum order for that promo.'
    default:
      return 'That promo could not be applied.'
  }
}

function getParticipationSummary(
  sessionMode: SessionParticipationMode | null,
  participantRole: TableSessionParticipantRole | null,
) {
  if (sessionMode === 'SHARED_ORDER') {
    return participantRole === 'ORGANIZER'
      ? 'Shared order · Organizer'
      : 'Shared order · Participant'
  }

  return 'Browse only'
}

function getSharedCartItemCount(sections: ReadonlyArray<CustomerSharedCartParticipantSection>) {
  return sections.reduce(
    (sum, section) => sum + section.lines.reduce((lineSum, line) => lineSum + line.quantity, 0),
    0,
  )
}

function getSharedCartOrderItems(sections: ReadonlyArray<CustomerSharedCartParticipantSection>) {
  return sections.flatMap((section) =>
    section.lines.map((line) => ({
      menuItemId: line.menuItemId,
      quantity: line.quantity,
    })),
  )
}

function findCurrentParticipantSection(
  sections: ReadonlyArray<CustomerSharedCartParticipantSection>,
  participantId: string | null,
  currentUserName: string | null,
  participantRole: TableSessionParticipantRole | null,
) {
  if (participantId) {
    const exactSection = sections.find((section) => section.participantId === participantId)

    if (exactSection) {
      return exactSection
    }
  }

  const editableSection = sections.find((section) =>
    section.lines.some((line) => line.canEdit || line.canRemove),
  )

  if (editableSection) {
    return editableSection
  }

  if (currentUserName) {
    const namedSection = sections.find((section) => section.displayName === currentUserName)

    if (namedSection) {
      return namedSection
    }
  }

  if (participantRole === 'ORGANIZER') {
    return sections.find((section) => section.role === 'ORGANIZER') ?? null
  }

  return null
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

function OrderConfirmationCard({
  orderId,
  orderTotal,
  participantSummary,
  tableNumber,
  onScanAgain,
}: {
  orderId: string
  orderTotal: number
  participantSummary: string
  tableNumber: string
  onScanAgain: () => void
}) {
  return (
    <div className='space-y-4 px-4 py-6'>
      <Card className='overflow-hidden border-0 bg-gradient-to-br from-primary to-primary/85 text-white shadow-lg'>
        <CardContent className='space-y-4 p-5'>
          <div className='flex items-center gap-3'>
            <div className='flex size-11 items-center justify-center rounded-full bg-white/15'>
              <PartyPopper aria-hidden='true' className='size-5' />
            </div>
            <div>
              <p className='text-sm font-medium text-white/80'>Order placed</p>
              <h2 className='text-xl font-semibold'>You&apos;re all set</h2>
            </div>
          </div>
          <p className='text-sm text-white/85'>
            Your order is now in the restaurant queue. You can go straight to tracking or scan again
            to order more.
          </p>
        </CardContent>
      </Card>

      <Card className='border border-neutral-200 bg-surface shadow-sm'>
        <CardContent className='space-y-4 p-4'>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <p className='text-sm font-medium text-neutral-dark'>
                Order #{orderId.slice(-6).toUpperCase()}
              </p>
              <p className='mt-1 text-xs text-neutral-500'>
                Table {tableNumber} · {participantSummary}
              </p>
            </div>
            <Badge className='border-0 bg-primary/10 text-primary'>PENDING</Badge>
          </div>
          <div className='grid grid-cols-3 gap-2 text-center text-xs text-neutral-500'>
            <div className='rounded-2xl border border-neutral-200 bg-neutral-50 p-3'>
              <ReceiptText aria-hidden='true' className='mx-auto mb-2 size-4 text-primary' />
              Placed
            </div>
            <div className='rounded-2xl border border-neutral-200 bg-neutral-50 p-3'>
              <ClipboardList aria-hidden='true' className='mx-auto mb-2 size-4 text-neutral-400' />
              Accepted
            </div>
            <div className='rounded-2xl border border-neutral-200 bg-neutral-50 p-3'>
              <Sparkles aria-hidden='true' className='mx-auto mb-2 size-4 text-neutral-400' />
              Ready
            </div>
          </div>
          <div className='flex items-center justify-between gap-3 border-t border-neutral-100 pt-4'>
            <span className='text-sm text-neutral-500'>Order total</span>
            <span className='text-base font-semibold text-primary'>{formatPrice(orderTotal)}</span>
          </div>
          <Button asChild className='w-full' type='button'>
            <NavLink to={`/order/${orderId}`}>Track Order</NavLink>
          </Button>
          <Button className='w-full' onClick={onScanAgain} type='button' variant='outline'>
            Scan Again to Order More
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

type TablePageProps = {
  view: CustomerTableView
}

export function TablePage({ view }: TablePageProps) {
  const navigate = useNavigate()
  const { tableId } = useParams<{ tableId: string }>()
  const currentUserName = useAppSelector((state) => state.auth.user?.name ?? null)
  const [entryMode, setEntryMode] = useState<SessionParticipationMode | null>(null)
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null)
  const [participantId, setParticipantId] = useState<string | null>(null)
  const [participantRole, setParticipantRole] = useState<TableSessionParticipantRole | null>(null)
  const [browseOnlySessionId, setBrowseOnlySessionId] = useState<string | null>(null)
  const [promoCode, setPromoCode] = useState('')
  const [promoState, setPromoState] = useState<PromoState | null>(null)
  const [placeOrderMessage, setPlaceOrderMessage] = useState<string | null>(null)
  const [tableEntryMessage, setTableEntryMessage] = useState<string | null>(null)
  const [scanAgainMessage, setScanAgainMessage] = useState<string | null>(null)
  const [lastCreatedOrder, setLastCreatedOrder] = useState<{
    id: string
    totalPrice: number
  } | null>(null)
  const [isScanAgainDialogOpen, setIsScanAgainDialogOpen] = useState(false)
  const autoStartedTableIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!tableId) return

    const endedTableId = sessionStorage.getItem('cauppo_ended_table_session')

    if (endedTableId === tableId) {
      sessionStorage.removeItem('cauppo_ended_table_session')
      window.location.replace('/scanner')
      return
    }

    const workspace = readCustomerActiveWorkspace()

    if (workspace?.tableId === tableId && workspace.tableSessionId && !pendingSessionId) {
      setPendingSessionId(workspace.tableSessionId)
      setParticipantRole(workspace.participantRole ?? null)
    }
  }, [tableId, pendingSessionId])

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
  const [leaveTableSession, leaveTableSessionState] = useLeaveTableSessionMutation()
  const [addSharedCartLine, addSharedCartLineState] = useAddSharedCartLineMutation()
  const [updateSharedCartLine, updateSharedCartLineState] = useUpdateSharedCartLineMutation()
  const [deleteSharedCartLine, deleteSharedCartLineState] = useDeleteSharedCartLineMutation()
  const [updateTableSessionReadiness, updateTableSessionReadinessState] =
    useUpdateTableSessionReadinessMutation()
  const [validatePromo, validatePromoState] = useValidateCustomerPromoMutation()

  const resolvedSessionId = pendingSessionId ?? browseOnlySessionId ?? null
  const shouldReadSession = Boolean(resolvedSessionId && entryMode !== 'BROWSE_ONLY')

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
      skip: !shouldReadSession,
    },
  )

  const { data: activeOrderHelper } = useGetCustomerActiveOrderQuery(
    tableId
      ? {
          tableId,
        }
      : undefined,
    {
      skip: !tableId,
    },
  )

  useEffect(() => {
    if (sessionDetail) {
      setEntryMode(null)
    }
  }, [sessionDetail])

  useEffect(() => {
    if (
      !context?.activeSession?.id ||
      pendingSessionId === context.activeSession.id ||
      !sessionDetail
    ) {
      return
    }

    setPendingSessionId(context.activeSession.id)
  }, [context?.activeSession?.id, pendingSessionId, sessionDetail])

  const openMenu = useCallback(() => {
    startTransition(() => {
      if (tableId) {
        void navigate(`/table/${tableId}/menu`)
      }
    })
  }, [navigate, tableId])

  useEffect(() => {
    if (
      !context ||
      context.activeSession ||
      pendingSessionId ||
      autoStartedTableIdRef.current === context.table.id
    ) {
      return
    }

    let isActive = true
    autoStartedTableIdRef.current = context.table.id

    const startFirstDinerSession = async () => {
      try {
        setTableEntryMessage(null)
        const response = await createTableSession({
          participationMode: 'SHARED_ORDER',
          tableId: context.table.id,
        }).unwrap()

        if (!isActive) {
          return
        }

        setParticipantRole(response.participant.role)
        setParticipantId(response.participant.id)
        setPendingSessionId(response.tableSession.id)
        setBrowseOnlySessionId(null)
        setEntryMode(null)
        writeCustomerActiveWorkspace({
          participantRole: response.participant.role,
          restaurantName: context.restaurant.name,
          tableId: context.table.id,
          tableNumber: context.table.number,
          tableSessionId: response.tableSession.id,
        })
        setLastCreatedOrder(null)
        setPlaceOrderMessage(null)
        openMenu()
      } catch (error) {
        if (!isActive) {
          return
        }

        setTableEntryMessage(
          getErrorMessage(error, 'The shared ordering session could not be started right now.'),
        )
        autoStartedTableIdRef.current = null
      }
    }

    void startFirstDinerSession()

    return () => {
      isActive = false
    }
  }, [context, createTableSession, openMenu, pendingSessionId])

  useEffect(() => {
    if (!activeOrderHelper?.order || lastCreatedOrder) {
      return
    }

    setPromoCode('')
    setPromoState(null)
  }, [activeOrderHelper?.order, lastCreatedOrder])

  const openHub = () => {
    startTransition(() => {
      void navigate('/profile', { replace: true })
    })
  }

  const openCart = () => {
    startTransition(() => {
      if (tableId) {
        void navigate(`/table/${tableId}/cart`)
      }
    })
  }

  const openScanAgainDialog = () => {
    setIsScanAgainDialogOpen(true)
  }

  const confirmScanAgain = async () => {
    if (!resolvedSessionId) {
      setIsScanAgainDialogOpen(false)
      void navigate('/scanner')
      return
    }

    try {
      setScanAgainMessage(null)
      await leaveTableSession({ tableId, tableSessionId: resolvedSessionId }).unwrap()
      clearCustomerActiveWorkspace(tableId, resolvedSessionId)
      setIsScanAgainDialogOpen(false)
      try {
        sessionStorage.setItem('cauppo_ended_table_session', tableId ?? '')
      } catch {
        /* ignore */
      }
      window.location.replace('/scanner')
    } catch (error) {
      setScanAgainMessage(
        getErrorMessage(
          error,
          'The table session could not be left right now. Try again before scanning another table.',
        ),
      )
    }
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
    setParticipantId(response.participant.id)
    setPendingSessionId(response.tableSession.id)
    setBrowseOnlySessionId(null)
    setEntryMode(null)
    writeCustomerActiveWorkspace({
      participantRole: response.participant.role,
      restaurantName: context.restaurant.name,
      tableId,
      tableNumber: context.table.number,
      tableSessionId: response.tableSession.id,
    })
    setLastCreatedOrder(null)
    setPlaceOrderMessage(null)
    openMenu()
  }

  const handleBrowseOnly = async () => {
    if (!context?.activeSession || !tableId) {
      return
    }

    const response = await joinTableSession({
      participationMode: 'BROWSE_ONLY',
      tableId,
      tableSessionId: context.activeSession.id,
    }).unwrap()

    setParticipantRole(response.participant.role)
    setParticipantId(response.participant.id)
    setPendingSessionId(null)
    setBrowseOnlySessionId(response.tableSession.id)
    setEntryMode('BROWSE_ONLY')
    writeCustomerActiveWorkspace({
      participantRole: response.participant.role,
      restaurantName: context.restaurant.name,
      tableId,
      tableNumber: context.table.number,
      tableSessionId: response.tableSession.id,
    })
    setLastCreatedOrder(null)
    setPlaceOrderMessage(null)
    openMenu()
  }

  const retryTableEntry = () => {
    if (context) {
      autoStartedTableIdRef.current = null
    }
    setTableEntryMessage(null)
    void refetchContext()
  }

  const handleAddToCart = async (item: DraftCartItem) => {
    if (!tableId || !resolvedSessionId || menuSessionMode !== 'SHARED_ORDER') {
      return
    }

    try {
      setPlaceOrderMessage(null)
      await addSharedCartLine({
        menuItemId: item.menuItemId,
        notes: item.notes,
        quantity: item.quantity,
        selectedExtras: item.selectedExtras.map((extra) => extra.id),
        tableId,
        tableSessionId: resolvedSessionId,
      }).unwrap()
      setPromoState((current) => markPromoStale(current))
    } catch (error) {
      setPlaceOrderMessage(getErrorMessage(error, 'The item could not be added right now.'))
    }
  }

  const handleChangeQuantity = async (line: CustomerSharedCartLineSummary, quantity: number) => {
    if (!tableId || !resolvedSessionId || !line.canEdit) {
      return
    }

    try {
      await updateSharedCartLine({
        lineId: line.id,
        menuItemId: line.menuItemId,
        notes: line.notes ?? null,
        quantity,
        selectedExtras: line.selectedExtras ?? [],
        tableId,
        tableSessionId: resolvedSessionId,
      }).unwrap()
      setPromoState((current) => markPromoStale(current))
      setPlaceOrderMessage(null)
    } catch (error) {
      setPlaceOrderMessage(getErrorMessage(error, 'The shared-cart line could not be updated.'))
    }
  }

  const handleRemoveItem = async (line: CustomerSharedCartLineSummary) => {
    if (!tableId || !resolvedSessionId || !line.canRemove) {
      return
    }

    try {
      await deleteSharedCartLine({
        lineId: line.id,
        tableId,
        tableSessionId: resolvedSessionId,
      }).unwrap()
      setPromoState((current) => markPromoStale(current))
      setPlaceOrderMessage(null)
    } catch (error) {
      setPlaceOrderMessage(getErrorMessage(error, 'The shared-cart line could not be removed.'))
    }
  }

  const handleClearCart = async () => {
    if (!mySharedCartSection) {
      return
    }

    await Promise.all(
      mySharedCartSection.lines
        .filter((line) => line.canRemove)
        .map((line) => handleRemoveItem(line)),
    )
    setPromoCode('')
    setPromoState(null)
    setPlaceOrderMessage(null)
  }

  const handleApplyPromo = async () => {
    const orderItems = getSharedCartOrderItems(sharedCartSections)

    if (!context || !resolvedSessionId || orderItems.length === 0) {
      return
    }

    try {
      const response = await validatePromo({
        orderItems,
        promoCode: promoCode.trim(),
        restaurantId: context.restaurant.id,
        tableSessionId: resolvedSessionId,
      }).unwrap()

      if (!response.applicable) {
        setPromoState({
          code: promoCode.trim(),
          description: getPromoReasonMessage(response.reason),
          discount: 0,
          status: 'error',
          title: 'Promo unavailable',
        })
        return
      }

      setPromoState({
        code: promoCode.trim(),
        description: `${response.promotion.name} is estimated to save you ${formatPrice(response.estimatedDiscount)}.`,
        discount: response.estimatedDiscount,
        status: 'success',
        title: 'Promo applied',
      })
    } catch (error) {
      setPromoState({
        code: promoCode.trim(),
        description: getErrorMessage(error, 'The promo could not be validated right now.'),
        discount: 0,
        status: 'error',
        title: 'Promo unavailable',
      })
    }
  }

  const handleRemovePromo = () => {
    setPromoCode('')
    setPromoState(null)
  }

  const handlePlaceOrder = async () => {
    if (
      !tableId ||
      menuSessionMode !== 'SHARED_ORDER' ||
      !resolvedSessionId ||
      !mySharedCartSection ||
      mySharedCartSection.lines.length === 0
    ) {
      return
    }

    try {
      const response = await updateTableSessionReadiness({
        ready: true,
        tableId,
        tableSessionId: resolvedSessionId,
      }).unwrap()

      if (!response.placedOrder) {
        setPlaceOrderMessage(
          'You are ready. The table order will be placed after everyone is ready.',
        )
        return
      }

      setLastCreatedOrder({
        id: response.placedOrder.id,
        totalPrice: response.placedOrder.totalPrice,
      })
      clearCustomerActiveWorkspace(tableId, resolvedSessionId)
      setPromoCode('')
      setPromoState(null)
      setPlaceOrderMessage(null)
    } catch (error) {
      setPlaceOrderMessage(getErrorMessage(error, 'Readiness could not be updated right now.'))
    }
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
  const hasJoinedSession = Boolean(sessionDetail || entryMode === 'BROWSE_ONLY')
  const menuSessionMode = sessionDetail?.tableSession.myParticipationMode ?? entryMode
  const effectiveParticipantRole =
    participantRole ??
    (entryMode === 'BROWSE_ONLY'
      ? 'PARTICIPANT'
      : hasJoinedSession && currentUserName && currentUserName === activeSession?.organizerName
        ? 'ORGANIZER'
        : hasJoinedSession
          ? 'PARTICIPANT'
          : null)
  const participantSummary = getParticipationSummary(menuSessionMode, effectiveParticipantRole)
  const activeOrder =
    activeOrderHelper?.order?.tableSessionId === resolvedSessionId ? activeOrderHelper.order : null
  const sharedCartSections = sessionDetail?.sharedCart?.participants ?? []
  const mySharedCartSection = findCurrentParticipantSection(
    sharedCartSections,
    participantId,
    currentUserName,
    effectiveParticipantRole,
  )
  const sharedCartItemCount = getSharedCartItemCount(sharedCartSections)
  const tableCartTotal = sessionDetail?.sharedCart?.tableTotal ?? 0
  const confirmationOrder =
    lastCreatedOrder ??
    (sessionDetail?.placedOrder
      ? {
          id: sessionDetail.placedOrder.id,
          totalPrice: sessionDetail.placedOrder.totalPrice,
        }
      : null)
  const confirmationOrderId = confirmationOrder?.id ?? null
  const scanAgainToOrderMore = () => {
    if (confirmationOrder) {
      clearCustomerActiveWorkspace(tableId, resolvedSessionId)
      try {
        sessionStorage.setItem('cauppo_ended_table_session', tableId ?? '')
      } catch {
        /* ignore */
      }
      window.location.replace('/scanner')
      return
    }

    openScanAgainDialog()
  }

  const canEditCart = Boolean(
    !activeOrder &&
      hasJoinedSession &&
      menuSessionMode &&
      menuSessionMode === 'SHARED_ORDER' &&
      resolvedSessionId,
  )
  const orderingMessage = !hasJoinedSession
    ? 'Join the active table session before you start building an order.'
    : menuSessionMode === 'BROWSE_ONLY'
      ? 'Browse-only participation stays read-only until you join in an ordering mode.'
      : !resolvedSessionId
        ? 'This runtime still requires an active table session before customer orders can be submitted.'
        : null

  useEffect(() => {
    if (!confirmationOrderId || !tableId || !resolvedSessionId) {
      return
    }

    clearCustomerActiveWorkspace(tableId, resolvedSessionId)
  }, [confirmationOrderId, resolvedSessionId, tableId])

  useEffect(() => {
    if (!tableId || !context) {
      return
    }

    if (
      !context.activeSession &&
      !createTableSessionState.isLoading &&
      !joinTableSessionState.isLoading
    ) {
      clearCustomerActiveWorkspace(tableId)
    }
  }, [context, createTableSessionState.isLoading, joinTableSessionState.isLoading, tableId])

  useEffect(() => {
    if (!tableId || !context || !resolvedSessionId || !hasJoinedSession || confirmationOrderId) {
      return
    }

    writeCustomerActiveWorkspace({
      participantRole: effectiveParticipantRole,
      restaurantName: context.restaurant.name,
      tableId,
      tableNumber: context.table.number,
      tableSessionId: resolvedSessionId,
    })
  }, [
    context,
    effectiveParticipantRole,
    hasJoinedSession,
    confirmationOrderId,
    resolvedSessionId,
    tableId,
  ])

  const pricing = useMemo(() => {
    const discount = promoState?.status === 'success' ? promoState.discount : 0
    const total = Math.max(tableCartTotal - discount, 0)

    return {
      discount,
      extrasTotal: 0,
      itemCount: sharedCartItemCount,
      subtotal: tableCartTotal,
      total,
    }
  }, [promoState, sharedCartItemCount, tableCartTotal])

  useEffect(() => {
    if (
      sessionDetail?.tableSession.status === 'COMPLETED' &&
      !lastCreatedOrder &&
      !sessionDetail?.placedOrder
    ) {
      clearCustomerActiveWorkspace(tableId, resolvedSessionId)
      try {
        sessionStorage.setItem('cauppo_ended_table_session', tableId ?? '')
      } catch {
        /* ignore */
      }
      window.location.replace('/scanner')
    }
  }, [
    sessionDetail?.tableSession.status,
    lastCreatedOrder,
    tableId,
    resolvedSessionId,
    sessionDetail?.placedOrder,
  ])

  const promoAlert = promoState
    ? {
        description: promoState.description,
        title: promoState.title,
        variant: promoState.status === 'error' ? ('destructive' as const) : ('default' as const),
      }
    : null

  if (!tableId) {
    return (
      <CustomerShell activeView={view} onOpenHub={openHub} onScanAgain={openScanAgainDialog}>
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
      <CustomerShell
        activeView={view}
        isLoading
        onOpenHub={openHub}
        onScanAgain={openScanAgainDialog}
      >
        <TableExperienceSkeleton />
      </CustomerShell>
    )
  }

  if (isContextError || !context) {
    return (
      <CustomerShell activeView={view} onOpenHub={openHub} onScanAgain={openScanAgainDialog}>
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

  const scanAgainDescription =
    effectiveParticipantRole === 'ORGANIZER'
      ? 'Leave and end this shared session? Everyone at this table will be removed from this ordering session.'
      : 'Leave this table session? You will leave this ordering session, but the rest of the table can continue.'

  if (confirmationOrder) {
    return (
      <div className='min-h-screen bg-background'>
        <main className='mx-auto min-h-screen w-full max-w-md px-0 py-6'>
          <OrderConfirmationCard
            onScanAgain={scanAgainToOrderMore}
            orderId={confirmationOrder.id}
            orderTotal={confirmationOrder.totalPrice}
            participantSummary={participantSummary}
            tableNumber={context.table.number}
          />
        </main>
        <AlertDialog onOpenChange={setIsScanAgainDialogOpen} open={isScanAgainDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Scan another table?</AlertDialogTitle>
              <AlertDialogDescription>{scanAgainDescription}</AlertDialogDescription>
              {scanAgainMessage ? (
                <Alert className='mt-3' variant='destructive'>
                  <AlertDescription>{scanAgainMessage}</AlertDescription>
                </Alert>
              ) : null}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Stay here</AlertDialogCancel>
              <AlertDialogAction
                disabled={leaveTableSessionState.isLoading}
                onClick={(event) => {
                  event.preventDefault()
                  void confirmScanAgain()
                }}
              >
                {leaveTableSessionState.isLoading ? 'Leaving...' : 'Scan again'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    )
  }

  const content =
    view === 'menu' ? (
      !activeSession && createTableSessionState.isLoading ? (
        <TableExperienceSkeleton />
      ) : !activeSession && tableEntryMessage ? (
        <div className='px-4 py-6'>
          <Alert variant='destructive'>
            <AlertDescription>{tableEntryMessage}</AlertDescription>
          </Alert>
          <Button className='mt-3 w-full' onClick={retryTableEntry} type='button'>
            Retry table entry
          </Button>
        </div>
      ) : resolvedSessionId && shouldReadSession && isSessionLoading ? (
        <TableExperienceSkeleton />
      ) : sessionDetail || entryMode === 'BROWSE_ONLY' ? (
        <MenuBrowse
          canOrder={canEditCart}
          cartItemCount={pricing.itemCount}
          cartTotal={pricing.total}
          menuId={context.menuId}
          onAddToCart={handleAddToCart}
          onOpenCart={openCart}
          participantRole={effectiveParticipantRole}
          restaurantName={context.restaurant.name}
          serviceMode={context.restaurant.serviceMode}
          sessionMode={menuSessionMode}
        />
      ) : (
        <>
          <SessionChoicePanel
            actionError={mutationError ?? sessionPanelError}
            context={context}
            isJoining={joinTableSessionState.isLoading}
            onBrowseOnly={handleBrowseOnly}
            onJoinSession={handleJoinSession}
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
      )
    ) : (
      <CustomerCartPanel
        activeOrder={activeOrder}
        canEditCart={canEditCart}
        canPlaceOrder={canEditCart && Boolean(mySharedCartSection?.lines.length) && !activeOrder}
        isApplyingPromo={validatePromoState.isLoading}
        isMutatingCart={
          addSharedCartLineState.isLoading ||
          updateSharedCartLineState.isLoading ||
          deleteSharedCartLineState.isLoading
        }
        isPlacingOrder={updateTableSessionReadinessState.isLoading}
        onApplyPromo={handleApplyPromo}
        onBrowseMenu={openMenu}
        onChangeQuantity={handleChangeQuantity}
        onClearCart={handleClearCart}
        onPlaceOrder={handlePlaceOrder}
        onPromoCodeChange={setPromoCode}
        onRemoveItem={handleRemoveItem}
        onRemovePromo={handleRemovePromo}
        onTrackOrder={() => {
          if (activeOrder) {
            void navigate(`/order/${activeOrder.id}`)
          }
        }}
        orderingMessage={orderingMessage}
        placeOrderMessage={placeOrderMessage}
        pricing={pricing}
        promoAlert={promoAlert}
        promoCode={promoCode}
        restaurantName={context.restaurant.name}
        sessionLabel={participantSummary}
        sharedCartSections={sharedCartSections}
        tableNumber={context.table.number}
      />
    )

  return (
    <CustomerShell
      activeView={view}
      cartItemCount={pricing.itemCount}
      context={context}
      isLoading={isContextFetching}
      onOpenCart={openCart}
      onOpenHub={openHub}
      onScanAgain={openScanAgainDialog}
    >
      {content}
      <AlertDialog onOpenChange={setIsScanAgainDialogOpen} open={isScanAgainDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Scan another table?</AlertDialogTitle>
            <AlertDialogDescription>{scanAgainDescription}</AlertDialogDescription>
            {scanAgainMessage ? (
              <Alert className='mt-3' variant='destructive'>
                <AlertDescription>{scanAgainMessage}</AlertDescription>
              </Alert>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <AlertDialogAction
              disabled={leaveTableSessionState.isLoading}
              onClick={(event) => {
                event.preventDefault()
                void confirmScanAgain()
              }}
            >
              {leaveTableSessionState.isLoading ? 'Leaving...' : 'Scan again'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CustomerShell>
  )
}
