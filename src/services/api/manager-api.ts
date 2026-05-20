import {
  MANAGER_RESTAURANT_ENDPOINTS,
  type ManagerRestaurantOpeningHours,
  type ManagerRestaurantOpeningHoursDay,
  type ManagerRestaurantRecord,
  type ManagerRestaurantServiceModeAuditActor,
  type ManagerRestaurantServiceModeState,
  type ManagerServiceMode,
  type UpdateManagerRestaurantBody,
  type UpdateManagerRestaurantServiceModeBody,
} from '../../../contracts/rest/manager-settings.contract'
import {
  MANAGER_STAFF_ENDPOINTS,
  type ManagerStaffCancelInvitationResponse,
  type ManagerStaffCreateInvitationBody,
  type ManagerStaffDeleteResponse,
  type ManagerStaffInvitationLifecycle,
  type ManagerStaffInvitationReceipt,
  type ManagerStaffInvitationStatus,
  type ManagerStaffListQuery,
  type ManagerStaffListResponse,
  type ManagerStaffMember,
  type ManagerStaffResendInvitationBody,
  type ManagerStaffResendInvitationReceipt,
  type ManagerStaffRole,
  type ManagerStaffStatus,
  type ManagerStaffStatusUpdateBody,
  type ManagerStaffStatusUpdateResponse,
  type ManagerStaffUpdateBody,
  type ManagerStaffUpdateResponse,
} from '../../../contracts/rest/manager-staff.contract'
import { baseApi } from '@/services/api/base-api'

const managerStaffListRootTag = {
  type: 'ManagerStaff' as const,
  id: 'LIST',
}

const managerSettingsRootTag = {
  type: 'ManagerSettings' as const,
  id: 'CURRENT',
}

const managerStaffRoles = [
  'WAITER',
  'CHEF',
  'CASHIER',
] as const satisfies ReadonlyArray<ManagerStaffRole>
const managerStaffInvitationStatuses = [
  'PENDING',
  'EXPIRED',
  'CANCELLED',
  'DECLINED',
] as const satisfies ReadonlyArray<ManagerStaffInvitationStatus>
const managerStaffStatuses = [
  'ACTIVE',
  'INACTIVE',
  'PENDING',
] as const satisfies ReadonlyArray<ManagerStaffStatus>
const managerServiceModes = [
  'WAITER',
  'SELF_SERVICE',
] as const satisfies ReadonlyArray<ManagerServiceMode>

type ManagerRestaurantWireResponse = Partial<ManagerRestaurantRecord> & {
  opening_hours?: unknown
  logo_image_url?: string | null
  is_active?: boolean
}

type ManagerRestaurantServiceModeAuditActorWireResponse =
  Partial<ManagerRestaurantServiceModeAuditActor> & {
    role_label?: string | null
  }

type ManagerRestaurantServiceModeWireResponse = Partial<ManagerRestaurantServiceModeState> & {
  restaurant_id?: string
  restaurant_name?: string
  service_mode?: unknown
  last_changed_at?: string | null
  last_changed_by?: ManagerRestaurantServiceModeAuditActorWireResponse | null
  previous_mode?: unknown
  changedAt?: string
  changedBy?: ManagerRestaurantServiceModeAuditActorWireResponse | null
  previousMode?: unknown
}

type ManagerStaffPagination = ManagerStaffListResponse['pagination']
type ManagerStaffSummary = ManagerStaffListResponse['summary']

type ManagerStaffInvitationWireItem = Partial<ManagerStaffInvitationLifecycle> & {
  invitationId?: string
  id?: string
}

type ManagerStaffWireItem = Partial<ManagerStaffMember> & {
  employmentType?: ManagerStaffMember['employmentType']
  invitation?: ManagerStaffInvitationWireItem | null
}

type ManagerStaffListWireResponse = Partial<ManagerStaffListResponse> & {
  staff?: ReadonlyArray<ManagerStaffWireItem>
  invitations?: ReadonlyArray<ManagerStaffInvitationWireItem>
  pagination?: Partial<ManagerStaffPagination>
  summary?: Partial<ManagerStaffSummary>
}

