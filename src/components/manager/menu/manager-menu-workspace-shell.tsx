import { Plus, RefreshCcw, Search, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'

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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  type WorkspaceNotice,
  useManagerMenuWorkspace,
} from '@/features/manager/menu/use-manager-menu-workspace'
import { formatCurrency } from '@/lib/currency'

import { CategoryDialog } from './category-dialog'
import { CategoryList } from './category-list'
import { ExtraDialog } from './extra-dialog'
import { ExtraRow } from './extra-row'
import { MenuItemDialog } from './menu-item-dialog'
import type {
  MenuWorkspaceCategorySummary,
  MenuWorkspaceExtraSummary,
  MenuWorkspaceTab,
} from './menu-types'

type EditorState =
  | { type: 'category'; mode: 'create' }
  | { type: 'category'; mode: 'edit'; categoryId: string }
  | { type: 'item'; mode: 'create' }
  | { type: 'item'; mode: 'edit'; itemId: string }
  | { type: 'extra'; mode: 'create' }
  | { type: 'extra'; mode: 'edit'; extraId: string }
  | null

type DeleteDialogState =
  | { type: 'category'; categoryId: string }
  | { type: 'item'; itemId: string }
  | { type: 'extra'; extraId: string }
  | null

function getNoticeClassName(tone: NonNullable<WorkspaceNotice>['tone']) {
  switch (tone) {
    case 'success':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800'
    case 'warning':
      return 'border-amber-200 bg-amber-50 text-amber-900'
    default:
      return undefined
  }
}

