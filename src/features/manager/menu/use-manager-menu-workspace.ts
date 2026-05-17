import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type {
  DeleteManagerEntityReceipt,
  ManagerMenuWorkspaceResponse,
} from '../../../../contracts/rest/manager-menu.contract'
import type { ApiError } from '@/services/api/base-api'
import {
  menuApi,
  useCreateManagerCategoryMutation,
  useCreateManagerExtraMutation,
  useCreateManagerMenuItemMutation,
  useDeleteManagerCategoryMutation,
  useDeleteManagerExtraMutation,
  useDeleteManagerMenuItemImageMutation,
  useDeleteManagerMenuItemMutation,
  useReorderManagerCategoriesMutation,
  useUpdateManagerCategoryMutation,
  useUpdateManagerExtraMutation,
  useUpdateManagerMenuItemAvailabilityMutation,
  useUpdateManagerMenuItemMutation,
  useUploadManagerMenuItemImageMutation,
} from '@/services/api/menu-api'
import { deriveMenuItemImageLabel } from '@/lib/upload'
import { useAppDispatch } from '@/store/store'

import type {
  MenuPublishState,
  MenuWorkspaceCategoryDraft,
  MenuWorkspaceCategorySummary,
  MenuWorkspaceExtraDraft,
  MenuWorkspaceExtraSummary,
  MenuWorkspaceItem,
  MenuWorkspaceItemDraft,
} from '../../../components/manager/menu/menu-types'

export type WorkspaceNotice = {
  tone: 'destructive' | 'success' | 'warning'
  title: string
  description: string
} | null

type LocalCategoryState = {
  description: string
  isActive: boolean
}

type LocalExtraState = {
  isAvailable: boolean
}

const categoryKey = (categoryId: string) => `category:${categoryId}`
const itemKey = (itemId: string) => `item:${itemId}`
const extraKey = (extraId: string) => `extra:${extraId}`

const unsupportedFieldWarning =
  'Category descriptions, category guest visibility, and extra guest visibility remain local because the current menu-service contract does not expose those fields yet.'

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

const clampSortOrder = (sortOrder: number, total: number) => Math.min(Math.max(sortOrder, 1), total)

const moveCategoryToSortOrder = (
  categories: ReadonlyArray<MenuWorkspaceCategorySummary>,
  categoryId: string,
  sortOrder: number,
) => {
  const orderedIds = [...categories]
    .sort((leftValue, rightValue) => leftValue.sortOrder - rightValue.sortOrder)
    .map((category) => category.id)
  const currentIndex = orderedIds.indexOf(categoryId)
  if (currentIndex === -1) {
    return orderedIds
  }
  orderedIds.splice(currentIndex, 1)
  orderedIds.splice(clampSortOrder(sortOrder, orderedIds.length + 1) - 1, 0, categoryId)
  return orderedIds
}

const insertCategoryAtSortOrder = (
  categories: ReadonlyArray<MenuWorkspaceCategorySummary>,
  categoryId: string,
  sortOrder: number,
) => {
  const orderedIds = [...categories]
    .sort((leftValue, rightValue) => leftValue.sortOrder - rightValue.sortOrder)
    .map((category) => category.id)
  orderedIds.splice(clampSortOrder(sortOrder, orderedIds.length + 1) - 1, 0, categoryId)
  return orderedIds
}

const removeRecordKey = <TValue>(record: Record<string, TValue>, key: string) => {
  const nextValue = { ...record }
  delete nextValue[key]
  return nextValue
}

const hasCategoryLocalOnlyChanges = (
  draft: MenuWorkspaceCategoryDraft,
  current: MenuWorkspaceCategorySummary | null,
) => {
  if (!current) {
    return draft.description.trim().length > 0 || !draft.isActive
  }
  return draft.description !== current.description || draft.isActive !== current.isActive
}

const hasExtraLocalOnlyChanges = (
  draft: MenuWorkspaceExtraDraft,
  current: MenuWorkspaceExtraSummary | null,
) => !current || draft.isAvailable !== current.isAvailable

const isDeleteReceipt = (value: unknown): value is DeleteManagerEntityReceipt =>
  isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'