type ManagerStaffCancelInvitationWireResponse = Partial<ManagerStaffCancelInvitationResponse> & {
  invitationId?: string
  id?: string
}

type ManagerStaffMutationWireResponse = Partial<ManagerStaffUpdateResponse>
type ManagerStaffDeleteWireResponse = Partial<ManagerStaffDeleteResponse>

const emptyPagination: ManagerStaffPagination = {
  total: 0,
  page: 1,
  limit: 100,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
}

const emptySummary: ManagerStaffSummary = {
  totalActive: 0,
  totalInactive: 0,
  totalPending: 0,
  waitersCount: 0,
  chefsCount: 0,
  cashiersCount: 0,
  pendingInvitations: 0,
  expiredInvitations: 0,
  cancelledInvitations: 0,
  declinedInvitations: 0,
}

const isManagerStaffRole = (value: unknown): value is ManagerStaffRole =>
  typeof value === 'string' && managerStaffRoles.includes(value as ManagerStaffRole)

const isManagerStaffInvitationStatus = (value: unknown): value is ManagerStaffInvitationStatus =>
  typeof value === 'string' &&
  managerStaffInvitationStatuses.includes(value as ManagerStaffInvitationStatus)

const isManagerStaffStatus = (value: unknown): value is ManagerStaffStatus =>
  typeof value === 'string' && managerStaffStatuses.includes(value as ManagerStaffStatus)

const isManagerServiceMode = (value: unknown): value is ManagerServiceMode =>
  typeof value === 'string' && managerServiceModes.includes(value as ManagerServiceMode)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const normalizeRestaurantOpeningHoursDay = (
  value: unknown,
): ManagerRestaurantOpeningHoursDay | null => {
  if (!isRecord(value) || typeof value.open !== 'string' || typeof value.close !== 'string') {
    return null
  }

  return {
    open: value.open,
    close: value.close,
  }
}

const normalizeRestaurantOpeningHours = (value: unknown): ManagerRestaurantOpeningHours | null => {
  if (!isRecord(value)) {
    return null
  }

  const nextValue: ManagerRestaurantOpeningHours = {}

  for (const dayKey of [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ] as const) {
    const dayValue = normalizeRestaurantOpeningHoursDay(value[dayKey])

    if (dayValue) {
      nextValue[dayKey] = dayValue
    }
  }

  return Object.keys(nextValue).length > 0 ? nextValue : null
}

const normalizeServiceModeAuditActor = (
  actor: ManagerRestaurantServiceModeAuditActorWireResponse | null | undefined,
): ManagerRestaurantServiceModeAuditActor | null => {
  if (!actor || typeof actor.name !== 'string') {
    return null
  }

  return {
    id: typeof actor.id === 'string' ? actor.id : '',
    name: actor.name,
    roleLabel:
      typeof actor.roleLabel === 'string'
        ? actor.roleLabel
        : typeof actor.role_label === 'string'
          ? actor.role_label
          : null,
  }
}

const normalizeManagerRestaurantRecord = (
  response: ManagerRestaurantWireResponse,
): ManagerRestaurantRecord => ({
  id: typeof response.id === 'string' ? response.id : '',
  name: typeof response.name === 'string' ? response.name : '',
  address: typeof response.address === 'string' ? response.address : null,
  phone: typeof response.phone === 'string' ? response.phone : null,
  description: typeof response.description === 'string' ? response.description : null,
  logoImageUrl:
    typeof response.logoImageUrl === 'string'
      ? response.logoImageUrl
      : typeof response.logo_image_url === 'string'
        ? response.logo_image_url
        : null,
  openingHours: normalizeRestaurantOpeningHours(response.openingHours ?? response.opening_hours),
  tablesCount: typeof response.tablesCount === 'number' ? response.tablesCount : undefined,
  createdAt: typeof response.createdAt === 'string' ? response.createdAt : undefined,
  updatedAt: typeof response.updatedAt === 'string' ? response.updatedAt : undefined,
  isActive:
    typeof response.isActive === 'boolean'
      ? response.isActive
      : typeof response.is_active === 'boolean'
        ? response.is_active
        : true,
})

