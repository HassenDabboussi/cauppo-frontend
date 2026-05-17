export const MANAGER_RESTAURANT_ENDPOINTS = {
  restaurant: '/v1/manager/restaurant',
  serviceMode: '/v1/manager/restaurant/service-mode',
} as const

export type ManagerServiceMode = 'WAITER' | 'SELF_SERVICE'

export type ManagerRestaurantOpeningHoursDayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export interface ManagerRestaurantOpeningHoursDay {
  open: string
  close: string
}

export type ManagerRestaurantOpeningHours = Partial<
  Record<ManagerRestaurantOpeningHoursDayKey, ManagerRestaurantOpeningHoursDay>
>

export interface ManagerRestaurantRecord {
  id: string
  name: string
  address: string | null
  phone: string | null
  description: string | null
  logoImageUrl: string | null
  openingHours: ManagerRestaurantOpeningHours | null
  tablesCount?: number
  createdAt?: string
  updatedAt?: string
  isActive?: boolean
}

export interface UpdateManagerRestaurantBody {
  name?: string
  address?: string
  phone?: string
  description?: string
  openingHours?: ManagerRestaurantOpeningHours | null
}

export interface ManagerRestaurantServiceModeAuditActor {
  id: string
  name: string
  roleLabel?: string | null
}

export interface ManagerRestaurantServiceModeState {
  restaurantId: string
  restaurantName: string
  serviceMode: ManagerServiceMode
  lastChangedAt?: string | null
  lastChangedBy?: ManagerRestaurantServiceModeAuditActor | null
  previousMode?: ManagerServiceMode | null
  rationale?: string | null
  summary?: string | null
  traceId?: string | null
}

export interface UpdateManagerRestaurantServiceModeBody {
  serviceMode: ManagerServiceMode
}

export const MANAGER_SETTINGS_CONTRACT_NOTES = [
  'Manager restaurant identity updates are limited to name, address, phone, description, and openingHours under the current runtime contract.',
  'Service mode reads and writes are a separate manager surface and must keep audit-facing metadata distinct from restaurant identity state.',
  'openingHours is the canonical camelCase frontend field for the backend opening_hours schedule contract.',
] as const
