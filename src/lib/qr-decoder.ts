import jsQR from 'jsqr'

type DetectedBarcode = {
  rawValue?: string
}

type BarcodeDetectorInstance = {
  detect: (source: HTMLVideoElement) => Promise<ReadonlyArray<DetectedBarcode>>
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: ReadonlyArray<string>
}) => BarcodeDetectorInstance

const detectorFormats = ['qr_code'] as const

const getBarcodeDetectorConstructor = (): BarcodeDetectorConstructor | null => {
  const candidate = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector

  return typeof candidate === 'function' ? candidate : null
}

const createDecodeCanvas = (video: HTMLVideoElement) => {
  const width = video.videoWidth
  const height = video.videoHeight

  if (width <= 0 || height <= 0) {
    return null
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) {
    return null
  }

  context.drawImage(video, 0, 0, width, height)

  return {
    context,
    height,
    width,
  }
}

export const detectQrCodeFromVideoFrame = async (
  video: HTMLVideoElement,
): Promise<string | null> => {
  const Detector = getBarcodeDetectorConstructor()

  if (Detector) {
    try {
      const detector = new Detector({ formats: detectorFormats })
      const rawValue = (await detector.detect(video)).find(
        (barcode) => typeof barcode.rawValue === 'string' && barcode.rawValue.trim().length > 0,
      )?.rawValue

      if (typeof rawValue === 'string' && rawValue.trim().length > 0) {
        return rawValue
      }
    } catch {
      // Fall back to jsQR below when the browser detector is unavailable or fails.
    }
  }

  const frame = createDecodeCanvas(video)

  if (!frame) {
    return null
  }

  const imageData = frame.context.getImageData(0, 0, frame.width, frame.height)
  const result = jsQR(imageData.data, frame.width, frame.height)

  return typeof result?.data === 'string' && result.data.trim().length > 0 ? result.data : null
}
