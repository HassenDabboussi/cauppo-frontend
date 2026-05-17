import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { CanonicalErrorDetail } from '@/contracts/rest/error.contract'
import type {
  ManagerRestaurantServiceModeState,
  ManagerServiceMode,
} from '@/contracts/rest/manager-settings.contract'
import type { ServiceModeAuditContext } from '@/components/manager/settings/service-mode-impact-panel'
import type { ApiError } from '@/services/api/base-api'
import {
  useManagerRestaurantQuery,
  useManagerRestaurantServiceModeQuery,
  useUpdateManagerRestaurantMutation,
  useUpdateManagerRestaurantServiceModeMutation,
} from '@/services/api/manager-api'
import {
  areRestaurantDraftsEqual,
  buildManagerRestaurantUpdateBody,
  emptyRestaurantSettingsDraft,
  restaurantSettingsDraftFromRecord,
  type RestaurantSettingsDraft,
  type RestaurantSettingsFieldErrors,
  validateRestaurantSettingsDraft,
} from '@/lib/validation/restaurant-settings'

type WorkspaceNotice = {
  description: string
  title: string
  tone: 'error' | 'success'
} | null

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toApiErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error === 'string' && error.length > 0) {
    return error
  }

  if (!isRecord(error)) {
    return fallback
  }

  if (typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }

  if (
    isRecord(error.data) &&
    typeof error.data.message === 'string' &&
    error.data.message.length > 0
  ) {
    return error.data.message
  }

  if (typeof error.error === 'string' && error.error.length > 0) {
    return error.error
  }

  return fallback
}

const isCanonicalErrorDetail = (value: unknown): value is CanonicalErrorDetail =>
  isRecord(value) &&
  typeof value.message === 'string' &&
  (!('field' in value) || typeof value.field === 'string')

const detailFieldMap: Record<string, keyof RestaurantSettingsDraft> = {
  name: 'name',
  phone: 'phone',
  address: 'address',
  description: 'description',
  openingHours: 'openingHours',
  opening_hours: 'openingHours',
}

const toRestaurantFieldErrors = (error: unknown): RestaurantSettingsFieldErrors => {
  if (!isRecord(error) || !Array.isArray(error.details)) {
    return {}
  }

  const fieldErrors: RestaurantSettingsFieldErrors = {}

  for (const detail of error.details) {
    if (!isCanonicalErrorDetail(detail) || typeof detail.field !== 'string') {
      continue
    }

    const fieldKey = detailFieldMap[detail.field]

    if (fieldKey && !fieldErrors[fieldKey]) {
      fieldErrors[fieldKey] = detail.message
    }
  }

  return fieldErrors
}