const normalizeManagerRestaurantServiceMode = (
  response: ManagerRestaurantServiceModeWireResponse,
): ManagerRestaurantServiceModeState => {
  const serviceMode = isManagerServiceMode(response.serviceMode)
    ? response.serviceMode
    : isManagerServiceMode(response.service_mode)
      ? response.service_mode
      : 'WAITER'
  const previousMode = isManagerServiceMode(response.previousMode)
    ? response.previousMode
    : isManagerServiceMode(response.previous_mode)
      ? response.previous_mode
      : null

  return {
    restaurantId:
      typeof response.restaurantId === 'string'
        ? response.restaurantId
        : typeof response.restaurant_id === 'string'
          ? response.restaurant_id
          : '',
    restaurantName:
      typeof response.restaurantName === 'string'
        ? response.restaurantName
        : typeof response.restaurant_name === 'string'
          ? response.restaurant_name
          : '',
    serviceMode,
    lastChangedAt:
      typeof response.lastChangedAt === 'string'
        ? response.lastChangedAt
        : typeof response.last_changed_at === 'string'
          ? response.last_changed_at
          : typeof response.changedAt === 'string'
            ? response.changedAt
            : null,
    lastChangedBy: normalizeServiceModeAuditActor(
      response.lastChangedBy ?? response.last_changed_by ?? response.changedBy,
    ),
    previousMode,
    rationale: typeof response.rationale === 'string' ? response.rationale : null,
    summary: typeof response.summary === 'string' ? response.summary : null,
    traceId: typeof response.traceId === 'string' ? response.traceId : null,
  }
}

const serializeManagerStaffListQuery = (query?: ManagerStaffListQuery) => {
  if (!query) {
    return 'default'
  }

  const entries = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '' && value !== 'all')
    .sort(([left], [right]) => left.localeCompare(right))

  if (entries.length === 0) {
    return 'default'
  }

  return entries.map(([key, value]) => `${key}=${String(value)}`).join('&')
}

const getManagerStaffListTag = (query?: ManagerStaffListQuery) => ({
  type: 'ManagerStaff' as const,
  id: `LIST:${serializeManagerStaffListQuery(query)}`,
})

const toQueryParams = (query?: ManagerStaffListQuery) => {
  if (!query) {
    return undefined
  }

  const params = new URLSearchParams()

  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === undefined || rawValue === '' || rawValue === 'all') {
      continue
    }

    params.set(key, String(rawValue))
  }

  return params
}

const normalizeInvitationLifecycle = (
  invitation: ManagerStaffInvitationWireItem,
): ManagerStaffInvitationLifecycle => ({
  invitationId:
    typeof invitation.invitationId === 'string'
      ? invitation.invitationId
      : typeof invitation.id === 'string'
        ? invitation.id
        : '',
  email: typeof invitation.email === 'string' ? invitation.email : '',
  name: typeof invitation.name === 'string' ? invitation.name : 'Unknown invitee',
  role: isManagerStaffRole(invitation.role) ? invitation.role : 'WAITER',
  contextId: typeof invitation.contextId === 'string' ? invitation.contextId : '',
  contextName: typeof invitation.contextName === 'string' ? invitation.contextName : 'Restaurant',
  status: isManagerStaffInvitationStatus(invitation.status) ? invitation.status : 'PENDING',
  expiresAt: typeof invitation.expiresAt === 'string' ? invitation.expiresAt : '',
  createdAt: typeof invitation.createdAt === 'string' ? invitation.createdAt : '',
  cancelledAt: typeof invitation.cancelledAt === 'string' ? invitation.cancelledAt : null,
  declinedAt: typeof invitation.declinedAt === 'string' ? invitation.declinedAt : null,
})

