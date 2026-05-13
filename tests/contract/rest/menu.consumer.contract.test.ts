import type {
  GetMenuItemSuccessResponse,
  GetMenuSearchSuccessResponse,
  GetMenuSuccessResponse,
  GetTableContextWithActiveSessionSuccessResponse,
  MenuErrorResponse,
} from '@/contracts/rest/menu.contract'
import { describe, expect, it } from 'vitest'

const tableContextWithActiveSession = {
  table: {
    id: '660e8400-e29b-41d4-a716-446655440001',
    number: 'Table 5',
    restaurantId: '770e8400-e29b-41d4-a716-446655440002',
  },
  restaurant: {
    id: '770e8400-e29b-41d4-a716-446655440002',
    name: 'Spizzala',
    logoImageUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
    address: '123 Main Street, Tunis, Tunisia',
    phone: '+216 71 123 456',
    serviceMode: 'WAITER',
  },
  menuId: '880e8400-e29b-41d4-a716-446655440003',
  activeSession: {
    id: 'ts-001',
    status: 'ACTIVE',
    participantCount: 3,
    organizerName: 'Ahmed Ben Salem',
    joinOptions: ['SHARED_ORDER', 'BROWSE_ONLY'],
  },
} satisfies GetTableContextWithActiveSessionSuccessResponse

const menuSuccess = {
  id: '880e8400-e29b-41d4-a716-446655440003',
  name: 'Main Menu',
  restaurantId: '770e8400-e29b-41d4-a716-446655440002',
  restaurantName: 'Spizzala',
  categories: [
    {
      id: 'cat-001',
      name: 'Appetizers',
      sortOrder: 1,
      items: [
        {
          id: 'item-001',
          name: 'Bruschetta',
          description: 'Toasted bread with fresh tomatoes and basil',
          price: 8.5,
          promotionalPrice: null,
          hasPromotion: false,
          promotion: null,
          imageUrl: 'https://cdn.cauppo.app/items/bruschetta.jpg',
          isAvailable: true,
          extras: [
            {
              id: 'extra-001',
              name: 'Extra Cheese',
              price: 1.5,
            },
          ],
        },
        {
          id: 'item-002',
          name: 'Caprese Salad',
          description: 'Fresh mozzarella, tomatoes, and basil',
          price: 10,
          promotionalPrice: 8,
          hasPromotion: true,
          promotion: {
            id: 'promo-001',
            name: 'Summer Special',
            discountType: 'PERCENTAGE',
            discountValue: 20,
            scope: 'ITEM',
          },
          imageUrl: 'https://cdn.cauppo.app/items/caprese.jpg',
          isAvailable: true,
          extras: [],
        },
      ],
    },
  ],
  updatedAt: '2025-11-20T14:30:00Z',
} satisfies GetMenuSuccessResponse

const menuItemSuccess = {
  id: 'item-001',
  name: 'Bruschetta',
  description:
    'Toasted bread with fresh tomatoes, basil, and olive oil. Served with balsamic glaze.',
  price: 8.5,
  promotionalPrice: null,
  hasPromotion: false,
  promotion: null,
  imageUrl: 'https://cdn.cauppo.app/items/bruschetta.jpg',
  isAvailable: true,
  categoryId: 'cat-001',
  categoryName: 'Appetizers',
  extras: [
    {
      id: 'extra-001',
      name: 'Extra Cheese',
      price: 1.5,
    },
  ],
} satisfies GetMenuItemSuccessResponse

const menuSearchSuccess = {
  query: 'pizza',
  results: [
    {
      id: 'item-003',
      name: 'Margherita Pizza',
      description: 'Classic pizza with tomato sauce, mozzarella, and fresh basil',
      price: 12,
      imageUrl: 'https://cdn.cauppo.app/items/margherita.jpg',
      isAvailable: true,
      categoryId: 'cat-002',
      categoryName: 'Main Courses',
    },
  ],
  total: 1,
} satisfies GetMenuSearchSuccessResponse

const forbiddenError = {
  error: {
    code: 'FORBIDDEN',
    message: 'Forbidden',
  },
  traceId: 'trace-menu-403-001',
  timestamp: '2026-03-31T10:00:00Z',
  path: '/v1/menus/880e8400-e29b-41d4-a716-446655440003',
} satisfies MenuErrorResponse

const notFoundError = {
  error: {
    code: 'MENU_NOT_FOUND',
    message: 'Menu does not exist',
  },
  traceId: 'trace-menu-404-001',
  timestamp: '2026-03-31T10:01:00Z',
  path: '/v1/menus/does-not-exist',
} satisfies MenuErrorResponse

const expectCanonicalErrorEnvelope = (
  fixture: MenuErrorResponse,
  expectedCode: string,
  expectedPath: string,
) => {
  expect(fixture).toMatchObject({
    error: {
      code: expectedCode,
      message: expect.any(String),
    },
    traceId: expect.any(String),
    timestamp: expect.any(String),
    path: expectedPath,
  })
}

describe('GET /v1/tables/{tableId}/context', () => {
  it('preserves activeSession joinOptions, restaurant logoImageUrl, and table number', () => {
    expect(tableContextWithActiveSession).toMatchObject({
      table: {
        number: 'Table 5',
      },
      restaurant: {
        logoImageUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
      },
      activeSession: {
        joinOptions: ['SHARED_ORDER', 'BROWSE_ONLY'],
      },
    })
  })
})

describe('GET /v1/menus/{menuId}', () => {
  it('accepts categories with nested items arrays', () => {
    expect(menuSuccess).toMatchObject({
      id: expect.any(String),
      categories: [
        {
          id: expect.any(String),
          name: 'Appetizers',
          items: [
            {
              id: expect.any(String),
              name: 'Bruschetta',
            },
            {
              id: 'item-002',
              promotion: {
                scope: 'ITEM',
              },
            },
          ],
        },
      ],
    })
    expect(menuSuccess.categories).toHaveLength(1)
  })
})

describe('GET /v1/menus/{menuId}/items/{itemId}', () => {
  it('accepts the item detail payload shape', () => {
    expect(menuItemSuccess).toMatchObject({
      id: expect.any(String),
      categoryId: expect.any(String),
      categoryName: 'Appetizers',
      extras: [
        {
          id: expect.any(String),
          name: 'Extra Cheese',
        },
      ],
    })
  })
})

describe('GET /v1/menus/{menuId}/search', () => {
  it('accepts the menu search success payload', () => {
    expect(menuSearchSuccess).toMatchObject({
      query: 'pizza',
      total: 1,
      results: [
        {
          id: expect.any(String),
          name: 'Margherita Pizza',
          categoryName: 'Main Courses',
        },
      ],
    })
  })
})

describe('menu error envelopes', () => {
  it('accepts forbidden payloads in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(
      forbiddenError,
      'FORBIDDEN',
      '/v1/menus/880e8400-e29b-41d4-a716-446655440003',
    )
  })

  it('accepts not-found payloads in the canonical error envelope', () => {
    expectCanonicalErrorEnvelope(notFoundError, 'MENU_NOT_FOUND', '/v1/menus/does-not-exist')
  })
})
