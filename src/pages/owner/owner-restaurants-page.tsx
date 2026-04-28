import { Building2, CircleAlert, LayoutGrid, Loader2, Plus, Rows3, Store } from 'lucide-react'
import { useState } from 'react'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { RestaurantFormSheet } from '@/components/owner/restaurant-form-sheet'
import { RestaurantListGrid } from '@/components/owner/restaurant-list-grid'
import { RestaurantListTable } from '@/components/owner/restaurant-list-table'
import {
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
} from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type {
  OwnerRestaurantDetail,
  OwnerRestaurantEditableFields,
  OwnerRestaurantPartialSaveWarning,
  OwnerRestaurantSummary,
  OwnerRestaurantUpdateResponse,
} from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'
import {
  mapOwnerRestaurantDetailToSummary,
  useCreateOwnerRestaurantMutation,
  useDeleteOwnerRestaurantMutation,
  useGetOwnerOrganizationQuery,
  useGetOwnerRestaurantsQuery,
  useLazyGetOwnerRestaurantQuery,
  useUpdateOwnerRestaurantMutation,
} from '@/services/api/owner-api'

type RestaurantsNotice = {
  title: string
  description: string
  tone: 'destructive' | 'success' | 'warning'
} | null

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const extractRefetchedRestaurants = (
  value: unknown,
): ReadonlyArray<OwnerRestaurantSummary> | null => {
  if (!isRecord(value) || !('data' in value) || !isRecord(value.data)) {
    return null
  }

  if (!Array.isArray(value.data.restaurants)) {
    return null
  }

  return value.data.restaurants as ReadonlyArray<OwnerRestaurantSummary>
}

const isActiveOrdersDeleteError = (error: unknown) =>
  isApiError(error) &&
  (error.code === 'ACTIVE_ORDERS' ||
    error.code === 'RESTAURANT_HAS_ACTIVE_ORDERS' ||
    (error.status === 409 && /active orders?/i.test(error.message)))

const shouldResolveDeleteFinalState = (error: unknown) => {
  if (!isApiError(error)) {
    return true
  }

  if (error.status === 403 || error.status === 409) {
    return false
  }

  if (typeof error.status === 'number') {
    return error.status === 404 || error.status >= 500
  }

  return (
    error.status === 'CUSTOM_ERROR' ||
    error.status === 'FETCH_ERROR' ||
    error.status === 'PARSING_ERROR' ||
    error.status === 'TIMEOUT_ERROR'
  )
}

const getDeleteErrorMessage = (error: unknown, restaurantName: string) => {
  if (isActiveOrdersDeleteError(error)) {
    return `${restaurantName} still has active orders. Complete or close those orders before retrying the deactivate action.`
  }

  if (isApiError(error) && error.status === 403) {
    return 'This restaurant is no longer manageable from the selected owner organization. Refresh the owner workspace if your scoped access changed.'
  }

  if (isApiError(error) && error.status === 404) {
    return `${restaurantName} could not be found in the selected owner organization. Refresh the workspace and retry only if the restaurant still appears as active.`
  }

  return getApiErrorMessage(error, 'Unable to deactivate the selected restaurant.')
}

const isDetailedRestaurantResponse = (
  value: OwnerRestaurantUpdateResponse,
): value is OwnerRestaurantDetail & {
  warnings?: ReadonlyArray<OwnerRestaurantPartialSaveWarning>
} =>
  'stats' in value && value.stats !== null && 'managers' in value && Array.isArray(value.managers)

