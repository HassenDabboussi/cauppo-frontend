import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import type { RolePayload } from '@/contracts/rest/auth.contract'

export type { RolePayload } from '@/contracts/rest/auth.contract'

export type AuthState = {
  token: string | null
  tempToken: string | null
  roles: RolePayload[]
  isInitialized: boolean
}

type CredentialsPayload = {
  token: string | null
  roles: RolePayload[]
}

type TempTokenPayload = {
  tempToken: string | null
  roles: RolePayload[]
}

const initialState: AuthState = {
  token: null,
  tempToken: null,
  roles: [],
  isInitialized: false,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<CredentialsPayload>) => {
      state.token = action.payload.token
      state.tempToken = null
      state.roles = action.payload.roles
      state.isInitialized = true
    },
    setTempToken: (state, action: PayloadAction<TempTokenPayload>) => {
      state.token = null
      state.tempToken = action.payload.tempToken
      state.roles = action.payload.roles
      state.isInitialized = true
    },
    clearCredentials: (state) => {
      state.token = null
      state.tempToken = null
      state.roles = []
      state.isInitialized = true
    },
  },
})

export const { clearCredentials, setCredentials, setTempToken } =
  authSlice.actions
export const authReducer = authSlice.reducer