const buildFallbackSummary = (
  staff: ReadonlyArray<ManagerStaffMember>,
  invitations: ReadonlyArray<ManagerStaffInvitationLifecycle>,
): ManagerStaffSummary => ({
  totalActive: staff.filter((member) => member.status === 'ACTIVE').length,
  totalInactive: staff.filter((member) => member.status === 'INACTIVE').length,
  totalPending: staff.filter((member) => member.status === 'PENDING').length,
  waitersCount: staff.filter((member) => member.role === 'WAITER').length,
  chefsCount: staff.filter((member) => member.role === 'CHEF').length,
  cashiersCount: staff.filter((member) => member.role === 'CASHIER').length,
  pendingInvitations: invitations.filter((invitation) => invitation.status === 'PENDING').length,
  expiredInvitations: invitations.filter((invitation) => invitation.status === 'EXPIRED').length,
  cancelledInvitations: invitations.filter((invitation) => invitation.status === 'CANCELLED')
    .length,
  declinedInvitations: invitations.filter((invitation) => invitation.status === 'DECLINED').length,
})

const normalizePagination = (
  response: ManagerStaffListWireResponse,
  query?: ManagerStaffListQuery,
): ManagerStaffPagination => {
  if (!response.pagination) {
    const total = Array.isArray(response.invitations) ? response.invitations.length : 0
    const page = query?.page ?? emptyPagination.page
    const limit = query?.limit ?? emptyPagination.limit
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit)

    return {
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1 && totalPages > 0,
    }
  }

  return {
    total:
      typeof response.pagination.total === 'number'
        ? response.pagination.total
        : emptyPagination.total,
    page:
      typeof response.pagination.page === 'number'
        ? response.pagination.page
        : (query?.page ?? emptyPagination.page),
    limit:
      typeof response.pagination.limit === 'number'
        ? response.pagination.limit
        : (query?.limit ?? emptyPagination.limit),
    totalPages:
      typeof response.pagination.totalPages === 'number'
        ? response.pagination.totalPages
        : emptyPagination.totalPages,
    hasNext: response.pagination.hasNext === true,
    hasPrevious: response.pagination.hasPrevious === true,
  }
}

const normalizeSummary = (
  response: ManagerStaffListWireResponse,
  fallback: ManagerStaffSummary,
): ManagerStaffSummary => ({
  totalActive:
    typeof response.summary?.totalActive === 'number'
      ? response.summary.totalActive
      : fallback.totalActive,
  totalInactive:
    typeof response.summary?.totalInactive === 'number'
      ? response.summary.totalInactive
      : fallback.totalInactive,
  totalPending:
    typeof response.summary?.totalPending === 'number'
      ? response.summary.totalPending
      : fallback.totalPending,
  waitersCount:
    typeof response.summary?.waitersCount === 'number'
      ? response.summary.waitersCount
      : fallback.waitersCount,
  chefsCount:
    typeof response.summary?.chefsCount === 'number'
      ? response.summary.chefsCount
      : fallback.chefsCount,
  cashiersCount:
    typeof response.summary?.cashiersCount === 'number'
      ? response.summary.cashiersCount
      : fallback.cashiersCount,
  pendingInvitations:
    typeof response.summary?.pendingInvitations === 'number'
      ? response.summary.pendingInvitations
      : fallback.pendingInvitations,
  expiredInvitations:
    typeof response.summary?.expiredInvitations === 'number'
      ? response.summary.expiredInvitations
      : fallback.expiredInvitations,
  cancelledInvitations:
    typeof response.summary?.cancelledInvitations === 'number'
      ? response.summary.cancelledInvitations
      : fallback.cancelledInvitations,
  declinedInvitations:
    typeof response.summary?.declinedInvitations === 'number'
      ? response.summary.declinedInvitations
      : fallback.declinedInvitations,
})