export function OwnerRestaurantsPage() {
  const organizationQuery = useGetOwnerOrganizationQuery()
  const restaurantsQuery = useGetOwnerRestaurantsQuery(undefined)
  const [fetchRestaurantDetail] = useLazyGetOwnerRestaurantQuery()
  const [createRestaurant, createRestaurantState] = useCreateOwnerRestaurantMutation()
  const [deleteRestaurant, deleteRestaurantState] = useDeleteOwnerRestaurantMutation()
  const [updateRestaurant, updateRestaurantState] = useUpdateOwnerRestaurantMutation()

  const [view, setView] = useState<'grid' | 'table'>('grid')
  const [sheetMode, setSheetMode] = useState<'create' | 'edit'>('create')
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [selectedRestaurantSummary, setSelectedRestaurantSummary] =
    useState<OwnerRestaurantSummary | null>(null)
  const [selectedRestaurantDetail, setSelectedRestaurantDetail] =
    useState<OwnerRestaurantDetail | null>(null)
  const [sheetLoadErrorMessage, setSheetLoadErrorMessage] = useState<string | null>(null)
  const [sheetSubmitErrorMessage, setSheetSubmitErrorMessage] = useState<string | null>(null)
  const [sheetWarning, setSheetWarning] = useState<OwnerRestaurantPartialSaveWarning | null>(null)
  const [isSheetLoading, setIsSheetLoading] = useState(false)
  const [notice, setNotice] = useState<RestaurantsNotice>(null)
  const [restaurantOverrides, setRestaurantOverrides] = useState<
    Record<string, OwnerRestaurantSummary>
  >({})
  const [deleteTarget, setDeleteTarget] = useState<OwnerRestaurantSummary | null>(null)
  const [deleteConfirmationName, setDeleteConfirmationName] = useState('')
  const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(null)
  const [isDeleteResolvingFinalState, setIsDeleteResolvingFinalState] = useState(false)

  const organization = organizationQuery.data
  const restaurants = restaurantsQuery.data?.restaurants ?? []
  const displayedRestaurants = [
    ...Object.values(restaurantOverrides).filter(
      (override) => !restaurants.some((restaurant) => restaurant.id === override.id),
    ),
    ...restaurants.map((restaurant) => restaurantOverrides[restaurant.id] ?? restaurant),
  ]
  const isRestricted = organization?.isActive === false
  const isForbidden =
    (isApiError(organizationQuery.error) && organizationQuery.error.status === 403) ||
    (isApiError(restaurantsQuery.error) && restaurantsQuery.error.status === 403)
  const isNotFound = isApiError(organizationQuery.error) && organizationQuery.error.status === 404
  const isUnavailable =
    (!organization && Boolean(organizationQuery.error) && !isForbidden && !isNotFound) ||
    (!restaurantsQuery.data && Boolean(restaurantsQuery.error) && !isForbidden)
  const expectedDeleteConfirmationName = deleteTarget?.name.trim() ?? ''
  const isDeleteConfirmationMatched =
    expectedDeleteConfirmationName.length > 0 &&
    deleteConfirmationName.trim() === expectedDeleteConfirmationName
  const hasDeleteConfirmationMismatch =
    deleteConfirmationName.trim().length > 0 && !isDeleteConfirmationMatched
  const isDeleteSubmitting = deleteRestaurantState.isLoading || isDeleteResolvingFinalState
  const showEmptyState = !restaurantsQuery.isLoading && restaurants.length === 0

  const clearSheetState = () => {
    setSheetLoadErrorMessage(null)
    setSheetSubmitErrorMessage(null)
    setSheetWarning(null)
    setSelectedRestaurantDetail(null)
    setSelectedRestaurantSummary(null)
    setIsSheetLoading(false)
  }

  const closeSheet = (open: boolean) => {
    setIsSheetOpen(open)

    if (!open) {
      clearSheetState()
    }
  }

  const closeDeleteDialog = (open: boolean) => {
    if (open) {
      return
    }

    setDeleteTarget(null)
    setDeleteConfirmationName('')
    setDeleteErrorMessage(null)
    setIsDeleteResolvingFinalState(false)
  }

  const syncDeletedRestaurantSelection = (restaurantId: string, name: string) => {
    setSelectedRestaurantSummary((current) =>
      current?.id === restaurantId
        ? {
            ...current,
            name,
            isActive: false,
          }
        : current,
    )
    setSelectedRestaurantDetail((current) =>
      current?.id === restaurantId
        ? {
            ...current,
            name,
            isActive: false,
          }
        : current,
    )
  }

  const retainInactiveRestaurant = (
    target: OwnerRestaurantSummary,
    restaurant: OwnerRestaurantSummary,
  ) => {
    setRestaurantOverrides((current) => ({
      ...current,
      [target.id]: restaurant,
    }))
    syncDeletedRestaurantSelection(target.id, restaurant.name)
  }

  const removeDeletedRestaurantOverride = (target: OwnerRestaurantSummary, name: string) => {
    setRestaurantOverrides((current) => {
      if (!(target.id in current)) {
        return current
      }

      const next = { ...current }

      delete next[target.id]

      return next
    })
    syncDeletedRestaurantSelection(target.id, name)
  }

  const resolveDeleteFinalState = async (
    target: OwnerRestaurantSummary,
    receipt?: { name: string; isActive: false },
  ) => {
    const receiptName = receipt?.name ?? target.name

    setIsDeleteResolvingFinalState(true)

    try {
      const [detailResult, restaurantsResult] = await Promise.allSettled([
        fetchRestaurantDetail(target.id, false).unwrap(),
        restaurantsQuery.refetch(),
      ])

      const detail = detailResult.status === 'fulfilled' ? detailResult.value : null
      const refetchedRestaurants =
        restaurantsResult.status === 'fulfilled'
          ? extractRefetchedRestaurants(restaurantsResult.value)
          : null
      const restaurantFromList = refetchedRestaurants?.find(
        (restaurant) => restaurant.id === target.id,
      )
      const successTitle = receipt ? 'Restaurant deactivated' : 'Restaurant already inactive'

      if (detail && detail.isActive === false) {
        const inactiveRestaurant = mapOwnerRestaurantDetailToSummary(detail, target)

        retainInactiveRestaurant(target, inactiveRestaurant)
        setNotice({
          title: successTitle,
          description: `${detail.name} is inactive and no longer counts as an active owner workspace or manager handoff target.`,
          tone: 'success',
        })
        closeDeleteDialog(false)
        void organizationQuery.refetch()

        return true
      }

      if (restaurantFromList && restaurantFromList.isActive === false) {
        retainInactiveRestaurant(target, restaurantFromList)
        setNotice({
          title: successTitle,
          description: `${restaurantFromList.name} is inactive and no longer counts as an active owner workspace or manager handoff target.`,
          tone: 'success',
        })
        closeDeleteDialog(false)
        void organizationQuery.refetch()

        return true
      }

      if (refetchedRestaurants && !restaurantFromList) {
        removeDeletedRestaurantOverride(target, receiptName)
        setNotice({
          title: successTitle,
          description: `${receiptName} is inactive and no longer appears in active owner workspace lists or manager handoff targets.`,
          tone: 'success',
        })
        closeDeleteDialog(false)
        void organizationQuery.refetch()

        return true
      }

      if (detail?.isActive === true || restaurantFromList?.isActive === true) {
        return false
      }

      if (receipt) {
        retainInactiveRestaurant(target, {
          ...target,
          name: receipt.name,
          isActive: false,
        })
        setNotice({
          title: successTitle,
          description: `${receipt.name} was deactivated. The owner workspace will keep syncing until the authoritative inactive visibility settles.`,
          tone: 'success',
        })
        closeDeleteDialog(false)
        void refreshRestaurantsWorkspace()

        return true
      }

      return false
    } finally {
      setIsDeleteResolvingFinalState(false)
    }
  }

  const loadRestaurantDetail = async (restaurant: OwnerRestaurantSummary) => {
    setSelectedRestaurantSummary(restaurant)
    setSelectedRestaurantDetail(null)
    setSheetLoadErrorMessage(null)
    setIsSheetLoading(true)

    try {
      const detail = await fetchRestaurantDetail(restaurant.id, true).unwrap()

      setSelectedRestaurantDetail(detail)
    } catch (error) {
      setSheetLoadErrorMessage(
        getApiErrorMessage(error, 'Unable to load the selected restaurant in the owner workspace.'),
      )
    } finally {
      setIsSheetLoading(false)
    }
  }

  const openCreateSheet = () => {
    clearSheetState()
    setSheetMode('create')
    setIsSheetOpen(true)
  }

  const openEditSheet = (restaurant: OwnerRestaurantSummary) => {
    clearSheetState()
    setSheetMode('edit')
    setIsSheetOpen(true)
    void loadRestaurantDetail(restaurant)
  }

  const openDeleteDialog = (restaurant: OwnerRestaurantSummary) => {
    setDeleteTarget(restaurant)
    setDeleteConfirmationName('')
    setDeleteErrorMessage(null)
  }

  const refreshRestaurantsWorkspace = async () => {
    await Promise.all([organizationQuery.refetch(), restaurantsQuery.refetch()])
  }

  const handleRetryDetailLoad = () => {
    if (!selectedRestaurantSummary) {
      return
    }

    void loadRestaurantDetail(selectedRestaurantSummary)
  }

  const handleCreateSubmit = async (values: OwnerRestaurantEditableFields) => {
    try {
      const detail = await createRestaurant(values).unwrap()

      setRestaurantOverrides((current) => ({
        ...current,
        [detail.id]: mapOwnerRestaurantDetailToSummary(detail),
      }))

      setNotice({
        title: 'Restaurant created',
        description: `${detail.name} is now available in the owner workspace.`,
        tone: 'success',
      })
      setIsSheetOpen(false)
      clearSheetState()
    } catch (error) {
      setSheetSubmitErrorMessage(
        getApiErrorMessage(error, 'Unable to create the restaurant right now.'),
      )
    }
  }

  const handleEditSubmit = async (values: OwnerRestaurantEditableFields) => {
    if (!selectedRestaurantSummary) {
      return
    }

    try {
      let activeRestaurantId = selectedRestaurantDetail?.id ?? selectedRestaurantSummary.id
      let response: OwnerRestaurantUpdateResponse

      try {
        response = await updateRestaurant({
          restaurantId: activeRestaurantId,
          body: values,
        }).unwrap()
      } catch (error) {
        if (!(isApiError(error) && error.status === 404)) {
          throw error
        }

        const refetchedDetail = await fetchRestaurantDetail(activeRestaurantId, false).unwrap()

        activeRestaurantId = refetchedDetail.id
        setSelectedRestaurantSummary((current) =>
          current?.id === selectedRestaurantSummary.id
            ? mapOwnerRestaurantDetailToSummary(refetchedDetail, current)
            : current,
        )
        setSelectedRestaurantDetail(refetchedDetail)

        response = await updateRestaurant({
          restaurantId: activeRestaurantId,
          body: values,
        }).unwrap()
      }

      let detail = selectedRestaurantDetail
      const responseWarning = isDetailedRestaurantResponse(response)
        ? (response.warnings?.[0] ?? null)
        : null

      if (isDetailedRestaurantResponse(response)) {
        detail = response
      } else {
        detail = await fetchRestaurantDetail(activeRestaurantId, false).unwrap()
      }

      setSelectedRestaurantDetail(detail)
      setSheetSubmitErrorMessage(null)
      setRestaurantOverrides((current) => ({
        ...current,
        [detail.id]: mapOwnerRestaurantDetailToSummary(detail, selectedRestaurantSummary),
      }))

      if (responseWarning) {
        setSheetWarning(responseWarning)
        setNotice({
          title: 'Restaurant updated with media warning',
          description: `${detail.name} saved its non-media fields, but at least one media URL still needs attention.`,
          tone: 'warning',
        })
        return
      }

      setSheetWarning(null)
      setNotice({
        title: 'Restaurant updated',
        description: `${detail.name} now reflects the latest owner edits.`,
        tone: 'success',
      })
      setIsSheetOpen(false)
      clearSheetState()
    } catch (error) {
      setSheetSubmitErrorMessage(
        getApiErrorMessage(error, 'Unable to update the selected restaurant.'),
      )
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) {
      return
    }

    if (!isDeleteConfirmationMatched) {
      setDeleteErrorMessage(
        'Type the exact current restaurant name to unlock the deactivate action.',
      )
      return
    }

    const target = deleteTarget

    setDeleteErrorMessage(null)

    try {
      const receipt = await deleteRestaurant(target.id).unwrap()

      if (await resolveDeleteFinalState(target, receipt)) {
        return
      }

      retainInactiveRestaurant(target, {
        ...target,
        name: receipt.name,
        isActive: receipt.isActive,
      })
      setNotice({
        title: 'Restaurant deactivated',
        description: `${receipt.name} is inactive and no longer counts as an active owner workspace or manager handoff target.`,
        tone: 'success',
      })
      closeDeleteDialog(false)
      void refreshRestaurantsWorkspace()
    } catch (error) {
      if (shouldResolveDeleteFinalState(error) && (await resolveDeleteFinalState(target))) {
        return
      }

      setDeleteErrorMessage(getDeleteErrorMessage(error, target.name))
    }
  }

  if (isForbidden) {
    return (
      <ContentForbiddenState description='Your current session cannot manage restaurants for this owner workspace. Switch roles or return to a route that matches your access scope.' />
    )
  }

  if (isNotFound) {
    return (
      <div className='space-y-4'>
        <Alert variant='destructive'>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Organization context unavailable</AlertTitle>
          <AlertDescription>
            The selected owner organization could not be resolved, so restaurant management cannot
            load.
          </AlertDescription>
        </Alert>
        <ContentEmptyState
          description='Restaurant management depends on a valid owner organization context.'
          icon={Store}
          title='No owner restaurant workspace available'
        />
      </div>
    )
  }

  if (isUnavailable) {
    return (
      <SectionUnavailableCard
        action={{ label: 'Retry', onClick: () => void refreshRestaurantsWorkspace() }}
        description={getApiErrorMessage(
          organizationQuery.error ?? restaurantsQuery.error,
          'Unable to load the owner restaurants workspace right now.',
        )}
        title='Restaurants workspace unavailable'
      />
    )
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>Restaurants</h1>
            {organization ? (
              <Badge
                className={
                  organization.isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }
                variant='outline'
              >
                {organization.isActive ? 'Active organization' : 'Inactive organization'}
              </Badge>
            ) : null}
          </div>
          <p className='mt-1 max-w-2xl text-sm text-neutral-500'>
            Create and edit restaurants in-place with the canonical owner DTO. Separate O8-O12
            detail routes stay out of scope for Sprint 10.
          </p>
        </div>

        {showEmptyState ? null : (
          <Button disabled={isRestricted} onClick={openCreateSheet} type='button'>
            <Plus className='h-4 w-4' />
            Create Restaurant
          </Button>
        )}
      </div>

      {notice ? (
        <Alert
          className={cn(
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 [&>svg]:text-emerald-700'
              : notice.tone === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'
                : undefined,
          )}
          variant={notice.tone === 'destructive' ? 'destructive' : 'default'}
        >
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      ) : null}

      {isRestricted ? (
        <Alert className='border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Restaurant writes are restricted</AlertTitle>
          <AlertDescription>
            The selected organization is inactive. Restaurant data stays readable, but create and
            edit actions are blocked until reactivation.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader className='space-y-3'>
          <div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
            <div>
              <CardTitle>Organization Restaurants</CardTitle>
              <CardDescription>
                Switch between the default grid and the operational table view without leaving the
                owner workspace.
              </CardDescription>
            </div>
            <Tabs onValueChange={(value) => setView(value as 'grid' | 'table')} value={view}>
              <TabsList className='rounded-2xl bg-background p-1'>
                <TabsTrigger className='gap-2 rounded-xl px-3 py-2' value='grid'>
                  <LayoutGrid className='h-4 w-4' />
                  Grid
                </TabsTrigger>
                <TabsTrigger className='gap-2 rounded-xl px-3 py-2' value='table'>
                  <Rows3 className='h-4 w-4' />
                  Table
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent className='space-y-5'>
          {showEmptyState ? (
            <ContentEmptyState
              action={
                isRestricted ? undefined : { label: 'Create Restaurant', onClick: openCreateSheet }
              }
              description='Create the first restaurant for this organization to start staffing, branding, and operational setup.'
              icon={Store}
              title='No restaurants added yet'
            />
          ) : (
            <Tabs value={view}>
              <TabsContent value='grid'>
                <RestaurantListGrid
                  isLoading={restaurantsQuery.isLoading}
                  isRestricted={isRestricted}
                  onRequestDelete={openDeleteDialog}
                  onEdit={openEditSheet}
                  restaurants={displayedRestaurants}
                />
              </TabsContent>
              <TabsContent value='table'>
                <RestaurantListTable
                  isLoading={restaurantsQuery.isLoading}
                  isRestricted={isRestricted}
                  onRequestDelete={openDeleteDialog}
                  onEdit={openEditSheet}
                  restaurants={displayedRestaurants}
                />
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>

      <RestaurantFormSheet
        isLoading={isSheetLoading}
        isOrganizationInactive={isRestricted}
        isSubmitting={createRestaurantState.isLoading || updateRestaurantState.isLoading}
        loadErrorMessage={sheetLoadErrorMessage}
        mode={sheetMode}
        onOpenChange={closeSheet}
        onRetryLoad={sheetMode === 'edit' ? handleRetryDetailLoad : undefined}
        onSubmit={sheetMode === 'create' ? handleCreateSubmit : handleEditSubmit}
        open={isSheetOpen}
        restaurant={selectedRestaurantDetail}
        submitErrorMessage={sheetSubmitErrorMessage}
        warning={sheetWarning}
      />

      {deleteTarget ? (
        <Sheet onOpenChange={closeDeleteDialog} open>
          <SheetContent className='w-full overflow-hidden p-0 sm:max-w-lg' side='right'>
            <div className='flex h-full flex-col'>
              <SheetHeader className='border-b border-neutral-200 px-6 py-5'>
                <SheetTitle>Deactivate Restaurant</SheetTitle>
                <SheetDescription>
                  This keeps historical data intact and keeps you on the restaurants index while
                  preparing the restaurant for inactive visibility semantics.
                </SheetDescription>
              </SheetHeader>

              <form
                className='flex flex-1 flex-col overflow-y-auto'
                onSubmit={(event) => {
                  event.preventDefault()
                  void handleDeleteConfirm()
                }}
              >
                <div className='space-y-4 px-6 py-5'>
                  <Alert
                    className='border-red-200 bg-red-50 text-red-900 [&>svg]:text-red-700'
                    variant='destructive'
                  >
                    <CircleAlert className='h-4 w-4' aria-hidden='true' />
                    <AlertTitle>High-friction owner action</AlertTitle>
                    <AlertDescription>
                      Type <span className='font-semibold text-red-950'>{deleteTarget.name}</span>{' '}
                      exactly to unlock the destructive confirmation. Delete is launched only from
                      these list actions, not from the edit sheet.
                    </AlertDescription>
                  </Alert>

                  <div className='space-y-2'>
                    <Label htmlFor='restaurant-delete-confirmation'>Restaurant name</Label>
                    <Input
                      autoComplete='off'
                      autoFocus
                      disabled={isDeleteSubmitting}
                      id='restaurant-delete-confirmation'
                      onChange={(event) => {
                        setDeleteConfirmationName(event.target.value)
                        setDeleteErrorMessage(null)
                      }}
                      placeholder={deleteTarget.name}
                      spellCheck={false}
                      type='text'
                      value={deleteConfirmationName}
                    />
                    <p className='text-sm text-neutral-500'>
                      Enter the current restaurant name exactly. Leading and trailing whitespace are
                      ignored, but the remaining text must match.
                    </p>
                    {hasDeleteConfirmationMismatch ? (
                      <p className='text-sm font-medium text-destructive'>
                        The typed name does not match the current restaurant name, so deactivation
                        stays blocked.
                      </p>
                    ) : null}
                  </div>

                  {isDeleteResolvingFinalState ? (
                    <Alert className='border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'>
                      <CircleAlert className='h-4 w-4' aria-hidden='true' />
                      <AlertTitle>Checking final restaurant state</AlertTitle>
                      <AlertDescription>
                        Verifying whether a previous deactivate request already succeeded so the
                        owner workspace can settle on the authoritative inactive state.
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  {deleteErrorMessage && !isDeleteResolvingFinalState ? (
                    <Alert variant='destructive'>
                      <CircleAlert className='h-4 w-4' aria-hidden='true' />
                      <AlertTitle>Unable to deactivate restaurant</AlertTitle>
                      <AlertDescription>{deleteErrorMessage}</AlertDescription>
                    </Alert>
                  ) : null}
                </div>

                <SheetFooter className='border-t border-neutral-200 px-6 py-5'>
                  <Button
                    disabled={isDeleteSubmitting}
                    onClick={() => closeDeleteDialog(false)}
                    type='button'
                    variant='outline'
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={!isDeleteConfirmationMatched || isDeleteSubmitting}
                    type='submit'
                    variant='destructive'
                  >
                    {isDeleteSubmitting ? <Loader2 className='h-4 w-4 animate-spin' /> : null}
                    Deactivate Restaurant
                  </Button>
                </SheetFooter>
              </form>
            </div>
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  )
}
