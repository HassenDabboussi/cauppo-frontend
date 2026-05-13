import '@/services/api/analytics-api'
import '@/services/api/auth-api'
import '@/services/api/cashier-api'
import '@/services/api/customer-api'
import '@/services/api/invitations-api'
import '@/services/api/manager-api'
import '@/services/api/menu-api'
import '@/services/api/owner-api'
import '@/services/api/table-api'

import { configureStore } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'
import { useDispatch, useSelector } from 'react-redux'

import { baseApi } from '@/services/api/base-api'
import { authReducer } from '@/store/auth-slice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
})

setupListeners(store.dispatch)

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
