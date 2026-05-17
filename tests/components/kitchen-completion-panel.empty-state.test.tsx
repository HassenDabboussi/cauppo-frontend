import { configureStore } from '@reduxjs/toolkit'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, describe, expect, it } from 'vitest'

import type {
  KitchenCompletedResponse,
  KitchenReadyResponse,
} from '@/contracts/rest/kitchen.contract'
import { KitchenCompletionPanel } from '@/pages/kitchen/kitchen-completion-panel'
import { baseApi } from '@/services/api/base-api'
import { kitchenApi } from '@/services/api/kitchen-api'
import { authReducer } from '@/store/auth-slice'

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

const emptyCompletedResponse: KitchenCompletedResponse = {
  orders: [],
  count: 0,
}

const waiterReadyResponse: KitchenReadyResponse = {
  orders: [
    {
      id: 'ready-waiter-001',
      status: 'READY',
      serviceMode: 'WAITER',
      tableId: 'table-001',
      tableNumber: '7',
      tableSessionId: 'session-001',
      ready_at: '2026-05-04T10:10:00Z',
      items: [],
    },
  ],
  count: 1,
}

const selfServiceReadyResponse: KitchenReadyResponse = {
  orders: [
    {
      id: 'ready-self-001',
      status: 'READY',
      serviceMode: 'SELF_SERVICE',
      tableId: 'table-002',
      tableNumber: '4',
      tableSessionId: 'session-002',
      ready_at: '2026-05-04T10:11:00Z',
      items: [],
    },
  ],
  count: 1,
}

async function renderCompletionPanel(options?: {
  readyResponse?: KitchenReadyResponse
  completedResponse?: KitchenCompletedResponse
}) {
  const store = createStore()

  if (options?.readyResponse) {
    await store.dispatch(
      kitchenApi.util.upsertQueryData('getKitchenReady', undefined, options.readyResponse),
    )
  }

  await store.dispatch(
    kitchenApi.util.upsertQueryData(
      'getKitchenCompleted',
      undefined,
      options?.completedResponse ?? emptyCompletedResponse,
    ),
  )

  render(
    <Provider store={store}>
      <KitchenCompletionPanel />
    </Provider>,
  )

  return { store }
}

afterEach(() => {
  cleanup()
})

describe('kitchen completion panel empty state', () => {
  it('renders waiter-mode empty copy from the shared kitchen mode authority', async () => {
    await renderCompletionPanel({
      readyResponse: waiterReadyResponse,
    })

    await waitFor(() => {
      expect(screen.getByText('No orders served yet')).toBeInTheDocument()
    })
  })

  it('renders self-service empty copy when completed orders are empty but kitchen mode authority is SELF_SERVICE', async () => {
    await renderCompletionPanel({
      readyResponse: selfServiceReadyResponse,
    })

    await waitFor(() => {
      expect(screen.getByText('No orders completed yet')).toBeInTheDocument()
    })
  })

  it('retains the last known service mode after the ready cache clears during refresh', async () => {
    const { store } = await renderCompletionPanel({
      readyResponse: selfServiceReadyResponse,
    })

    await waitFor(() => {
      expect(screen.getByText('No orders completed yet')).toBeInTheDocument()
    })

    await store.dispatch(
      kitchenApi.util.upsertQueryData('getKitchenReady', undefined, { orders: [], count: 0 }),
    )

    await waitFor(() => {
      expect(screen.getByText('No orders completed yet')).toBeInTheDocument()
    })
    expect(screen.queryByText('No orders served yet')).not.toBeInTheDocument()
  })
})
