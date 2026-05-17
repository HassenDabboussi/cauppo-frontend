import { Camera, CameraOff, Keyboard } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { frontendAuthConfig } from '@/lib/auth-config'
import { normalizeCustomerTableTarget } from '@/lib/customer-scanner'
import { detectQrCodeFromVideoFrame } from '@/lib/qr-decoder'

type CameraState = 'loading' | 'active' | 'denied' | 'error'

const stopMediaStream = (stream: MediaStream | null) => {
  if (!stream) {
    return
  }

  for (const track of stream.getTracks()) {
    track.stop()
  }
}

export function WaiterScannerPage() {
  const navigate = useNavigate()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const frameRef = useRef<number | null>(null)
  const scanInFlightRef = useRef(false)
  const scannedValueRef = useRef<string | null>(null)
  const [cameraState, setCameraState] = useState<CameraState>('loading')
  const [manualTableId, setManualTableId] = useState('')
  const [scanError, setScanError] = useState<string | null>(null)

  const allowedOrigins = useMemo(() => {
    const origins = [frontendAuthConfig.publicAppUrl.origin]

    if (typeof window !== 'undefined') {
      origins.push(window.location.origin)
    }

    return origins
  }, [])

  const stopScanner = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }

    scanInFlightRef.current = false

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    stopMediaStream(streamRef.current)
    streamRef.current = null
  }, [])

  const navigateToResolvedTable = useCallback(
    (rawValue: string, invalidMessage: string) => {
      const normalizedTarget = normalizeCustomerTableTarget(rawValue, allowedOrigins)

      if (!normalizedTarget) {
        setScanError(invalidMessage)
        return false
      }

      stopScanner()
      setScanError(null)
      scannedValueRef.current = normalizedTarget.tableId
      navigate(`/waiter/assist?tableId=${encodeURIComponent(normalizedTarget.tableId)}`)

      return true
    },
    [allowedOrigins, navigate, stopScanner],
  )

  const handleDecode = useCallback(
    (value: string) => {
      if (value.trim() && value.trim() !== scannedValueRef.current) {
        navigateToResolvedTable(
          value,
          'That QR code is not a supported Cauppo table target. Scan a table QR code or enter the table ID manually.',
        )
      }
    },
    [navigateToResolvedTable],
  )

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void navigateToResolvedTable(
      manualTableId,
      'Enter a Cauppo table URL ending in /table/{tableId} or a raw table UUID.',
    )
  }

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('error')
      return undefined
    }

    let isDisposed = false

    const scheduleNextFrame = (callback: () => void) => {
      frameRef.current = requestAnimationFrame(callback)
    }

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'environment' },
        })

        if (isDisposed) {
          stopMediaStream(stream)
          return
        }

        streamRef.current = stream

        const video = videoRef.current
        if (!video) {
          stopMediaStream(stream)
          return
        }

        video.srcObject = stream
        await video.play()

        if (isDisposed) {
          return
        }

        setCameraState('active')

        const scanLoop = async () => {
          if (isDisposed) {
            return
          }

          const activeVideo = videoRef.current
          if (!activeVideo || activeVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
            scheduleNextFrame(() => {
              void scanLoop()
            })
            return
          }

          if (scanInFlightRef.current) {
            scheduleNextFrame(() => {
              void scanLoop()
            })
            return
          }

          scanInFlightRef.current = true

          try {
            const result = await detectQrCodeFromVideoFrame(activeVideo)
            if (result) {
              handleDecode(result)
            }
          } catch {
            if (!isDisposed) {
              setCameraState('error')
            }
            return
          } finally {
            scanInFlightRef.current = false
          }

          if (scannedValueRef.current) {
            return
          }

          scheduleNextFrame(() => {
            void scanLoop()
          })
        }

        scheduleNextFrame(() => {
          void scanLoop()
        })
      } catch (error) {
        const errorName = error instanceof DOMException ? error.name : ''
        if (errorName === 'NotAllowedError' || errorName === 'SecurityError') {
          setCameraState('denied')
          return
        }

        setCameraState('error')
      }
    }

    void startCamera()

    return () => {
      isDisposed = true
      stopScanner()
    }
  }, [handleDecode, stopScanner])

  return (
    <div className='mx-auto max-w-md space-y-6'>
      <div className='space-y-1'>
        <h1 className='text-xl font-semibold text-neutral-dark'>Scan Table QR Code</h1>
        <p className='text-sm text-neutral-500'>
          Point your camera at the table QR code or paste the table URL or ID to start assisted
          ordering.
        </p>
      </div>

      {scanError ? (
        <Alert variant='destructive'>
          <AlertDescription>{scanError}</AlertDescription>
        </Alert>
      ) : null}

      {(cameraState === 'loading' || cameraState === 'active') && (
        <div className='relative overflow-hidden rounded-2xl border border-neutral-200 bg-black'>
          <video ref={videoRef} className='aspect-[4/3] w-full object-cover' muted playsInline />
          {cameraState === 'loading' ? (
            <div className='absolute inset-0 flex items-center justify-center bg-neutral-50/95'>
              <div className='flex flex-col items-center gap-2 text-neutral-400'>
                <Camera className='h-8 w-8 animate-pulse' />
                <span className='text-sm font-medium'>Starting camera...</span>
              </div>
            </div>
          ) : (
            <>
              <div className='pointer-events-none absolute inset-0 flex items-center justify-center'>
                <div className='h-48 w-48 rounded-lg border-2 border-white/50' />
              </div>
              <div className='absolute bottom-3 left-0 right-0 text-center'>
                <span className='rounded-full bg-black/60 px-3 py-1 text-xs text-white'>
                  Align QR code within the frame
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {(cameraState === 'denied' || cameraState === 'error') && (
        <div className='flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50'>
          <CameraOff className='h-8 w-8 text-neutral-400' />
          <span className='text-sm font-medium text-neutral-500'>Camera unavailable</span>
          <span className='text-xs text-neutral-400'>Use manual entry below</span>
        </div>
      )}

      <div className='rounded-2xl border border-neutral-200 bg-white p-4'>
        <div className='mb-3 flex items-center gap-2 text-sm font-medium text-neutral-dark'>
          <Keyboard className='h-4 w-4 text-neutral-500' />
          Manual Table ID
        </div>
        <form className='flex gap-2' onSubmit={handleManualSubmit}>
          <Input
            className='flex-1'
            onChange={(event) => {
              setManualTableId(event.target.value)
              if (scanError) {
                setScanError(null)
              }
            }}
            placeholder='Enter table ID or paste table URL'
            type='text'
            value={manualTableId}
          />
          <Button disabled={!manualTableId.trim()} type='submit'>
            Go
          </Button>
        </form>
      </div>
    </div>
  )
}