const normalizeManagerStaffMember = (member: ManagerStaffWireItem): ManagerStaffMember => ({
  id: typeof member.id === 'string' ? member.id : '',
  userId: typeof member.userId === 'string' ? member.userId : null,
  roleId: typeof member.roleId === 'string' ? member.roleId : null,
  name: typeof member.name === 'string' ? member.name : 'Unknown staff member',
  email: typeof member.email === 'string' ? member.email : '',
  role: isManagerStaffRole(member.role) ? member.role : 'WAITER',
  status: isManagerStaffStatus(member.status) ? member.status : 'PENDING',
  isActive: member.isActive === true,
  hireDate: typeof member.hireDate === 'string' ? member.hireDate : null,
  employmentType:
    member.employmentType === 'FULL_TIME' ||
    member.employmentType === 'PART_TIME' ||
    member.employmentType === 'CONTRACTOR'
      ? member.employmentType
      : null,
  availability: isRecord(member.availability)
    ? Object.fromEntries(
        Object.entries(member.availability).map(([key, value]) => [
          key,
          Array.isArray(value) ? value.filter((slot): slot is string => typeof slot === 'string') : [],
        ]),
      )
    : null,
  skills: Array.isArray(member.skills)
    ? member.skills.filter((skill): skill is string => typeof skill === 'string')
    : [],
  invitation: member.invitation ? normalizeInvitationLifecycle(member.invitation) : null,
  createdAt: typeof member.createdAt === 'string' ? member.createdAt : '',
  updatedAt: typeof member.updatedAt === 'string' ? member.updatedAt : '',
  lastLoginAt: typeof member.lastLoginAt === 'string' ? member.lastLoginAt : null,
})

const normalizeManagerStaffListResponse = (
  response: ManagerStaffListWireResponse,
  query?: ManagerStaffListQuery,
): ManagerStaffListResponse => {
  const staff = Array.isArray(response.staff)
    ? response.staff.map(normalizeManagerStaffMember)
    : []
  const invitations = Array.isArray(response.invitations)
    ? response.invitations.map(normalizeInvitationLifecycle)
    : []
  const fallbackSummary = buildFallbackSummary(staff, invitations)

  return {
    staff,
    invitations,
    pagination: normalizePagination(response, query),
    summary: normalizeSummary(response, fallbackSummary),
  }
}

const normalizeManagerStaffInvitationReceipt = (
  response: Partial<ManagerStaffInvitationReceipt>,
): ManagerStaffInvitationReceipt => ({
  ...normalizeInvitationLifecycle(response),
  isExistingUser: response.isExistingUser === true,
})

const normalizeManagerStaffCancelInvitationResponse = (
  response: ManagerStaffCancelInvitationWireResponse,
): ManagerStaffCancelInvitationResponse => ({
  invitationId:
    typeof response.invitationId === 'string'
      ? response.invitationId
      : typeof response.id === 'string'
        ? response.id
        : '',
  status: 'CANCELLED',
  cancelledAt: typeof response.cancelledAt === 'string' ? response.cancelledAt : '',
})

const normalizeManagerStaffMutationResponse = (
  response: ManagerStaffMutationWireResponse,
): ManagerStaffUpdateResponse => ({
  id: typeof response.id === 'string' ? response.id : '',
  userId: typeof response.userId === 'string' ? response.userId : null,
  roleId: typeof response.roleId === 'string' ? response.roleId : null,
  name: typeof response.name === 'string' ? response.name : '',
  email: typeof response.email === 'string' ? response.email : '',
  role: isManagerStaffRole(response.role) ? response.role : 'WAITER',
  restaurantId: typeof response.restaurantId === 'string' ? response.restaurantId : '',
  isActive: response.isActive === true,
  createdAt: typeof response.createdAt === 'string' ? response.createdAt : '',
  updatedAt: typeof response.updatedAt === 'string' ? response.updatedAt : '',
  lastLoginAt: typeof response.lastLoginAt === 'string' ? response.lastLoginAt : null,
})

