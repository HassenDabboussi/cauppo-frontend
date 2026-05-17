import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MenuItemDialog } from '@/components/manager/menu/menu-item-dialog'
import { MenuItemRow } from '@/components/manager/menu/menu-item-row'
import type {
  MenuWorkspaceCategorySummary,
  MenuWorkspaceExtraSummary,
  MenuWorkspaceItem,
} from '@/components/manager/menu/menu-types'

const categories: ReadonlyArray<MenuWorkspaceCategorySummary> = [
  {
    id: 'category-small-plates',
    name: 'Small plates',
    description: '',
    isActive: true,
    sortOrder: 1,
    itemCount: 3,
    publishState: 'published',
  },
]

const extras: ReadonlyArray<MenuWorkspaceExtraSummary> = [
  {
    id: 'extra-whipped-feta',
    name: 'Whipped feta',
    price: 1.5,
    linkedItemCount: 2,
    isAvailable: true,
    publishState: 'published',
  },
  {
    id: 'extra-zaatar-fries',
    name: 'Zaatar fries',
    price: 2.25,
    linkedItemCount: 1,
    isAvailable: true,
    publishState: 'published',
  },
]

const item: MenuWorkspaceItem = {
  id: 'item-labneh-board',
  categoryId: 'category-small-plates',
  name: 'Labneh board',
  description: 'Served with herbs and grilled bread.',
  price: 13.5,
  isAvailable: true,
  hasImage: true,
  imageLabel: 'labneh-board.webp',
  imageUrl: 'https://cdn.cauppo.test/menu/labneh-board.webp',
  linkedExtraIds: ['extra-whipped-feta', 'extra-zaatar-fries'],
  publishState: 'published',
}

afterEach(() => {
  cleanup()
})

describe('manager menu item data rendering', () => {
  it('renders category and extra display names in the item editor instead of raw foreign keys', () => {
    render(
      <MenuItemDialog
        categories={categories}
        defaultCategoryId='category-small-plates'
        extras={extras}
        item={item}
        mode='edit'
        onDelete={null}
        onOpenChange={vi.fn()}
        onSave={vi.fn()}
        open
      />,
    )

    expect(screen.getByRole('combobox')).toHaveTextContent('Small plates')
    expect(screen.getByText('Whipped feta')).toBeInTheDocument()
    expect(screen.getByText('Zaatar fries')).toBeInTheDocument()
    expect(screen.queryByText('category-small-plates')).not.toBeInTheDocument()
    expect(screen.queryByText('extra-whipped-feta')).not.toBeInTheDocument()
    expect(screen.queryByText('extra-zaatar-fries')).not.toBeInTheDocument()
  })

  it('shows friendly fallback copy instead of raw linked ids when related records can no longer be resolved', () => {
    render(
      <MenuItemRow
        categoryName='Unknown category'
        extraNames={[]}
        item={{
          ...item,
          categoryId: 'category-orphaned',
          linkedExtraIds: ['extra-orphaned'],
        }}
        onDelete={vi.fn()}
        onEdit={vi.fn()}
        onToggleAvailability={vi.fn()}
      />,
    )

    expect(screen.getByText('Unknown category')).toBeInTheDocument()
    expect(screen.getByText(/no extras linked/i)).toBeInTheDocument()
    expect(screen.queryByText('category-orphaned')).not.toBeInTheDocument()
    expect(screen.queryByText('extra-orphaned')).not.toBeInTheDocument()
  })
})