const formatTimestamp = (value: string | null | undefined) => {
  if (!value) {
    return 'Not recorded yet'
  }

  const nextValue = new Date(value)

  if (Number.isNaN(nextValue.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(nextValue)
}

const toServiceModeAuditContext = (
  serviceModeState: ManagerRestaurantServiceModeState,
): ServiceModeAuditContext | null => {
  if (
    !serviceModeState.lastChangedAt &&
    !serviceModeState.lastChangedBy &&
    !serviceModeState.traceId
  ) {
    return null
  }

  return {
    actorName: serviceModeState.lastChangedBy?.name ?? 'Latest manager change',
    actorRoleLabel: serviceModeState.lastChangedBy?.roleLabel ?? 'Manager activity',
    changedAtLabel: formatTimestamp(serviceModeState.lastChangedAt),
    previousMode: serviceModeState.previousMode ?? null,
    rationale:
      serviceModeState.rationale ??
      'The current contract records who changed the service mode and when. Extended rationale is not available on this response.',
    summary:
      serviceModeState.summary ??
      `New orders now follow ${serviceModeState.serviceMode === 'WAITER' ? 'waiter service' : 'self-service'} while in-flight orders stay on their current path.`,
    traceId: serviceModeState.traceId ?? null,
  }
}

export function useManagerSettingsWorkspace() {
  const [pageNotice, setPageNotice] = useState<WorkspaceNotice>(null)
  const [restaurantFieldErrors, setRestaurantFieldErrors] = useState<RestaurantSettingsFieldErrors>(
    {},
  )
  const [restaurantDraft, setRestaurantDraft] = useState<RestaurantSettingsDraft>(
    emptyRestaurantSettingsDraft,
  )
  const [appliedRestaurantDraft, setAppliedRestaurantDraft] = useState<RestaurantSettingsDraft>(
    emptyRestaurantSettingsDraft,
  )
  const [serviceModeDraft, setServiceModeDraft] = useState<ManagerServiceMode>('WAITER')
  const [appliedServiceMode, setAppliedServiceMode] = useState<ManagerServiceMode>('WAITER')
  const [latestAuditContext, setLatestAuditContext] = useState<ServiceModeAuditContext | null>(null)
  const [serviceModeConflictMessage, setServiceModeConflictMessage] = useState<string | null>(null)

  const restaurantDraftRef = useRef(appliedRestaurantDraft)
  const appliedRestaurantDraftRef = useRef(appliedRestaurantDraft)
  const loadedRestaurantIdRef = useRef<string | null>(null)
  const serviceModeDraftRef = useRef<ManagerServiceMode>('WAITER')
  const appliedServiceModeRef = useRef<ManagerServiceMode>('WAITER')
  const loadedServiceModeRestaurantIdRef = useRef<string | null>(null)

  const {
    data: restaurantRecord,
    error: restaurantReadError,
    isFetching: isFetchingRestaurant,
    isLoading: isLoadingRestaurant,
    refetch: refetchRestaurant,
  } = useManagerRestaurantQuery()
  const {
    data: serviceModeRecord,
    error: serviceModeReadError,
    isFetching: isFetchingServiceMode,
    isLoading: isLoadingServiceMode,
    refetch: refetchServiceMode,
  } = useManagerRestaurantServiceModeQuery()
  const [updateRestaurant, updateRestaurantState] = useUpdateManagerRestaurantMutation()
  const [updateServiceMode, updateServiceModeState] =
    useUpdateManagerRestaurantServiceModeMutation()

  useEffect(() => {
    if (!restaurantRecord) {
      return
    }

    const nextDraft = restaurantSettingsDraftFromRecord(restaurantRecord)

    setRestaurantDraft((currentValue) => {
      const shouldHydrateDraft =
        loadedRestaurantIdRef.current !== restaurantRecord.id ||
        areRestaurantDraftsEqual(currentValue, appliedRestaurantDraftRef.current)

      if (shouldHydrateDraft) {
        restaurantDraftRef.current = nextDraft
        return nextDraft
      }

      return currentValue
    })
    setAppliedRestaurantDraft(nextDraft)
    appliedRestaurantDraftRef.current = nextDraft
    restaurantDraftRef.current = nextDraft
    loadedRestaurantIdRef.current = restaurantRecord.id
  }, [restaurantRecord])

  useEffect(() => {
    if (!serviceModeRecord) {
      return
    }

    setServiceModeDraft((currentValue) => {
      const shouldHydrateDraft =
        loadedServiceModeRestaurantIdRef.current !== serviceModeRecord.restaurantId ||
        currentValue === appliedServiceModeRef.current

      if (shouldHydrateDraft) {
        serviceModeDraftRef.current = serviceModeRecord.serviceMode
        return serviceModeRecord.serviceMode
      }

      return currentValue
    })
    setAppliedServiceMode(serviceModeRecord.serviceMode)
    appliedServiceModeRef.current = serviceModeRecord.serviceMode
    loadedServiceModeRestaurantIdRef.current = serviceModeRecord.restaurantId
    setLatestAuditContext(toServiceModeAuditContext(serviceModeRecord))
  }, [serviceModeRecord])

  const restaurantReadApiError = restaurantReadError as ApiError | undefined
  const serviceModeReadApiError = serviceModeReadError as ApiError | undefined
  const isEmpty = restaurantReadApiError?.status === 404
  const isInitialLoading =
    !restaurantRecord && !serviceModeRecord && isLoadingRestaurant && isLoadingServiceMode
  const isRestaurantDirty = !areRestaurantDraftsEqual(restaurantDraft, appliedRestaurantDraft)
  const isServiceModeDirty = serviceModeDraft !== appliedServiceMode
  const isRestaurantInactive = restaurantRecord?.isActive === false

  const restaurantReadErrorMessage = useMemo(() => {
    if (!restaurantReadApiError || restaurantReadApiError.status === 404) {
      return null
    }

    return toApiErrorMessage(
      restaurantReadApiError,
      'The restaurant identity settings could not be loaded.',
    )
  }, [restaurantReadApiError])

  const serviceModeReadErrorMessage = useMemo(() => {
    if (!serviceModeReadApiError || serviceModeReadApiError.status === 404) {
      return null
    }

    return toApiErrorMessage(
      serviceModeReadApiError,
      'The restaurant service mode could not be loaded.',
    )
  }, [serviceModeReadApiError])

  const handleRestaurantFieldChange = useCallback(
    (field: keyof RestaurantSettingsDraft, nextValue: string) => {
      setPageNotice(null)
      setRestaurantFieldErrors((currentValue) => {
        if (!currentValue[field]) {
          return currentValue
        }

        const nextErrors = { ...currentValue }
        delete nextErrors[field]
        return nextErrors
      })
      setRestaurantDraft((currentValue) => {
        const nextDraft = {
          ...currentValue,
          [field]: nextValue,
        }

        restaurantDraftRef.current = nextDraft
        return nextDraft
      })
    },
    [],
  )

  const handleResetRestaurantDetails = useCallback(() => {
    setPageNotice(null)
    setRestaurantFieldErrors({})
    restaurantDraftRef.current = appliedRestaurantDraft
    setRestaurantDraft(appliedRestaurantDraft)
  }, [appliedRestaurantDraft])

  const handleSaveRestaurantDetails = useCallback(async () => {
    const currentRestaurantDraft = restaurantDraftRef.current
    const validationResult = validateRestaurantSettingsDraft(currentRestaurantDraft)

    if (Object.keys(validationResult.fieldErrors).length > 0) {
      setRestaurantFieldErrors(validationResult.fieldErrors)
      setPageNotice({
        title: 'Validation is required before saving',
        description: 'Review the highlighted fields before saving restaurant identity details.',
        tone: 'error',
      })
      return
    }

    try {
      const nextRestaurantRecord = await updateRestaurant(
        buildManagerRestaurantUpdateBody(currentRestaurantDraft, validationResult.openingHours),
      ).unwrap()
      const nextDraft = restaurantSettingsDraftFromRecord(nextRestaurantRecord)

      setRestaurantFieldErrors({})
      setAppliedRestaurantDraft(nextDraft)
      appliedRestaurantDraftRef.current = nextDraft
      restaurantDraftRef.current = nextDraft
      setRestaurantDraft(nextDraft)
      setPageNotice({
        title: 'Restaurant details saved',
        description:
          'Restaurant identity details were saved to the live manager settings contract.',
        tone: 'success',
      })
    } catch (error) {
      const apiError = error as ApiError
      const nextFieldErrors = toRestaurantFieldErrors(apiError)

      if (Object.keys(nextFieldErrors).length > 0) {
        setRestaurantFieldErrors(nextFieldErrors)
      }

      setPageNotice({
        title: 'Restaurant details could not be saved',
        description: toApiErrorMessage(
          apiError,
          'The restaurant identity update failed. Try again after refreshing the page.',
        ),
        tone: 'error',
      })
    }
  }, [updateRestaurant])

  const handleServiceModeChange = useCallback((nextMode: ManagerServiceMode) => {
    setPageNotice(null)
    setServiceModeConflictMessage(null)
    serviceModeDraftRef.current = nextMode
    setServiceModeDraft(nextMode)
  }, [])

  const handleResetServiceMode = useCallback(() => {
    setPageNotice(null)
    setServiceModeConflictMessage(null)
    serviceModeDraftRef.current = appliedServiceMode
    setServiceModeDraft(appliedServiceMode)
  }, [appliedServiceMode])

  const handleSaveServiceMode = useCallback(async () => {
    const currentServiceModeDraft = serviceModeDraftRef.current
    const currentAppliedServiceMode = appliedServiceModeRef.current

    if (currentServiceModeDraft === currentAppliedServiceMode) {
      const nextMessage = `The restaurant is already using ${currentAppliedServiceMode === 'WAITER' ? 'waiter service' : 'self-service'}. Choose the other mode before saving so the audit trail records a real change.`

      setServiceModeConflictMessage(nextMessage)
      setPageNotice({
        title: 'Repeated mode change blocked',
        description:
          'Repeated requests to keep the same mode should not create false audit history.',
        tone: 'error',
      })
      return
    }

    try {
      const nextServiceModeRecord = await updateServiceMode({
        serviceMode: currentServiceModeDraft,
      }).unwrap()

      setServiceModeConflictMessage(null)
      setAppliedServiceMode(nextServiceModeRecord.serviceMode)
      appliedServiceModeRef.current = nextServiceModeRecord.serviceMode
      serviceModeDraftRef.current = nextServiceModeRecord.serviceMode
      setServiceModeDraft(nextServiceModeRecord.serviceMode)
      setLatestAuditContext(toServiceModeAuditContext(nextServiceModeRecord))
      setPageNotice({
        title: 'Service mode saved',
        description:
          'The new service mode now applies to future orders while in-flight work stays on its current path.',
        tone: 'success',
      })
    } catch (error) {
      const apiError = error as ApiError

      if (apiError.status === 409 || apiError.code === 'SAME_MODE') {
        setServiceModeConflictMessage(apiError.message)
      }

      setPageNotice({
        title: 'Service mode could not be saved',
        description: toApiErrorMessage(
          apiError,
          'The service mode update failed. Try again after refreshing the section.',
        ),
        tone: 'error',
      })
    }
  }, [updateServiceMode])

  return {
    handleResetRestaurantDetails,
    handleResetServiceMode,
    handleRestaurantFieldChange,
    handleSaveRestaurantDetails,
    handleSaveServiceMode,
    handleServiceModeChange,
    isEmpty,
    isFetchingRestaurant,
    isFetchingServiceMode,
    isInitialLoading,
    isRestaurantDirty,
    isRestaurantInactive,
    isSavingRestaurant: updateRestaurantState.isLoading,
    isSavingServiceMode: updateServiceModeState.isLoading,
    isServiceModeDirty,
    latestAuditContext,
    pageNotice,
    refetchRestaurant,
    refetchServiceMode,
    restaurantDraft,
    restaurantReadErrorMessage,
    restaurantFieldErrors,
    restaurantStatusLabel: isRestaurantInactive ? 'Inactive' : 'Active',
    savedServiceMode: appliedServiceMode,
    serviceModeConflictMessage,
    serviceModeDraft,
    serviceModeReadErrorMessage,
  }
}
