import { afterEach, describe, expect, it, vi } from 'vitest'

const { mockJsQr } = vi.hoisted(() => ({
  mockJsQr: vi.fn(),
}))

vi.mock('jsqr', () => ({
  default: mockJsQr,
}))

import { detectQrCodeFromVideoFrame } from '@/lib/qr-decoder'

describe('qr decoder fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    mockJsQr.mockReset()
  })

  it('uses BarcodeDetector when available and returns the detected payload', async () => {
    const detect = vi.fn().mockResolvedValue([{ rawValue: 'https://app.cauppo.app/table/abc' }])

    vi.stubGlobal(
      'BarcodeDetector',
      vi.fn().mockImplementation(() => ({
        detect,
      })),
    )

    const video = document.createElement('video')

    expect(await detectQrCodeFromVideoFrame(video)).toBe('https://app.cauppo.app/table/abc')
    expect(detect).toHaveBeenCalledWith(video)
    expect(mockJsQr).not.toHaveBeenCalled()
  })

  it('falls back to jsQR when BarcodeDetector is unavailable', async () => {
    mockJsQr.mockReturnValue({ data: 'https://app.cauppo.app/table/fallback' })

    const originalCreateElement = document.createElement.bind(document)
    const video = originalCreateElement('video')

    Object.defineProperty(video, 'videoWidth', {
      configurable: true,
      value: 320,
    })
    Object.defineProperty(video, 'videoHeight', {
      configurable: true,
      value: 240,
    })

    const getImageData = vi.fn().mockReturnValue({
      data: new Uint8ClampedArray(320 * 240 * 4),
    })

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName === 'canvas') {
        return {
          getContext: vi.fn().mockReturnValue({
            drawImage: vi.fn(),
            getImageData,
          }),
          height: 0,
          width: 0,
        } as unknown as HTMLCanvasElement
      }

      return originalCreateElement(tagName)
    })

    expect(await detectQrCodeFromVideoFrame(video)).toBe('https://app.cauppo.app/table/fallback')
    expect(mockJsQr).toHaveBeenCalledOnce()
  })
})
