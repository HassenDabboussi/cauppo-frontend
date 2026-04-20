import { type PayloadAction, createSlice } from '@reduxjs/toolkit'

import type { AuthUserSummary, RolePayload } from '@/contracts/rest/auth.contract'
import type {
  ActiveRoleSessionSummary,
  AuthBindingProof,
  AuthRecoveryState,
  PkceTokenSet,
} from '@/types/auth'

export type { RolePayload } from '@/contracts/rest/auth.contract'

export type AuthState = {
  tokenSet: PkceTokenSet | null
  binding: AuthBindingProof | null
  roles: RolePayload[]
  activeRole: ActiveRoleSessionSummary | null
  user: AuthUserSummary | null
  recovery: AuthRecoveryState | null
  isInitialized: boolean
}

type AuthenticatedSessionPayload = {
  tokenSet: PkceTokenSet
  binding: AuthBindingProof
  roles?: RolePayload[]
  activeRole?: ActiveRoleSessionSummary | null
  user?: AuthUserSummary | null
}

const initialState: AuthState = {
  tokenSet: null,
  binding: null,
  roles: [],
  activeRole: null,
  user: null,
  recovery: null,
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
      state.recovery = null
      state.isInitialized = true
    },
    setAvailableRoles: (state, action: PayloadAction<{ roles: RolePayload[] }>) => {
      state.roles = [...action.payload.roles]
      state.isInitialized = true
    },
    setActiveRole: (state, action: PayloadAction<{ activeRole: ActiveRoleSessionSummary }>) => {
      state.activeRole = action.payload.activeRole
      state.recovery = null
      state.isInitialized = true
    },
    clearActiveRole: (state) => {
      state.activeRole = null
      state.isInitialized = true
    },
    setRecoveryState: (state, action: PayloadAction<{ recovery: AuthRecoveryState }>) => {
      state.recovery = action.payload.recovery
      state.isInitialized = true
    },
    clearRecoveryState: (state) => {
      state.recovery = null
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
      state.recovery = null
      state.isInitialized = true
    },
  },
})

export const {
  clearActiveRole,
  clearCredentials,
  clearRecoveryState,
  markAuthInitialized,
  setActiveRole,
  setAuthenticatedSession,
  setAvailableRoles,
  setRecoveryState,
} = authSlice.actions

export const authReducer = authSlice.reducer