export function useManagerMenuWorkspace() {
  const dispatch = useAppDispatch()
  const [notice, setNotice] = useState<WorkspaceNotice>(null)
  const [data, setData] = useState<ManagerMenuWorkspaceResponse | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [isFetching, setIsFetching] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [publishStateByEntity, setPublishStateByEntity] = useState<
    Record<string, MenuPublishState>
  >({})
  const [localCategoryStateById, setLocalCategoryStateById] = useState<
    Record<string, LocalCategoryState>
  >({})
  const [localExtraStateById, setLocalExtraStateById] = useState<Record<string, LocalExtraState>>(
    {},
  )
  const hasLoadedWorkspaceRef = useRef(false)

  const [createCategory, createCategoryState] = useCreateManagerCategoryMutation()
  const [updateCategory, updateCategoryState] = useUpdateManagerCategoryMutation()
  const [deleteCategory, deleteCategoryState] = useDeleteManagerCategoryMutation()
  const [reorderCategories, reorderCategoriesState] = useReorderManagerCategoriesMutation()
  const [createItem, createItemState] = useCreateManagerMenuItemMutation()
  const [updateItem, updateItemState] = useUpdateManagerMenuItemMutation()
  const [deleteItem, deleteItemState] = useDeleteManagerMenuItemMutation()
  const [toggleItemAvailability, toggleItemAvailabilityState] =
    useUpdateManagerMenuItemAvailabilityMutation()
  const [uploadItemImage, uploadItemImageState] = useUploadManagerMenuItemImageMutation()
  const [deleteItemImage, deleteItemImageState] = useDeleteManagerMenuItemImageMutation()
  const [createExtra, createExtraState] = useCreateManagerExtraMutation()
  const [updateExtra, updateExtraState] = useUpdateManagerExtraMutation()
  const [deleteExtra, deleteExtraState] = useDeleteManagerExtraMutation()

  const categories = useMemo<ReadonlyArray<MenuWorkspaceCategorySummary>>(
    () =>
      (data?.categories ?? []).map((category) => ({
        ...category,
        description: localCategoryStateById[category.id]?.description ?? '',
        isActive: localCategoryStateById[category.id]?.isActive ?? true,
        publishState: publishStateByEntity[categoryKey(category.id)] ?? 'published',
      })),
    [data?.categories, localCategoryStateById, publishStateByEntity],
  )

  const extras = useMemo<ReadonlyArray<MenuWorkspaceExtraSummary>>(
    () =>
      (data?.extras ?? []).map((extra) => ({
        id: extra.id,
        name: extra.name,
        price: extra.price,
        linkedItemCount: extra.linkedItemsCount,
        isAvailable: localExtraStateById[extra.id]?.isAvailable ?? true,
        publishState: publishStateByEntity[extraKey(extra.id)] ?? 'published',
      })),
    [data?.extras, localExtraStateById, publishStateByEntity],
  )

  const items = useMemo<ReadonlyArray<MenuWorkspaceItem>>(
    () =>
      (data?.items ?? []).map((item) => ({
        id: item.id,
        categoryId: item.categoryId,
        description: item.description,
        hasImage: Boolean(item.imageUrl),
        imageLabel: item.imageUrl
          ? deriveMenuItemImageLabel(item.imageUrl, `${item.name} image`)
          : 'No image',
        imageUrl: item.imageUrl,
        isAvailable: item.isAvailable,
        linkedExtraIds: item.extras.map((extra) => extra.id),
        name: item.name,
        price: item.price,
        publishState: publishStateByEntity[itemKey(item.id)] ?? 'published',
      })),
    [data?.items, publishStateByEntity],
  )

  const mutationInFlight =
    createCategoryState.isLoading ||
    updateCategoryState.isLoading ||
    deleteCategoryState.isLoading ||
    reorderCategoriesState.isLoading ||
    createItemState.isLoading ||
    updateItemState.isLoading ||
    deleteItemState.isLoading ||
    toggleItemAvailabilityState.isLoading ||
    uploadItemImageState.isLoading ||
    deleteItemImageState.isLoading ||
    createExtraState.isLoading ||
    updateExtraState.isLoading ||
    deleteExtraState.isLoading

  const errorMessage = useMemo(() => {
    if (!error) {
      return null
    }
    return toApiErrorMessage(error, 'The manager menu workspace could not be loaded.')
  }, [error])

  const reloadWorkspace = useCallback(
    async (forceRefetch = false) => {
      if (!hasLoadedWorkspaceRef.current) {
        setIsLoading(true)
      }
      setIsFetching(true)

      const request = dispatch(
        menuApi.endpoints.managerMenuWorkspace.initiate(undefined, {
          forceRefetch,
          subscribe: false,
        }),
      )

      try {
        const workspace = await request.unwrap()
        hasLoadedWorkspaceRef.current = true
        setData(workspace)
        setError(null)
        return { data: workspace } as const
      } catch (loadError) {
        setError(loadError as ApiError)
        return { error: loadError as ApiError } as const
      } finally {
        setIsLoading(false)
        setIsFetching(false)
        request.unsubscribe()
      }
    },
    [dispatch],
  )

  useEffect(() => {
    void reloadWorkspace(true)
  }, [reloadWorkspace])

  const upsertCategoryLocalState = useCallback(
    (categoryId: string, draft: MenuWorkspaceCategoryDraft) => {
      setLocalCategoryStateById((currentValue) => ({
        ...currentValue,
        [categoryId]: { description: draft.description, isActive: draft.isActive },
      }))
    },
    [],
  )

  const upsertExtraLocalState = useCallback((extraId: string, draft: MenuWorkspaceExtraDraft) => {
    setLocalExtraStateById((currentValue) => ({
      ...currentValue,
      [extraId]: { isAvailable: draft.isAvailable },
    }))
  }, [])

  const markPublishState = useCallback((entityKey: string, state: MenuPublishState) => {
    setPublishStateByEntity((currentValue) => ({ ...currentValue, [entityKey]: state }))
  }, [])

  const clearEntityState = useCallback(
    (entityKey: string, entityId: string, type: 'category' | 'extra') => {
      setPublishStateByEntity((currentValue) => removeRecordKey(currentValue, entityKey))
      if (type === 'category') {
        setLocalCategoryStateById((currentValue) => removeRecordKey(currentValue, entityId))
        return
      }
      setLocalExtraStateById((currentValue) => removeRecordKey(currentValue, entityId))
    },
    [],
  )

  const refreshWorkspace = useCallback(async () => {
    const result = await reloadWorkspace(true)
    if ('error' in result) {
      setNotice({
        tone: 'destructive',
        title: 'Workspace refresh failed',
        description: toApiErrorMessage(
          result.error,
          'The menu workspace could not be refreshed from the backend.',
        ),
      })
      return
    }
    setPublishStateByEntity({})
    setNotice({
      tone: 'success',
      title: 'Workspace refreshed',
      description:
        'The manager menu workspace has been refreshed from menu-service and local publish markers were cleared.',
    })
  }, [reloadWorkspace])

  const saveCategory = useCallback(
    async (
      draft: MenuWorkspaceCategoryDraft,
      currentCategory: MenuWorkspaceCategorySummary | null,
    ) => {
      try {
        if (currentCategory) {
          await updateCategory({
            categoryId: currentCategory.id,
            body: { name: draft.name, sortOrder: draft.sortOrder },
          }).unwrap()
          if (draft.sortOrder !== currentCategory.sortOrder) {
            await reorderCategories({
              categoryIds: moveCategoryToSortOrder(categories, currentCategory.id, draft.sortOrder),
            }).unwrap()
          }
          upsertCategoryLocalState(currentCategory.id, draft)
          markPublishState(categoryKey(currentCategory.id), 'queued')
          await reloadWorkspace(true)
          setNotice({
            tone: hasCategoryLocalOnlyChanges(draft, currentCategory) ? 'warning' : 'success',
            title: hasCategoryLocalOnlyChanges(draft, currentCategory)
              ? 'Category saved with local-only fields'
              : 'Category updated',
            description: hasCategoryLocalOnlyChanges(draft, currentCategory)
              ? `${draft.name} was saved to menu-service. ${unsupportedFieldWarning}`
              : `${draft.name} was updated and marked as awaiting publish refresh.`,
          })
          return
        }

        const createdCategory = await createCategory({
          name: draft.name,
          sortOrder: draft.sortOrder,
        }).unwrap()
        if (draft.sortOrder !== categories.length + 1) {
          await reorderCategories({
            categoryIds: insertCategoryAtSortOrder(categories, createdCategory.id, draft.sortOrder),
          }).unwrap()
        }
        upsertCategoryLocalState(createdCategory.id, draft)
        markPublishState(categoryKey(createdCategory.id), 'draft')
        await reloadWorkspace(true)
        setNotice({
          tone: hasCategoryLocalOnlyChanges(draft, null) ? 'warning' : 'success',
          title: hasCategoryLocalOnlyChanges(draft, null)
            ? 'Category created with local-only fields'
            : 'Category created',
          description: hasCategoryLocalOnlyChanges(draft, null)
            ? `${draft.name} was created in menu-service. ${unsupportedFieldWarning}`
            : `${draft.name} was created and marked as draft until you run a refresh.`,
        })
      } catch (saveError) {
        setNotice({
          tone: 'destructive',
          title: 'Category save failed',
          description: toApiErrorMessage(saveError, 'The category could not be saved.'),
        })
      }
    },
    [
      categories,
      createCategory,
      markPublishState,
      reloadWorkspace,
      reorderCategories,
      updateCategory,
      upsertCategoryLocalState,
    ],
  )

  const removeCategory = useCallback(
    async (category: MenuWorkspaceCategorySummary) => {
      try {
        await deleteCategory({ categoryId: category.id }).unwrap()
        clearEntityState(categoryKey(category.id), category.id, 'category')
        await reloadWorkspace(true)
        setNotice({
          tone: 'warning',
          title: 'Category deleted',
          description: `${category.name} was removed from menu-service and customer-facing menu caches were invalidated.`,
        })
      } catch (deleteError) {
        setNotice({
          tone: 'destructive',
          title: 'Category delete failed',
          description: toApiErrorMessage(deleteError, 'The category could not be deleted.'),
        })
      }
    },
    [clearEntityState, deleteCategory, reloadWorkspace],
  )

  const saveItem = useCallback(
    async (draft: MenuWorkspaceItemDraft, currentItem: MenuWorkspaceItem | null) => {
      try {
        const itemResponse = currentItem
          ? await updateItem({
              itemId: currentItem.id,
              body: {
                categoryId: draft.categoryId,
                description: draft.description,
                extraIds: draft.linkedExtraIds,
                name: draft.name,
                price: draft.price,
              },
            }).unwrap()
          : await createItem({
              categoryId: draft.categoryId,
              description: draft.description,
              extraIds: draft.linkedExtraIds,
              name: draft.name,
              price: draft.price,
            }).unwrap()

        const followUpOperations: Array<Promise<unknown>> = []
        const currentAvailability = currentItem?.isAvailable ?? true

        if (draft.isAvailable !== currentAvailability) {
          followUpOperations.push(
            toggleItemAvailability({
              itemId: itemResponse.id,
              body: { isAvailable: draft.isAvailable },
            }).unwrap(),
          )
        }
        if (draft.image.kind === 'upload') {
          followUpOperations.push(
            uploadItemImage({ itemId: itemResponse.id, file: draft.image.file }).unwrap(),
          )
        }
        if (draft.image.kind === 'remove' && currentItem?.hasImage) {
          followUpOperations.push(deleteItemImage({ itemId: itemResponse.id }).unwrap())
        }

        const followUpResults = await Promise.allSettled(followUpOperations)
        const followUpFailure = followUpResults.find(
          (result): result is PromiseRejectedResult => result.status === 'rejected',
        )

        markPublishState(itemKey(itemResponse.id), currentItem ? 'queued' : 'draft')
        await reloadWorkspace(true)

        if (followUpFailure) {
          setNotice({
            tone: 'warning',
            title: currentItem
              ? 'Item saved with follow-up warnings'
              : 'Item created with follow-up warnings',
            description: `${draft.name} was saved, but a follow-up action did not complete: ${toApiErrorMessage(followUpFailure.reason, 'image or availability update failed')}.`,
          })
          return
        }

        setNotice({
          tone: 'success',
          title: currentItem ? 'Item updated' : 'Item created',
          description: currentItem
            ? `${draft.name} was updated and marked as awaiting publish refresh.`
            : `${draft.name} was created and marked as draft until you refresh the workspace.`,
        })
      } catch (saveError) {
        setNotice({
          tone: 'destructive',
          title: 'Item save failed',
          description: toApiErrorMessage(saveError, 'The item could not be saved.'),
        })
      }
    },
    [
      createItem,
      deleteItemImage,
      markPublishState,
      reloadWorkspace,
      toggleItemAvailability,
      updateItem,
      uploadItemImage,
    ],
  )

  const removeItem = useCallback(
    async (item: MenuWorkspaceItem) => {
      try {
        const deleted = await deleteItem({ itemId: item.id }).unwrap()
        setPublishStateByEntity((currentValue) => removeRecordKey(currentValue, itemKey(item.id)))
        await reloadWorkspace(true)
        setNotice({
          tone: 'warning',
          title: 'Item deleted',
          description: `${isDeleteReceipt(deleted) ? deleted.name : item.name} was deleted from menu-service and menu caches were invalidated.`,
        })
      } catch (deleteError) {
        setNotice({
          tone: 'destructive',
          title: 'Item delete failed',
          description: toApiErrorMessage(deleteError, 'The item could not be deleted.'),
        })
      }
    },
    [deleteItem, reloadWorkspace],
  )

  const setItemAvailability = useCallback(
    async (item: MenuWorkspaceItem, nextValue: boolean) => {
      try {
        await toggleItemAvailability({ itemId: item.id, body: { isAvailable: nextValue } }).unwrap()
        markPublishState(itemKey(item.id), 'queued')
        await reloadWorkspace(true)
        setNotice({
          tone: 'success',
          title: 'Availability updated',
          description: `${item.name} is now ${nextValue ? 'available' : 'held from ordering'} and marked as awaiting publish refresh.`,
        })
      } catch (toggleError) {
        setNotice({
          tone: 'destructive',
          title: 'Availability update failed',
          description: toApiErrorMessage(
            toggleError,
            'The item availability could not be updated.',
          ),
        })
      }
    },
    [markPublishState, reloadWorkspace, toggleItemAvailability],
  )

  const saveExtra = useCallback(
    async (draft: MenuWorkspaceExtraDraft, currentExtra: MenuWorkspaceExtraSummary | null) => {
      try {
        const response = currentExtra
          ? await updateExtra({
              extraId: currentExtra.id,
              body: { name: draft.name, price: draft.price },
            }).unwrap()
          : await createExtra({ name: draft.name, price: draft.price }).unwrap()

        upsertExtraLocalState(response.id, draft)
        markPublishState(extraKey(response.id), currentExtra ? 'queued' : 'draft')
        await reloadWorkspace(true)
        setNotice({
          tone: hasExtraLocalOnlyChanges(draft, currentExtra) ? 'warning' : 'success',
          title: hasExtraLocalOnlyChanges(draft, currentExtra)
            ? currentExtra
              ? 'Extra saved with local-only visibility'
              : 'Extra created with local-only visibility'
            : currentExtra
              ? 'Extra updated'
              : 'Extra created',
          description: hasExtraLocalOnlyChanges(draft, currentExtra)
            ? `${draft.name} was saved to menu-service. ${unsupportedFieldWarning}`
            : currentExtra
              ? `${draft.name} was updated and marked as awaiting publish refresh.`
              : `${draft.name} was created and marked as draft until you refresh the workspace.`,
        })
      } catch (saveError) {
        setNotice({
          tone: 'destructive',
          title: 'Extra save failed',
          description: toApiErrorMessage(saveError, 'The extra could not be saved.'),
        })
      }
    },
    [createExtra, markPublishState, reloadWorkspace, updateExtra, upsertExtraLocalState],
  )

  const removeExtra = useCallback(
    async (extra: MenuWorkspaceExtraSummary) => {
      try {
        const deleted = await deleteExtra({ extraId: extra.id }).unwrap()
        clearEntityState(extraKey(extra.id), extra.id, 'extra')
        await reloadWorkspace(true)
        setNotice({
          tone: 'warning',
          title: 'Extra deleted',
          description: `${isDeleteReceipt(deleted) ? deleted.name : extra.name} was deleted from menu-service and related menu caches were invalidated.`,
        })
      } catch (deleteError) {
        setNotice({
          tone: 'destructive',
          title: 'Extra delete failed',
          description: toApiErrorMessage(deleteError, 'The extra could not be deleted.'),
        })
      }
    },
    [clearEntityState, deleteExtra, reloadWorkspace],
  )

  return {
    categories,
    contractWarnings: [unsupportedFieldWarning],
    errorMessage,
    extras,
    isFetching,
    isLoading,
    isMutating: mutationInFlight,
    items,
    menuName: data?.name ?? 'Menu',
    notice,
    refreshWorkspace,
    removeCategory,
    removeExtra,
    removeItem,
    saveCategory,
    saveExtra,
    saveItem,
    setItemAvailability,
    setNotice,
    updatedAt: data?.updatedAt ?? null,
  }
}
