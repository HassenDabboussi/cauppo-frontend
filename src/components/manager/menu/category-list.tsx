import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import { CategoryRow } from './category-row'
import type { MenuWorkspaceCategorySummary } from './menu-types'

type CategoryListProps = {
  categories: ReadonlyArray<MenuWorkspaceCategorySummary>
  selectedCategoryId: string
  totalItemCount: number
  onSelectCategory: (categoryId: string) => void
  onAddCategory: () => void
  onEditCategory: (categoryId: string) => void
  onDeleteCategory: (categoryId: string) => void
}

export function CategoryList({
  categories,
  selectedCategoryId,
  totalItemCount,
  onSelectCategory,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
}: CategoryListProps) {
  return (
    <div className='rounded-3xl border border-neutral-200 bg-surface p-4 shadow-sm'>
      <div className='flex items-start justify-between gap-3 border-b border-neutral-200 pb-4'>
        <div>
          <p className='text-sm font-semibold text-neutral-dark'>Categories</p>
          <p className='mt-1 text-xs leading-relaxed text-neutral-500'>
            Category names and ordering now sync through the menu adapters. Visibility and
            description cues stay explicit locally until the backend exposes those fields.
          </p>
        </div>
        <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
          Live sync
        </Badge>
      </div>

      <div className='mt-4 space-y-2'>
        <button
          className={
            selectedCategoryId === 'all'
              ? 'flex w-full items-center justify-between rounded-2xl border border-primary/30 bg-primary/10 px-3 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'
              : 'flex w-full items-center justify-between rounded-2xl border border-transparent bg-background px-3 py-3 text-left transition-colors duration-150 hover:border-neutral-200 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'
          }
          onClick={() => onSelectCategory('all')}
          type='button'
        >
          <div>
            <p className='text-sm font-semibold text-neutral-dark'>All items</p>
            <p className='text-xs text-neutral-500'>View the full menu workspace.</p>
          </div>
          <span className='rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600'>
            {totalItemCount}
          </span>
        </button>

        {categories.map((category) => (
          <CategoryRow
            category={category}
            isSelected={selectedCategoryId === category.id}
            key={category.id}
            onDelete={onDeleteCategory}
            onEdit={onEditCategory}
            onSelect={onSelectCategory}
          />
        ))}
      </div>

      <Button
        className='mt-4 w-full justify-center'
        onClick={onAddCategory}
        type='button'
        variant='outline'
      >
        Add category
      </Button>
    </div>
  )
}
