import type {
  CreateTableSessionRequest,
  CreateTableSessionSuccessResponse,
  GetMenuItemRequest,
  GetMenuItemSuccessResponse,
  GetMenuRequest,
  GetMenuSearchRequest,
  GetMenuSearchSuccessResponse,
  GetMenuSuccessResponse,
  GetTableContextRequest,
  GetTableContextSuccessResponse,
  GetTableSessionRequest,
  GetTableSessionSuccessResponse,
  JoinTableSessionRequest,
  JoinTableSessionSuccessResponse,
  LeaveTableSessionRequest,
  LeaveTableSessionSuccessResponse,
} from '../../../contracts/rest/menu.contract'
import type {
  CustomerSharedCartAddLineRequest,
  CustomerSharedCartMutationResponse,
  CustomerSharedCartResponse,
  CustomerSharedCartUpdateLineRequest,
} from '../../../contracts/rest/customer-cart.contract'
import type {
  UpdateCustomerSessionReadinessRequest,
  UpdateCustomerSessionReadinessSuccessResponse,
} from '../../../contracts/rest/customer-session.contract'
import { baseApi } from '@/services/api/base-api'

type CreateTableSessionArgs = CreateTableSessionRequest['body']
type GetMenuItemArgs = GetMenuItemRequest['params']
type GetMenuSearchArgs = GetMenuSearchRequest['params'] & GetMenuSearchRequest['query']
type JoinTableSessionArgs = JoinTableSessionRequest['params'] &
  JoinTableSessionRequest['body'] & {
    tableId: string
  }
type LeaveTableSessionArgs = LeaveTableSessionRequest['params'] & {
  tableId?: string
}
type GetSharedCartArgs = CustomerSharedCartAddLineRequest['params'] & {
  tableId?: string
}
type AddSharedCartLineArgs = CustomerSharedCartAddLineRequest['params'] &
  CustomerSharedCartAddLineRequest['body'] & {
    tableId?: string
  }
type UpdateSharedCartLineArgs = CustomerSharedCartUpdateLineRequest['params'] &
  CustomerSharedCartUpdateLineRequest['body'] & {
    tableId?: string
  }
type DeleteSharedCartLineArgs = CustomerSharedCartUpdateLineRequest['params'] & {
  tableId?: string
}
type UpdateTableSessionReadinessArgs = UpdateCustomerSessionReadinessRequest['params'] &
  UpdateCustomerSessionReadinessRequest['body'] & {
    tableId?: string
  }

const tableSessionTags = (tableSessionId: string, tableId?: string) => [
  { type: 'Table' as const, id: `session:${tableSessionId}` },
  ...(tableId ? [{ type: 'Table' as const, id: tableId }] : []),
]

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
        ...(result?.placedOrder
          ? [{ type: 'CustomerOrders' as const, id: result.placedOrder.id }]
          : []),
      ],
    }),
    createTableSession: builder.mutation<CreateTableSessionSuccessResponse, CreateTableSessionArgs>(
      {
        query: (body) => ({
          body,
          method: 'POST',
          url: '/v1/customer/table-sessions',
        }),
        invalidatesTags: (result, _error, { tableId }) => [
          { type: 'Table', id: tableId },
          ...(result ? [{ type: 'Table' as const, id: `session:${result.tableSession.id}` }] : []),
        ],
      },
    ),
    joinTableSession: builder.mutation<JoinTableSessionSuccessResponse, JoinTableSessionArgs>({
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
        ...(result ? [{ type: 'Table' as const, id: `session:${result.tableSession.id}` }] : []),
      ],
    }),
    leaveTableSession: builder.mutation<LeaveTableSessionSuccessResponse, LeaveTableSessionArgs>({
      query: ({ tableSessionId }) => ({
        method: 'POST',
        url: `/v1/customer/table-sessions/${tableSessionId}/leave`,
      }),
      invalidatesTags: (result, _error, { tableId, tableSessionId }) => [
        { type: 'Table', id: `session:${tableSessionId}` },
        ...(tableId ? [{ type: 'Table' as const, id: tableId }] : []),
        ...(result ? [{ type: 'Table' as const, id: `session:${result.tableSessionId}` }] : []),
      ],
    }),
    getSharedCart: builder.query<CustomerSharedCartResponse, GetSharedCartArgs>({
      query: ({ tableSessionId }) =>
        `/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      providesTags: (_result, _error, { tableId, tableSessionId }) =>
        tableSessionTags(tableSessionId, tableId),
    }),
    addSharedCartLine: builder.mutation<CustomerSharedCartMutationResponse, AddSharedCartLineArgs>({
      query: ({ tableId: _tableId, tableSessionId, ...body }) => ({
        body,
        method: 'POST',
        url: `/v1/customer/table-sessions/${tableSessionId}/shared-cart`,
      }),
      invalidatesTags: (_result, _error, { tableId, tableSessionId }) =>
        tableSessionTags(tableSessionId, tableId),
    }),
    updateSharedCartLine: builder.mutation<
      CustomerSharedCartMutationResponse,
      UpdateSharedCartLineArgs
    >({
      query: ({ lineId, tableId: _tableId, tableSessionId, ...body }) => ({
        body,
        method: 'PATCH',
        url: `/v1/customer/table-sessions/${tableSessionId}/shared-cart/lines/${lineId}`,
      }),
      invalidatesTags: (_result, _error, { tableId, tableSessionId }) =>
        tableSessionTags(tableSessionId, tableId),
    }),
    deleteSharedCartLine: builder.mutation<
      CustomerSharedCartMutationResponse,
      DeleteSharedCartLineArgs
    >({
      query: ({ lineId, tableSessionId }) => ({
        method: 'DELETE',
        url: `/v1/customer/table-sessions/${tableSessionId}/shared-cart/lines/${lineId}`,
      }),
      invalidatesTags: (_result, _error, { tableId, tableSessionId }) =>
        tableSessionTags(tableSessionId, tableId),
    }),
    updateTableSessionReadiness: builder.mutation<
      UpdateCustomerSessionReadinessSuccessResponse,
      UpdateTableSessionReadinessArgs
    >({
      query: ({ ready, tableId: _tableId, tableSessionId }) => ({
        body: { ready },
        method: 'POST',
        url: `/v1/customer/table-sessions/${tableSessionId}/readiness`,
      }),
      invalidatesTags: (result, _error, { tableId, tableSessionId }) => [
        { type: 'Table', id: `session:${tableSessionId}` },
        ...(tableId ? [{ type: 'Table' as const, id: tableId }] : []),
        ...(result?.placedOrder
          ? [{ type: 'CustomerOrders' as const, id: result.placedOrder.id }]
          : []),
      ],
    }),
    getMenu: builder.query<GetMenuSuccessResponse, GetMenuRequest['params']>({
      query: ({ menuId }) => `/v1/menus/${menuId}`,
      providesTags: (_result, _error, { menuId }) => [{ type: 'Menu', id: menuId }],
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
  useAddSharedCartLineMutation,
  useCreateTableSessionMutation,
  useDeleteSharedCartLineMutation,
  useGetSharedCartQuery,
  useGetMenuItemQuery,
  useGetMenuQuery,
  useGetTableSessionQuery,
  useGetTableContextQuery,
  useLazyGetMenuQuery,
  useLazyGetTableContextQuery,
  useJoinTableSessionMutation,
  useLeaveTableSessionMutation,
  useSearchMenuQuery,
  useUpdateSharedCartLineMutation,
  useUpdateTableSessionReadinessMutation,
} = tableApi
