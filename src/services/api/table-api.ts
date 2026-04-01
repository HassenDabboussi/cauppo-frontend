import type {
  GetMenuItemRequest,
  GetMenuItemSuccessResponse,
  GetMenuRequest,
  GetMenuSearchRequest,
  GetMenuSearchSuccessResponse,
  GetMenuSuccessResponse,
  GetTableContextRequest,
  GetTableContextSuccessResponse,
} from '@/contracts/rest/menu.contract'
import { baseApi } from '@/services/api/base-api'

type GetMenuItemArgs = GetMenuItemRequest['params']
type GetMenuSearchArgs = GetMenuSearchRequest['params'] &
  GetMenuSearchRequest['query']

export const tableApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTableContext: builder.query<
      GetTableContextSuccessResponse,
      GetTableContextRequest['params']
    >({
      query: ({ tableId }) => `/v1/tables/${tableId}/context`,
      providesTags: (_result, _error, { tableId }) => [
        { type: 'Table', id: tableId },
      ],
    }),
    getMenu: builder.query<GetMenuSuccessResponse, GetMenuRequest['params']>({
      query: ({ menuId }) => `/v1/menus/${menuId}`,
      providesTags: (_result, _error, { menuId }) => [
        { type: 'Menu', id: menuId },
      ],
    }),
    getMenuItem: builder.query<GetMenuItemSuccessResponse, GetMenuItemArgs>({
      query: ({ itemId, menuId }) => `/v1/menus/${menuId}/items/${itemId}`,
      providesTags: (_result, _error, { itemId, menuId }) => [
        { type: 'Menu', id: menuId },
        { type: 'Menu', id: `${menuId}:${itemId}` },
      ],
    }),
    searchMenu: builder.query<GetMenuSearchSuccessResponse, GetMenuSearchArgs>({
      query: ({ available, category, menuId, q }) => ({
        url: `/v1/menus/${menuId}/search`,
        params: {
          q,
          category,
          available,
        },
      }),
      providesTags: (_result, _error, { menuId }) => [
        { type: 'Menu', id: menuId },
        { type: 'Menu', id: `${menuId}:search` },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetMenuItemQuery,
  useGetMenuQuery,
  useGetTableContextQuery,
  useSearchMenuQuery,
} = tableApi