const normalizeManagerStaffDeleteResponse = (
  response: ManagerStaffDeleteWireResponse,
): ManagerStaffDeleteResponse => ({
  id: typeof response.id === 'string' ? response.id : '',
  userId: typeof response.userId === 'string' ? response.userId : null,
  roleId: typeof response.roleId === 'string' ? response.roleId : null,
  role: isManagerStaffRole(response.role) ? response.role : 'WAITER',
  restaurantId: typeof response.restaurantId === 'string' ? response.restaurantId : '',
  isActive: response.isActive === true,
  deactivatedAt: typeof response.deactivatedAt === 'string' ? response.deactivatedAt : '',
  message: typeof response.message === 'string' ? response.message : '',
})

export const managerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    managerRestaurant: builder.query<ManagerRestaurantRecord, void>({
      query: () => ({
        url: MANAGER_RESTAURANT_ENDPOINTS.restaurant,
      }),
      transformResponse: (response: ManagerRestaurantWireResponse) =>
        normalizeManagerRestaurantRecord(response),
      providesTags: [
        managerSettingsRootTag,
        {
          type: 'ManagerSettings' as const,
          id: 'RESTAURANT',
        },
      ],
    }),
    updateManagerRestaurant: builder.mutation<ManagerRestaurantRecord, UpdateManagerRestaurantBody>(
      {
        query: (body) => ({
          url: MANAGER_RESTAURANT_ENDPOINTS.restaurant,
          method: 'PUT',
          body,
        }),
        transformResponse: (response: ManagerRestaurantWireResponse) =>
          normalizeManagerRestaurantRecord(response),
        invalidatesTags: [
          managerSettingsRootTag,
          {
            type: 'ManagerSettings' as const,
            id: 'RESTAURANT',
          },
        ],
      },
    ),
    managerRestaurantServiceMode: builder.query<ManagerRestaurantServiceModeState, void>({
      query: () => ({
        url: MANAGER_RESTAURANT_ENDPOINTS.serviceMode,
      }),
      transformResponse: (response: ManagerRestaurantServiceModeWireResponse) =>
        normalizeManagerRestaurantServiceMode(response),
      providesTags: [
        managerSettingsRootTag,
        {
          type: 'ManagerSettings' as const,
          id: 'SERVICE_MODE',
        },
      ],
    }),
    updateManagerRestaurantServiceMode: builder.mutation<
      ManagerRestaurantServiceModeState,
      UpdateManagerRestaurantServiceModeBody
    >({
      query: (body) => ({
        url: MANAGER_RESTAURANT_ENDPOINTS.serviceMode,
        method: 'PUT',
        body,
      }),
      transformResponse: (response: ManagerRestaurantServiceModeWireResponse) =>
        normalizeManagerRestaurantServiceMode(response),
      invalidatesTags: [
        managerSettingsRootTag,
        {
          type: 'ManagerSettings' as const,
          id: 'SERVICE_MODE',
        },
      ],
    }),
    managerStaffList: builder.query<ManagerStaffListResponse, ManagerStaffListQuery | undefined>({
      query: (query) => ({
        url: MANAGER_STAFF_ENDPOINTS.collection,
        params: toQueryParams(query ?? undefined),
      }),
      transformResponse: (response: ManagerStaffListWireResponse, _meta, arg) =>
        normalizeManagerStaffListResponse(response, arg ?? undefined),
      providesTags: (result, _error, query) => [
        managerStaffListRootTag,
        getManagerStaffListTag(query ?? undefined),
        ...(result?.staff.map((member) => ({
          type: 'ManagerStaff' as const,
          id: `STAFF:${member.id}`,
        })) ?? []),
        ...(result?.invitations.map((invitation) => ({
          type: 'ManagerStaff' as const,
          id: `INVITATION:${invitation.invitationId}`,
        })) ?? []),
      ],
    }),
    createManagerStaffInvitation: builder.mutation<
      ManagerStaffInvitationReceipt,
      ManagerStaffCreateInvitationBody
    >({
      query: (body) => ({
        url: MANAGER_STAFF_ENDPOINTS.collection,
        method: 'POST',
        body,
      }),
      transformResponse: (response: Partial<ManagerStaffInvitationReceipt>) =>
        normalizeManagerStaffInvitationReceipt(response),
      invalidatesTags: [managerStaffListRootTag],
    }),
    resendManagerStaffInvitation: builder.mutation<
      ManagerStaffResendInvitationReceipt,
      ManagerStaffResendInvitationBody & { invitationId?: string }
    >({
      query: ({ invitationId: _invitationId, ...body }) => ({
        url: MANAGER_STAFF_ENDPOINTS.collection,
        method: 'POST',
        body,
      }),
      transformResponse: (response: Partial<ManagerStaffInvitationReceipt>) =>
        normalizeManagerStaffInvitationReceipt(response),
      invalidatesTags: (_result, _error, { invitationId }) => [
        managerStaffListRootTag,
        ...(invitationId
          ? [
              {
                type: 'ManagerStaff' as const,
                id: `INVITATION:${invitationId}`,
              },
            ]
          : []),
      ],
    }),
    cancelManagerStaffInvitation: builder.mutation<
      ManagerStaffCancelInvitationResponse,
      { invitationId: string }
    >({
      query: ({ invitationId }) => ({
        url: MANAGER_STAFF_ENDPOINTS.invitationById(invitationId),
        method: 'DELETE',
      }),
      transformResponse: (response: ManagerStaffCancelInvitationWireResponse) =>
        normalizeManagerStaffCancelInvitationResponse(response),
      invalidatesTags: (_result, _error, { invitationId }) => [
        managerStaffListRootTag,
        {
          type: 'ManagerStaff' as const,
          id: `INVITATION:${invitationId}`,
        },
      ],
    }),
    updateManagerStaff: builder.mutation<
      ManagerStaffUpdateResponse,
      { staffId: string; body: ManagerStaffUpdateBody }
    >({
      query: ({ staffId, body }) => ({
        url: MANAGER_STAFF_ENDPOINTS.byId(staffId),
        method: 'PUT',
        body,
      }),
      transformResponse: (response: ManagerStaffMutationWireResponse) =>
        normalizeManagerStaffMutationResponse(response),
      invalidatesTags: (_result, _error, { staffId }) => [
        managerStaffListRootTag,
        {
          type: 'ManagerStaff' as const,
          id: `STAFF:${staffId}`,
        },
      ],
    }),
    updateManagerStaffStatus: builder.mutation<
      ManagerStaffStatusUpdateResponse,
      { staffId: string; body: ManagerStaffStatusUpdateBody }
    >({
      query: ({ staffId, body }) => ({
        url: MANAGER_STAFF_ENDPOINTS.statusById(staffId),
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: ManagerStaffMutationWireResponse) =>
        normalizeManagerStaffMutationResponse(response),
      invalidatesTags: (_result, _error, { staffId }) => [
        managerStaffListRootTag,
        {
          type: 'ManagerStaff' as const,
          id: `STAFF:${staffId}`,
        },
      ],
    }),
    deleteManagerStaff: builder.mutation<ManagerStaffDeleteResponse, { staffId: string }>({
      query: ({ staffId }) => ({
        url: MANAGER_STAFF_ENDPOINTS.byId(staffId),
        method: 'DELETE',
      }),
      transformResponse: (response: ManagerStaffDeleteWireResponse) =>
        normalizeManagerStaffDeleteResponse(response),
      invalidatesTags: (_result, _error, { staffId }) => [
        managerStaffListRootTag,
        {
          type: 'ManagerStaff' as const,
          id: `STAFF:${staffId}`,
        },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useCancelManagerStaffInvitationMutation,
  useCreateManagerStaffInvitationMutation,
  useDeleteManagerStaffMutation,
  useManagerRestaurantQuery,
  useManagerRestaurantServiceModeQuery,
  useManagerStaffListQuery,
  useResendManagerStaffInvitationMutation,
  useUpdateManagerStaffMutation,
  useUpdateManagerStaffStatusMutation,
  useUpdateManagerRestaurantMutation,
  useUpdateManagerRestaurantServiceModeMutation,
} = managerApi
