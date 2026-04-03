import { type PayloadAction, createSlice } from '@reduxjs/toolkit'

import type { AuthUserSummary, RolePayload } from '@/contracts/rest/auth.contract'

export type { RolePayload } from '@/contracts/rest/auth.contract'

export type AuthState = {
  token: string | null
  refreshToken: string | null
  tempToken: string | null
  roles: RolePayload[]
  user: AuthUserSummary | null
  isInitialized: boolean
}

type CredentialsPayload = {
  token: string | null
  refreshToken?: string | null
  roles: RolePayload[]
  user?: AuthUserSummary | null
}

type TempTokenPayload = {
  tempToken: string | null
  roles: RolePayload[]
  user?: AuthUserSummary | null
}

const initialState: AuthState = {
  token: null,
  refreshToken: null,
  tempToken: null,
  roles: [],
  user: null,
  isInitialized: false,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<CredentialsPayload>) => {
      state.token = action.payload.token
      state.refreshToken =
        'refreshToken' in action.payload ? (action.payload.refreshToken ?? null) : state.refreshToken
      state.tempToken = null
      state.roles = action.payload.roles
      state.user = action.payload.user === undefined ? state.user : action.payload.user
      state.isInitialized = true
    },
    setTempToken: (state, action: PayloadAction<TempTokenPayload>) => {
      state.token = null
      state.refreshToken = null
      state.tempToken = action.payload.tempToken
      state.roles = action.payload.roles
      state.user = action.payload.user === undefined ? state.user : action.payload.user
      state.isInitialized = true
    },
    clearCredentials: (state) => {
      state.token = null
      state.refreshToken = null
      state.tempToken = null
      state.roles = []
      state.user = null
      state.isInitialized = true
    },
  },
})

export const { clearCredentials, setCredentials, setTempToken } = authSlice.actions
export const authReducer = authSlice.reducer
