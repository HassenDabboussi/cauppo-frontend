import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { KitchenHeader } from '@/components/kitchen/kitchen-header'
import { KitchenLayout } from '@/pages/kitchen/kitchen-layout'
import { KITCHEN_ORDER_TOAST_EVENT } from '@/services/ws/kitchen-notifications'

const mockUseAuthSession = vi.fn()
const mockUseLogout = vi.fn()
const mockUseGetKitchenStatsQuery = vi.fn()

vi.mock('@/app/providers/auth-session-provider', () => ({
  useAuthSession: () => mockUseAuthSession(),
}))

vi.mock('@/hooks/use-logout', () => ({
  useLogout: () => mockUseLogout(),
}))

vi.mock('@/services/api/kitchen-api', async () => {
  const actual = await vi.importActual('@/services/api/kitchen-api')

  return {
    ...actual,
    useGetKitchenStatsQuery: (...args: unknown[]) => mockUseGetKitchenStatsQuery(...args),
  }
})

function renderKitchenLayout() {
  return render(
    <MemoryRouter initialEntries={['/kitchen']}>
      <Routes>
        <Route path='/kitchen' element={<KitchenLayout />}>
          <Route index element={<div>Kitchen content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    value: hidden,
  })
}

beforeEach(() => {
  localStorage.clear()
  setDocumentHidden(false)

  mockUseAuthSession.mockReset()
  mockUseLogout.mockReset()
  mockUseGetKitchenStatsQuery.mockReset()

  mockUseAuthSession.mockReturnValue({
    activeRole: {
      selectedRole: {
        contextName: 'Kitchen Test Bistro',
      },
    },
  })

  mockUseLogout.mockReturnValue({ logout: vi.fn() })
  mockUseGetKitchenStatsQuery.mockReturnValue({
    data: {
      queueCount: 0,
      preparingCount: 0,
      readyCount: 0,
      completedToday: 0,
    },
    isLoading: false,
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  localStorage.clear()
  setDocumentHidden(false)
})

describe('kitchen alert mute semantics', () => {
  it('updates the header toggle copy and persisted mute state for both alert channels', async () => {
    render(<KitchenHeader />)

    const toggle = screen.getByRole('button', { name: 'Mute kitchen alerts' })

    expect(screen.getByText('Alerts on')).toBeInTheDocument()
    expect(localStorage.getItem('cauppo:kitchen-sound-muted')).toBeNull()

    fireEvent.click(toggle)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Unmute kitchen alerts' })).toBeInTheDocument()
    })

    expect(screen.getByText('Alerts muted')).toBeInTheDocument()
    expect(localStorage.getItem('cauppo:kitchen-sound-muted')).toBe('true')
  })

  it('suppresses the screen flash when alerts are muted', async () => {
    localStorage.setItem('cauppo:kitchen-sound-muted', 'true')

    renderKitchenLayout()

    act(() => {
      window.dispatchEvent(
        new CustomEvent(KITCHEN_ORDER_TOAST_EVENT, {
          detail: {
            type: 'order.queued',
            orderId: 'order-1',
            tableNumber: '7',
            itemCount: 2,
            eventId: 'evt-1',
          },
        }),
      )
    })

    await waitFor(() => {
      expect(screen.queryByTestId('kitchen-alert-flash')).not.toBeInTheDocument()
    })
  })

  it('renders the screen flash when alerts are unmuted and the document is visible', async () => {
    renderKitchenLayout()

    act(() => {
      window.dispatchEvent(
        new CustomEvent(KITCHEN_ORDER_TOAST_EVENT, {
          detail: {
            type: 'order.queued',
            orderId: 'order-visual-1',
            tableNumber: '11',
            itemCount: 1,
            eventId: 'evt-visual-1',
          },
        }),
      )
    })

    await waitFor(() => {
      expect(screen.getByTestId('kitchen-alert-flash')).toBeInTheDocument()
    })
  })

  it('keeps hidden-tab flash suppression active after the mute-semantics change', async () => {
    setDocumentHidden(true)

    renderKitchenLayout()

    act(() => {
      window.dispatchEvent(
        new CustomEvent(KITCHEN_ORDER_TOAST_EVENT, {
          detail: {
            type: 'order.queued',
            orderId: 'order-2',
            tableNumber: '9',
            itemCount: 1,
            eventId: 'evt-2',
          },
        }),
      )
    })

    await waitFor(() => {
      expect(screen.queryByTestId('kitchen-alert-flash')).not.toBeInTheDocument()
    })
  })
})
