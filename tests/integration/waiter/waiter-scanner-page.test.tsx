import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { frontendAuthConfig } from '@/lib/auth-config'
import { WaiterScannerPage } from '@/pages/waiter/waiter-scanner-page'

const qrDecoderMocks = vi.hoisted(() => ({
  detectQrCodeFromVideoFrame: vi.fn(),
}))

vi.mock('@/lib/qr-decoder', () => ({
  detectQrCodeFromVideoFrame: qrDecoderMocks.detectQrCodeFromVideoFrame,
}))

const originalPlay = HTMLMediaElement.prototype.play
const originalReadyStateDescriptor = Object.getOwnPropertyDescriptor(
  HTMLVideoElement.prototype,
  'readyState',
)

function AssistProbe() {
  const location = useLocation()

  return (
    <div>
      <div aria-label='current path'>{location.pathname}</div>
      <div aria-label='current search'>{location.search}</div>
    </div>
  )
}

function renderWaiterScannerPage() {
  const router = createMemoryRouter(
    [
      {
        path: '/waiter/scan',
        element: <WaiterScannerPage />,
      },
      {
        path: '/waiter/assist',
        element: <AssistProbe />,
      },
    ],
    {
      initialEntries: ['/waiter/scan'],
    },
  )

  const view = render(<RouterProvider router={router} />)

  return {
    router,
    ...view,
  }
}

describe('waiter scanner page', () => {
  let stopTrackSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    stopTrackSpy = vi.fn()
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockReset()
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue(null)

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [
            {
              stop: stopTrackSpy,
            },
          ],
        } satisfies Pick<MediaStream, 'getTracks'>),
      },
    })

    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLVideoElement.prototype, 'readyState', {
      configurable: true,
      get: () => HTMLMediaElement.HAVE_CURRENT_DATA,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    HTMLMediaElement.prototype.play = originalPlay
    if (originalReadyStateDescriptor) {
      Object.defineProperty(HTMLVideoElement.prototype, 'readyState', originalReadyStateDescriptor)
    }
    vi.unstubAllGlobals()
  })

  it('navigates to /waiter/assist with a raw table id scan', async () => {
    const tableId = '660e8400-e29b-41d4-a716-446655440001'
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue(tableId)

    const { router } = renderWaiterScannerPage()

    await waitFor(() => {
      expect(qrDecoderMocks.detectQrCodeFromVideoFrame).toHaveBeenCalled()
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/waiter/assist')
      expect(router.state.location.search).toBe(`?tableId=${encodeURIComponent(tableId)}`)
    })

    expect(stopTrackSpy).toHaveBeenCalled()
  })

  it('navigates to /waiter/assist with a full QR url scan', async () => {
    const tableId = '660e8400-e29b-41d4-a716-446655440001'
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue(
      `${frontendAuthConfig.publicAppUrl.origin}/table/${tableId}`,
    )

    const { router } = renderWaiterScannerPage()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/waiter/assist')
      expect(router.state.location.search).toBe(`?tableId=${encodeURIComponent(tableId)}`)
    })

    expect(stopTrackSpy).toHaveBeenCalled()
  })

  it('stays on /waiter/scan and shows a useful error for an invalid qr payload', async () => {
    qrDecoderMocks.detectQrCodeFromVideoFrame.mockResolvedValue('https://example.com/not-cauppo')

    const { router } = renderWaiterScannerPage()

    expect(
      await screen.findByText(/that qr code is not a supported cauppo table target/i),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/waiter/scan')
  })

  it('navigates with the manual fallback table id', async () => {
    const tableId = '660e8400-e29b-41d4-a716-446655440001'
    const { router } = renderWaiterScannerPage()

    fireEvent.change(screen.getByPlaceholderText(/enter table id or paste table url/i), {
      target: { value: tableId },
    })
    fireEvent.click(screen.getByRole('button', { name: /^go$/i }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/waiter/assist')
      expect(router.state.location.search).toBe(`?tableId=${encodeURIComponent(tableId)}`)
    })

    expect(stopTrackSpy).toHaveBeenCalled()
  })

  it('stops camera tracks when the page unmounts', async () => {
    const { unmount } = renderWaiterScannerPage()

    await waitFor(() => {
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
    })

    unmount()

    expect(stopTrackSpy).toHaveBeenCalled()
  })
})
