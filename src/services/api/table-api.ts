import type {
  CreateTableSessionRequest,
  CreateTableSessionSuccessResponse,
  GetTableSessionRequest,
  GetTableSessionSuccessResponse,
  GetMenuItemRequest,
  GetMenuItemSuccessResponse,
  GetMenuRequest,
  GetMenuSearchRequest,
  GetMenuSearchSuccessResponse,
  GetMenuSuccessResponse,
  GetTableContextRequest,
  GetTableContextSuccessResponse,
  JoinTableSessionRequest,
  JoinTableSessionSuccessResponse,
} from '@/contracts/rest/menu.contract'
import { baseApi } from '@/services/api/base-api'

type CreateTableSessionArgs = CreateTableSessionRequest['body']
type GetMenuItemArgs = GetMenuItemRequest['params']
type GetMenuSearchArgs = GetMenuSearchRequest['params'] &
  GetMenuSearchRequest['query']
type JoinTableSessionArgs = JoinTableSessionRequest['params'] &
  JoinTableSessionRequest['body'] & {
    tableId: string
  }

export const tableApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTableContext: builder.query<
      GetTableContextSuccessResponse,
      GetTableContextRequest['params']
    >({
      query: ({ tableId }) => `/v1/tables/${tableId}/context`,
      providesTags: (result, _error, { tableId }) => [
        { type: 'Table', id: tableId },
        ...(result?.activeSession
          ? [{ type: 'Table' as const, id: `session:${result.activeSession.id}` }]
          : []),
      ],
    }),
    getTableSession: builder.query<
      GetTableSessionSuccessResponse,
      GetTableSessionRequest['params']
    >({
      query: ({ tableSessionId }) => `/v1/customer/table-sessions/${tableSessionId}`,
      providesTags: (result, _error, { tableSessionId }) => [
        { type: 'Table', id: `session:${tableSessionId}` },
        ...(result ? [{ type: 'Table' as const, id: result.tableSession.tableId }] : []),
      ],
    }),
    createTableSession: builder.mutation<
      CreateTableSessionSuccessResponse,
      CreateTableSessionArgs
    >({
      query: (body) => ({
        body,
        method: 'POST',
        url: '/v1/customer/table-sessions',
      }),
      invalidatesTags: (result, _error, { tableId }) => [
        { type: 'Table', id: tableId },
        ...(result
          ? [{ type: 'Table' as const, id: `session:${result.tableSession.id}` }]
          : []),
      ],
    }),
    joinTableSession: builder.mutation<
      JoinTableSessionSuccessResponse,
      JoinTableSessionArgs
    >({
      query: ({ participationMode, tableId: _tableId, tableSessionId }) => ({
        body: {
          participationMode,
        },
        method: 'POST',
        url: `/v1/customer/table-sessions/${tableSessionId}/participants`,
      }),
      invalidatesTags: (result, _error, { tableId, tableSessionId }) => [
        { type: 'Table', id: tableId },
        { type: 'Table', id: `session:${tableSessionId}` },
        ...(result
          ? [{ type: 'Table' as const, id: `session:${result.tableSession.id}` }]
          : []),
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
  useCreateTableSessionMutation,
  useGetMenuItemQuery,
  useGetMenuQuery,
  useGetTableSessionQuery,
  useGetTableContextQuery,
  useJoinTableSessionMutation,
  useSearchMenuQuery,
} = tableApi