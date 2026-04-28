import { type Draft, type PayloadAction, createSlice } from '@reduxjs/toolkit'

import type { AuthUserSummary, RolePayload } from '@/contracts/rest/auth.contract'
import type {
  ActiveRoleSessionSummary,
  AuthBindingProof,
  AuthEntryState,
  AuthRecoveryState,
  AuthRoutingContractState,
  PkceTokenSet,
} from '@/types/auth'

export type { RolePayload } from '@/contracts/rest/auth.contract'

export type AuthState = {
  tokenSet: PkceTokenSet | null
  binding: AuthBindingProof | null
  roles: RolePayload[]
  activeRole: ActiveRoleSessionSummary | null
  user: AuthUserSummary | null
  entry: AuthEntryState
  recovery: AuthRecoveryState | null
  routing: AuthRoutingContractState
  isInitialized: boolean
}

type AuthenticatedSessionPayload = {
  tokenSet: PkceTokenSet
  binding: AuthBindingProof
  roles?: RolePayload[]
  activeRole?: ActiveRoleSessionSummary | null
  user?: AuthUserSummary | null
}

export const createInitialAuthEntryState = (): AuthEntryState => ({
  surface: null,
  status: 'idle',
  message: null,
  errorCode: null,
  fieldErrors: {},
  continuation: null,
})

export const createInitialAuthRoutingState = (): Draft<AuthRoutingContractState> => ({
  hydration: null,
  refresh: null,
})

const cloneHydrationOutcome = (
  outcome: AuthRoutingContractState['hydration'],
): Draft<AuthRoutingContractState['hydration']> => {
  if (!outcome) {
    return null
  }

  switch (outcome.outcome) {
    case 'DIRECT_LANDING':
      return {
        ...outcome,
        activeRoles: [...outcome.activeRoles],
      }
    case 'ROLE_PICKER': {
      const [firstRole, secondRole, ...remainingRoles] = outcome.activeRoles

      return {
        ...outcome,
        activeRoles: [firstRole, secondRole, ...remainingRoles],
      }
    }
    case 'ACCESS_LOST':
      return {
        ...outcome,
        activeRoles: [],
      }
  }
}

const initialState: AuthState = {
  tokenSet: null,
  binding: null,
  roles: [],
  activeRole: null,
  user: null,
  entry: createInitialAuthEntryState(),
  recovery: null,
  routing: createInitialAuthRoutingState(),
  isInitialized: false,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticatedSession: (state, action: PayloadAction<AuthenticatedSessionPayload>) => {
      state.tokenSet = action.payload.tokenSet
      state.binding = action.payload.binding
      state.roles = action.payload.roles ? [...action.payload.roles] : state.roles
      state.activeRole =
        action.payload.activeRole === undefined ? state.activeRole : action.payload.activeRole
      state.user = action.payload.user === undefined ? state.user : action.payload.user
      state.entry = createInitialAuthEntryState()
      state.recovery = null
      state.routing = createInitialAuthRoutingState()
      state.isInitialized = true
    },
    setAvailableRoles: (state, action: PayloadAction<{ roles: RolePayload[] }>) => {
      state.roles = [...action.payload.roles]
      state.isInitialized = true
    },
    setActiveRole: (state, action: PayloadAction<{ activeRole: ActiveRoleSessionSummary }>) => {
      state.activeRole = action.payload.activeRole
      state.entry = createInitialAuthEntryState()
      state.recovery = null
      state.isInitialized = true
    },
    clearActiveRole: (state) => {
      state.activeRole = null
      state.isInitialized = true
    },
    setRecoveryState: (state, action: PayloadAction<{ recovery: AuthRecoveryState }>) => {
      state.entry = createInitialAuthEntryState()
      state.recovery = action.payload.recovery
      state.isInitialized = true
    },
    setAuthEntryState: (state, action: PayloadAction<{ entry: AuthEntryState }>) => {
      state.entry = action.payload.entry
      state.isInitialized = true
    },
    clearAuthEntryState: (state) => {
      state.entry = createInitialAuthEntryState()
    },
    clearRecoveryState: (state) => {
      state.recovery = null
    },
    setPostLoginHydrationOutcome: (
      state,
      action: PayloadAction<{ outcome: AuthRoutingContractState['hydration'] }>,
    ) => {
      state.routing.hydration = cloneHydrationOutcome(action.payload.outcome)
      state.isInitialized = true
    },
    setPostLoginRefreshOutcome: (
      state,
      action: PayloadAction<{ outcome: AuthRoutingContractState['refresh'] }>,
    ) => {
      state.routing.refresh = action.payload.outcome
      state.isInitialized = true
    },
    clearPostLoginRoutingState: (state) => {
      state.routing = createInitialAuthRoutingState()
    },
    markAuthInitialized: (state) => {
      state.isInitialized = true
    },
    clearCredentials: (state) => {
      state.tokenSet = null
      state.binding = null
      state.roles = []
      state.activeRole = null
      state.user = null
      state.entry = createInitialAuthEntryState()
      state.recovery = null
      state.routing = createInitialAuthRoutingState()
      state.isInitialized = true
    },
  },
})

export const {
  clearActiveRole,
  clearAuthEntryState,
  clearCredentials,
  clearPostLoginRoutingState,
  clearRecoveryState,
  markAuthInitialized,
  setAuthEntryState,
  setActiveRole,
  setAuthenticatedSession,
  setAvailableRoles,
  setPostLoginHydrationOutcome,
  setPostLoginRefreshOutcome,
  setRecoveryState,
} = authSlice.actions

export const authReducer = authSlice.reducer