export function ManagerMenuWorkspaceShell() {
  const [activeTab, setActiveTab] = useState<MenuWorkspaceTab>('items')
  const [searchValue, setSearchValue] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all')
  const [editorState, setEditorState] = useState<EditorState>(null)
  const [deleteDialogState, setDeleteDialogState] = useState<DeleteDialogState>(null)
  const {
    categories,
    contractWarnings,
    errorMessage,
    extras,
    isFetching,
    isLoading,
    isMutating,
    items,
    menuName,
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
    updatedAt,
  } = useManagerMenuWorkspace()

  const normalizedSearch = searchValue.trim().toLowerCase()

  const categorySummaries = useMemo<ReadonlyArray<MenuWorkspaceCategorySummary>>(
    () =>
      [...categories].sort((leftValue, rightValue) => leftValue.sortOrder - rightValue.sortOrder),
    [categories],
  )

  const extraSummaries = useMemo<ReadonlyArray<MenuWorkspaceExtraSummary>>(() => extras, [extras])

  const selectedCategory =
    categorySummaries.find((category) => category.id === selectedCategoryId) ?? null

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        const matchesCategory =
          selectedCategoryId === 'all' || item.categoryId === selectedCategoryId
        const matchesSearch =
          normalizedSearch.length === 0 ||
          `${item.name} ${item.description}`.toLowerCase().includes(normalizedSearch)

        return matchesCategory && matchesSearch
      }),
    [items, normalizedSearch, selectedCategoryId],
  )

  const filteredExtras = useMemo(
    () =>
      extraSummaries.filter((extra) =>
        normalizedSearch.length === 0 ? true : extra.name.toLowerCase().includes(normalizedSearch),
      ),
    [extraSummaries, normalizedSearch],
  )

  const publishSummary = useMemo(() => {
    const allStates = [...categories, ...items, ...extras].map((entry) => entry.publishState)

    return {
      draftCount: allStates.filter((state) => state === 'draft').length,
      queuedCount: allStates.filter((state) => state === 'queued').length,
      publishedCount: allStates.filter((state) => state === 'published').length,
    }
  }, [categories, extras, items])

  const activeCategoryRecord =
    editorState?.type === 'category' && editorState.mode === 'edit'
      ? (categorySummaries.find((category) => category.id === editorState.categoryId) ?? null)
      : null
  const activeItemRecord =
    editorState?.type === 'item' && editorState.mode === 'edit'
      ? (items.find((item) => item.id === editorState.itemId) ?? null)
      : null
  const activeExtraRecord =
    editorState?.type === 'extra' && editorState.mode === 'edit'
      ? (extraSummaries.find((extra) => extra.id === editorState.extraId) ?? null)
      : null
  const activeDeleteCategory =
    deleteDialogState?.type === 'category'
      ? (categorySummaries.find((category) => category.id === deleteDialogState.categoryId) ?? null)
      : null
  const activeDeleteItem =
    deleteDialogState?.type === 'item'
      ? (items.find((item) => item.id === deleteDialogState.itemId) ?? null)
      : null
  const activeDeleteExtra =
    deleteDialogState?.type === 'extra'
      ? (extraSummaries.find((extra) => extra.id === deleteDialogState.extraId) ?? null)
      : null

  const defaultCategoryId =
    selectedCategoryId !== 'all'
      ? selectedCategoryId
      : (categorySummaries.find((category) => category.isActive)?.id ??
        categorySummaries[0]?.id ??
        '')

  const closeEditor = () => {
    setEditorState(null)
  }

  return (
    <div className='space-y-6'>
      <section className='space-y-4 rounded-3xl border border-neutral-200 bg-surface p-6 shadow-sm'>
        <div className='flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between'>
          <div className='space-y-2'>
            <div className='flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-neutral-500'>
              <span className='rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-primary'>
                Menu workspace
              </span>
              <span className='rounded-full border border-neutral-200 bg-background px-2.5 py-1 text-neutral-600'>
                {isFetching ? 'Refreshing' : 'Backend-backed'}
              </span>
              {isMutating ? (
                <span className='rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-900'>
                  Saving
                </span>
              ) : null}
            </div>
            <div>
              <h1 className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                {menuName}
              </h1>
              <p className='mt-2 max-w-3xl text-sm leading-relaxed text-neutral-600'>
                Manager menu operations stay live-backed while unsupported fields remain explicit
                instead of silently persisting.
              </p>
              {updatedAt ? (
                <p className='mt-2 text-xs text-neutral-500'>
                  Workspace snapshot updated {new Date(updatedAt).toLocaleString()}.
                </p>
              ) : null}
            </div>
          </div>

          <div className='flex flex-col gap-3 sm:flex-row'>
            <button
              className='inline-flex items-center gap-2 rounded-2xl border border-neutral-200 bg-background px-4 py-2 text-sm font-medium text-neutral-dark'
              disabled={isFetching}
              onClick={() => void refreshWorkspace()}
              type='button'
            >
              <RefreshCcw className='h-4 w-4' />
              Refresh cache
            </button>
            <button
              className='inline-flex items-center gap-2 rounded-2xl border border-neutral-200 bg-background px-4 py-2 text-sm font-medium text-neutral-dark'
              onClick={() => setEditorState({ type: 'category', mode: 'create' })}
              type='button'
            >
              <Plus className='h-4 w-4' />
              Add category
            </button>
            <button
              className='inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-medium text-white'
              onClick={() => setEditorState({ type: 'item', mode: 'create' })}
              type='button'
            >
              <Plus className='h-4 w-4' />
              Add item
            </button>
          </div>
        </div>

        <div className='grid gap-4 lg:grid-cols-3'>
          <div className='rounded-2xl border border-neutral-200 bg-background px-4 py-3'>
            <p className='text-xs font-medium uppercase tracking-[0.14em] text-neutral-500'>
              Draft-only
            </p>
            <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
              {publishSummary.draftCount}
            </p>
          </div>
          <div className='rounded-2xl border border-neutral-200 bg-background px-4 py-3'>
            <p className='text-xs font-medium uppercase tracking-[0.14em] text-neutral-500'>
              Queued changes
            </p>
            <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
              {publishSummary.queuedCount}
            </p>
          </div>
          <div className='rounded-2xl border border-neutral-200 bg-background px-4 py-3'>
            <p className='text-xs font-medium uppercase tracking-[0.14em] text-neutral-500'>
              Published baseline
            </p>
            <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
              {publishSummary.publishedCount}
            </p>
          </div>
        </div>

        {contractWarnings.map((warning) => (
          <div
            className='rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900'
            key={warning}
          >
            {warning}
          </div>
        ))}

        {errorMessage ? (
          <div className='rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700'>
            {errorMessage}
          </div>
        ) : null}

        {notice ? (
          <div
            className={`rounded-2xl px-4 py-3 text-sm ${getNoticeClassName(notice.tone) ?? 'border border-neutral-200 bg-background text-neutral-dark'}`}
          >
            <p className='font-semibold'>{notice.title}</p>
            <p className='mt-1'>{notice.description}</p>
          </div>
        ) : null}
      </section>

      <section className='space-y-4'>
        <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
          <div aria-label='Menu workspace sections' className='flex flex-wrap gap-2' role='tablist'>
            <button
              aria-selected={activeTab === 'items'}
              className={`rounded-2xl px-4 py-2 text-sm font-medium ${activeTab === 'items' ? 'bg-primary text-white' : 'border border-neutral-200 bg-background text-neutral-dark'}`}
              onClick={() => setActiveTab('items')}
              role='tab'
              type='button'
            >
              Menu items
            </button>
            <button
              aria-selected={activeTab === 'extras'}
              className={`rounded-2xl px-4 py-2 text-sm font-medium ${activeTab === 'extras' ? 'bg-primary text-white' : 'border border-neutral-200 bg-background text-neutral-dark'}`}
              onClick={() => setActiveTab('extras')}
              role='tab'
              type='button'
            >
              Extras
            </button>
          </div>

          <label className='relative block min-w-0 lg:w-80'>
            <Search className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
            <input
              className='h-11 w-full rounded-2xl border border-neutral-200 bg-surface pl-9 pr-3 text-sm text-neutral-dark'
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder={activeTab === 'items' ? 'Search menu items' : 'Search extras'}
              value={searchValue}
            />
          </label>
        </div>

        {activeTab === 'items' ? (
          <div className='grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]'>
            <aside className='space-y-3 rounded-3xl border border-neutral-200 bg-surface p-4 shadow-sm'>
              <div className='flex items-start justify-between gap-3 border-b border-neutral-200 pb-4'>
                <div>
                  <p className='text-sm font-semibold text-neutral-dark'>Categories</p>
                  <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
                    Keep categories explicit while menu-service owns ordering and counts.
                  </p>
                </div>
                <span className='rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary'>
                  Live sync
                </span>
              </div>

              <button
                className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left ${selectedCategoryId === 'all' ? 'border border-primary/30 bg-primary/10' : 'border border-transparent bg-background'}`}
                onClick={() => setSelectedCategoryId('all')}
                type='button'
              >
                <span>
                  <span className='block text-sm font-semibold text-neutral-dark'>All items</span>
                  <span className='text-xs text-neutral-500'>View the full menu workspace.</span>
                </span>
                <span className='rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600'>
                  {items.length}
                </span>
              </button>

              {categorySummaries.map((category) => (
                <div
                  className={`rounded-2xl border px-3 py-3 ${selectedCategoryId === category.id ? 'border-primary/30 bg-primary/10' : 'border-transparent bg-background'}`}
                  key={category.id}
                >
                  <div className='flex items-start gap-3'>
                    <button
                      className='min-w-0 flex-1 text-left'
                      onClick={() => setSelectedCategoryId(category.id)}
                      type='button'
                    >
                      <p className='truncate text-sm font-semibold text-neutral-dark'>
                        {category.name}
                      </p>
                      <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
                        {category.description}
                      </p>
                    </button>
                    <div className='flex items-center gap-2'>
                      <button
                        aria-label={`Edit ${category.name}`}
                        className='rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-dark'
                        onClick={() =>
                          setEditorState({
                            type: 'category',
                            mode: 'edit',
                            categoryId: category.id,
                          })
                        }
                        type='button'
                      >
                        Edit
                      </button>
                      <button
                        aria-label={`Delete ${category.name}`}
                        className='rounded-xl px-3 py-2 text-sm text-red-700'
                        onClick={() =>
                          setDeleteDialogState({ type: 'category', categoryId: category.id })
                        }
                        type='button'
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <button
                className='w-full rounded-2xl border border-neutral-200 bg-background px-4 py-2 text-sm font-medium text-neutral-dark'
                onClick={() => setEditorState({ type: 'category', mode: 'create' })}
                type='button'
              >
                Add category
              </button>
            </aside>

            <section className='space-y-4'>
              <div className='rounded-3xl border border-neutral-200 bg-surface p-4 shadow-sm'>
                <p className='text-sm font-semibold text-neutral-dark'>
                  {selectedCategory ? selectedCategory.name : 'All categories'}
                </p>
                <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
                  {selectedCategory
                    ? `${selectedCategory.itemCount} item${selectedCategory.itemCount === 1 ? '' : 's'} currently sit in this category.`
                    : 'Browse the full item set while keeping category-specific empty states explicit.'}
                </p>
              </div>

              <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
                <div className='rounded-3xl border border-dashed border-neutral-300 bg-background p-5'>
                  <p className='text-lg font-semibold text-neutral-dark'>Add a new item</p>
                  <p className='mt-2 text-sm leading-relaxed text-neutral-500'>
                    Open the editor and keep new items in an explicit draft state until refresh.
                  </p>
                  <button
                    className='mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-medium text-white'
                    onClick={() => setEditorState({ type: 'item', mode: 'create' })}
                    type='button'
                  >
                    <Plus className='h-4 w-4' />
                    Create item
                  </button>
                </div>

                {filteredItems.map((item) => {
                  const categoryName =
                    categorySummaries.find((category) => category.id === item.categoryId)?.name ??
                    'Unknown category'
                  const extraNames = extraSummaries
                    .filter((extra) => item.linkedExtraIds.includes(extra.id))
                    .map((extra) => extra.name)
                    .join(', ')

                  return (
                    <article
                      className='space-y-4 rounded-3xl border border-neutral-200 bg-surface p-5 shadow-sm'
                      key={item.id}
                    >
                      <div className='flex items-start justify-between gap-3'>
                        <div>
                          <div className='flex flex-wrap items-center gap-2'>
                            <h2 className='text-lg font-semibold text-neutral-dark'>{item.name}</h2>
                            <span className='rounded-full border border-neutral-200 bg-background px-2.5 py-1 text-xs font-medium text-neutral-600'>
                              {item.publishState === 'queued' ? 'Queued' : item.publishState}
                            </span>
                          </div>
                          <p className='mt-1 text-sm text-neutral-500'>{categoryName}</p>
                          <p className='mt-1 text-sm font-medium text-neutral-dark'>
                            {formatCurrency(item.price)}
                          </p>
                          <p className='mt-1 text-sm leading-relaxed text-neutral-500'>
                            {item.description}
                          </p>
                          <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
                            {extraNames.length > 0 ? `Extras: ${extraNames}` : 'No extras linked.'}
                          </p>
                        </div>
                        <div className='flex items-center gap-2'>
                          <button
                            aria-label={`Edit ${item.name}`}
                            className='rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-dark'
                            onClick={() =>
                              setEditorState({ type: 'item', mode: 'edit', itemId: item.id })
                            }
                            type='button'
                          >
                            Edit
                          </button>
                          <button
                            aria-label={`Delete ${item.name}`}
                            className='rounded-xl px-3 py-2 text-sm text-red-700'
                            onClick={() => setDeleteDialogState({ type: 'item', itemId: item.id })}
                            type='button'
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <label className='flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-background px-3 py-3'>
                        <span>
                          <span className='block text-sm font-medium text-neutral-dark'>
                            Availability
                          </span>
                          <span className='text-xs text-neutral-500'>
                            Unavailable items remain visible with a held-from-ordering state.
                          </span>
                        </span>
                        <span className='flex items-center gap-2 text-sm text-neutral-dark'>
                          <input
                            checked={item.isAvailable}
                            onChange={(event) => {
                              const targetItem = items.find((entry) => entry.id === item.id)

                              if (!targetItem) {
                                return
                              }

                              void setItemAvailability(targetItem, event.target.checked)
                            }}
                            type='checkbox'
                          />
                          <span>{item.isAvailable ? 'Available' : 'Unavailable'}</span>
                        </span>
                      </label>
                    </article>
                  )
                })}
              </div>

              {filteredItems.length === 0 ? (
                <div className='rounded-3xl border border-dashed border-neutral-300 bg-background p-6 text-center'>
                  <p className='text-lg font-semibold text-neutral-dark'>
                    {normalizedSearch.length > 0
                      ? `No items match "${searchValue}"`
                      : selectedCategory
                        ? `No items in ${selectedCategory.name}`
                        : isLoading
                          ? 'Loading menu items'
                          : 'No menu items yet'}
                  </p>
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {activeTab === 'extras' ? (
          <section className='space-y-4 rounded-3xl border border-neutral-200 bg-surface p-5 shadow-sm'>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <div>
                <h2 className='text-xl font-semibold text-neutral-dark'>Extras</h2>
                <p className='mt-1 text-sm leading-relaxed text-neutral-500'>
                  Linked item counts stay visible so destructive actions never hide dependencies.
                </p>
              </div>
              <button
                className='inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-medium text-white'
                onClick={() => setEditorState({ type: 'extra', mode: 'create' })}
                type='button'
              >
                <Plus className='h-4 w-4' />
                Add extra
              </button>
            </div>

            <div className='overflow-hidden rounded-2xl border border-neutral-200'>
              <table className='min-w-full border-collapse'>
                <thead className='bg-background text-left text-sm text-neutral-500'>
                  <tr>
                    <th className='px-4 py-3 font-medium'>Name</th>
                    <th className='px-4 py-3 font-medium'>Price</th>
                    <th className='px-4 py-3 font-medium'>Linked items</th>
                    <th className='px-4 py-3 font-medium'>Publish state</th>
                    <th className='px-4 py-3 text-right font-medium'>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExtras.map((extra) => (
                    <tr className='border-t border-neutral-200' key={extra.id}>
                      <td className='px-4 py-3 text-sm font-medium text-neutral-dark'>
                        {extra.name}
                      </td>
                      <td className='px-4 py-3 text-sm text-neutral-dark'>
                        {formatCurrency(extra.price)}
                      </td>
                      <td className='px-4 py-3 text-sm text-neutral-500'>
                        {extra.linkedItemCount}
                      </td>
                      <td className='px-4 py-3 text-sm text-neutral-500'>
                        {extra.publishState === 'queued' ? 'Queued' : extra.publishState}
                      </td>
                      <td className='px-4 py-3 text-right'>
                        <div className='flex justify-end gap-2'>
                          <button
                            aria-label={`Edit ${extra.name}`}
                            className='rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-dark'
                            onClick={() =>
                              setEditorState({ type: 'extra', mode: 'edit', extraId: extra.id })
                            }
                            type='button'
                          >
                            Edit
                          </button>
                          <button
                            aria-label={`Delete ${extra.name}`}
                            className='rounded-xl px-3 py-2 text-sm text-red-700'
                            onClick={() =>
                              setDeleteDialogState({ type: 'extra', extraId: extra.id })
                            }
                            type='button'
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredExtras.length === 0 ? (
                <div className='px-4 py-10 text-center text-sm text-neutral-500'>
                  {isLoading
                    ? 'Loading extras from menu-service.'
                    : 'No extras match the current filter.'}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
      </section>

      {editorState?.type === 'category' ? (
        <CategoryDialog
          category={activeCategoryRecord}
          mode={editorState.mode}
          onDelete={
            activeCategoryRecord
              ? () => {
                  void removeCategory(activeCategoryRecord)
                  closeEditor()
                  if (selectedCategoryId === activeCategoryRecord.id) {
                    setSelectedCategoryId('all')
                  }
                }
              : null
          }
          onOpenChange={(open) => {
            if (!open) {
              closeEditor()
            }
          }}
          onSave={(draft) => {
            void saveCategory(draft, editorState.mode === 'edit' ? activeCategoryRecord : null)
            closeEditor()
          }}
          open
        />
      ) : null}

      {editorState?.type === 'item' ? (
        <MenuItemDialog
          categories={categorySummaries}
          defaultCategoryId={defaultCategoryId}
          extras={extraSummaries}
          item={activeItemRecord}
          mode={editorState.mode}
          onDelete={
            activeItemRecord
              ? () => {
                  void removeItem(activeItemRecord)
                  closeEditor()
                }
              : null
          }
          onOpenChange={(open) => {
            if (!open) {
              closeEditor()
            }
          }}
          onSave={(draft) => {
            void saveItem(draft, editorState.mode === 'edit' ? activeItemRecord : null)
            closeEditor()
          }}
          open
        />
      ) : null}

      {editorState?.type === 'extra' ? (
        <ExtraDialog
          extra={activeExtraRecord}
          mode={editorState.mode}
          onDelete={
            activeExtraRecord
              ? () => {
                  void removeExtra(activeExtraRecord)
                  closeEditor()
                }
              : null
          }
          onOpenChange={(open) => {
            if (!open) {
              closeEditor()
            }
          }}
          onSave={(draft) => {
            void saveExtra(draft, editorState.mode === 'edit' ? activeExtraRecord : null)
            closeEditor()
          }}
          open
        />
      ) : null}

      {deleteDialogState !== null ? (
        <AlertDialog
          onOpenChange={(open) => {
            if (!open) {
              setDeleteDialogState(null)
            }
          }}
          open
        >
          {activeDeleteCategory ? (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {activeDeleteCategory.itemCount > 0
                    ? 'Category still has linked items'
                    : `Delete ${activeDeleteCategory.name}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {activeDeleteCategory.itemCount > 0
                    ? `${activeDeleteCategory.name} still contains ${activeDeleteCategory.itemCount} linked item${activeDeleteCategory.itemCount === 1 ? '' : 's'}. Move or delete those items first so the menu structure stays explicit for managers and guests.`
                    : 'This removes the category from menu-service, invalidates cached menu reads, and keeps the delete explicit in the manager workspace.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {activeDeleteCategory.itemCount > 0 ? 'Close' : 'Keep category'}
                </AlertDialogCancel>
                {activeDeleteCategory.itemCount === 0 ? (
                  <AlertDialogAction
                    onClick={() => {
                      void removeCategory(activeDeleteCategory)
                      if (selectedCategoryId === activeDeleteCategory.id) {
                        setSelectedCategoryId('all')
                      }
                      setDeleteDialogState(null)
                    }}
                  >
                    Delete category
                  </AlertDialogAction>
                ) : null}
              </AlertDialogFooter>
            </AlertDialogContent>
          ) : null}

          {activeDeleteItem ? (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {activeDeleteItem.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This deletes the item from menu-service and invalidates cached menu reads so the
                  manager workspace stays in sync.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep item</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    void removeItem(activeDeleteItem)
                    setDeleteDialogState(null)
                  }}
                >
                  Delete item
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          ) : null}

          {activeDeleteExtra ? (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {activeDeleteExtra.linkedItemCount > 0
                    ? 'Extra still has linked items'
                    : `Delete ${activeDeleteExtra.name}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {activeDeleteExtra.linkedItemCount > 0
                    ? 'The manager shell keeps this dependency explicit. Remove the links from affected menu items first.'
                    : 'This deletes the extra from menu-service and invalidates cached menu reads so dependent screens refresh cleanly.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {activeDeleteExtra.linkedItemCount > 0 ? 'Close' : 'Keep extra'}
                </AlertDialogCancel>
                {activeDeleteExtra.linkedItemCount === 0 ? (
                  <AlertDialogAction
                    onClick={() => {
                      void removeExtra(activeDeleteExtra)
                      setDeleteDialogState(null)
                    }}
                  >
                    Delete extra
                  </AlertDialogAction>
                ) : null}
              </AlertDialogFooter>
            </AlertDialogContent>
          ) : null}
        </AlertDialog>
      ) : null}
    </div>
  )
}
