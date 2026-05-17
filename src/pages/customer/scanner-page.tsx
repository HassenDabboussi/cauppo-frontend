import {
  Camera,
  CameraOff,
  Keyboard,
  Loader2,
  ScanLine,
  ShieldAlert,
  UserRound,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { frontendAuthConfig } from '@/lib/auth-config'
import { normalizeCustomerTableTarget } from '@/lib/customer-scanner'
import { detectQrCodeFromVideoFrame } from '@/lib/qr-decoder'
import { cn } from '@/lib/utils'
import { useCustomerActiveWorkspace } from '@/hooks/use-customer-active-workspace'

type CameraState = 'starting' | 'scanning' | 'unavailable' | 'denied' | 'error'

const stopMediaStream = (stream: MediaStream | null) => {
  if (!stream) {
    return
  }

  for (const track of stream.getTracks()) {
    track.stop()
  }
}

const getCameraStateMessage = (state: CameraState, detail: string | null): string | null => {
  if (state === 'denied') {
    return 'Camera access was denied. Paste the table link or table ID to continue.'
  }

  if (state === 'unavailable') {
    return 'No camera is available on this device. Paste the table link or table ID to continue.'
  }

  if (state === 'error') {
    return (
      detail ??
      'The camera could not be started right now. Paste the table link or table ID instead.'
    )
  }

  return null
}

const getCameraStateLabel = (state: CameraState): string => {
  if (state === 'starting') {
    return 'Starting camera'
  }

  if (state === 'scanning') {
    return 'Scanning'
  }

  if (state === 'denied') {
    return 'Permission denied'
  }

  if (state === 'unavailable') {
    return 'Camera unavailable'
  }

  return 'Camera error'
}

export function CustomerScannerPage() {
  const navigate = useNavigate()
  const activeWorkspace = useCustomerActiveWorkspace()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const frameRef = useRef<number | null>(null)
  const scanInFlightRef = useRef(false)
  const [cameraState, setCameraState] = useState<CameraState>('starting')
  const [cameraDetail, setCameraDetail] = useState<string | null>(null)
  const [cameraScanMessage, setCameraScanMessage] = useState<string | null>(null)
  const [manualTarget, setManualTarget] = useState('')
  const [manualError, setManualError] = useState<string | null>(null)
  const [isResolving, setIsResolving] = useState(false)

  useEffect(() => {
    if (activeWorkspace) {
      navigate(`/table/${activeWorkspace.tableId}/menu`, { replace: true })
    }
  }, [activeWorkspace, navigate])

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

  const continueToTable = useCallback(
    (rawTarget: string, invalidTargetMessage: string) => {
      const normalizedTarget = normalizeCustomerTableTarget(rawTarget, allowedOrigins)

      if (!normalizedTarget) {
        setManualError(invalidTargetMessage)
        return false
      }

      setIsResolving(true)
      setManualError(null)
      setCameraScanMessage(null)
      stopScanner()

      try {
        sessionStorage.removeItem('cauppo_ended_table_session')
      } catch {
        /* ignore */
      }

      navigate(`/table/${normalizedTarget.tableId}/menu`)

      return true
    },
    [allowedOrigins, navigate, stopScanner],
  )

  const handleManualSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      continueToTable(
        manualTarget,
        'Paste a Cauppo table URL ending in /table/{tableId} or a raw table UUID.',
      )
    },
    [continueToTable, manualTarget],
  )

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('unavailable')
      return undefined
    }

    let isDisposed = false

    const scheduleNextFrame = (callback: () => void) => {
      frameRef.current = requestAnimationFrame(callback)
    }

    const startScanner = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: {
              ideal: 'environment',
            },
          },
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

        setCameraState('scanning')
        setCameraDetail(null)

        const scanFrame = async () => {
          if (isDisposed) {
            return
          }

          const activeVideo = videoRef.current

          if (!activeVideo || activeVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
            scheduleNextFrame(() => {
              void scanFrame()
            })
            return
          }

          if (scanInFlightRef.current) {
            scheduleNextFrame(() => {
              void scanFrame()
            })
            return
          }

          scanInFlightRef.current = true

          try {
            const rawValue = await detectQrCodeFromVideoFrame(activeVideo)

            if (typeof rawValue === 'string' && rawValue.trim().length > 0) {
              const resolved = continueToTable(
                rawValue,
                'The scanned QR code is not a Cauppo table link. Use a table QR code or paste the table link manually.',
              )

              if (!resolved) {
                setCameraScanMessage('That QR code is not a supported Cauppo table target.')
              }
            }
          } catch (error) {
            setCameraState('error')
            setCameraDetail(
              error instanceof Error
                ? error.message
                : 'QR decoding failed. Paste the table link or table ID to continue.',
            )
            return
          } finally {
            scanInFlightRef.current = false
          }

          scheduleNextFrame(() => {
            void scanFrame()
          })
        }

        scheduleNextFrame(() => {
          void scanFrame()
        })
      } catch (error) {
        const errorName = error instanceof DOMException ? error.name : ''

        if (errorName === 'NotAllowedError' || errorName === 'SecurityError') {
          setCameraState('denied')
          return
        }

        if (
          errorName === 'NotFoundError' ||
          errorName === 'DevicesNotFoundError' ||
          errorName === 'OverconstrainedError'
        ) {
          setCameraState('unavailable')
          return
        }

        setCameraState('error')
        setCameraDetail(
          error instanceof Error
            ? error.message
            : 'The scanner could not be initialized right now.',
        )
      }
    }

    void startScanner()

    return () => {
      isDisposed = true
      stopScanner()
    }
  }, [continueToTable, stopScanner])

  const isManualTargetValid = normalizeCustomerTableTarget(manualTarget, allowedOrigins) !== null
  const cameraMessage = getCameraStateMessage(cameraState, cameraDetail)

  if (activeWorkspace) {
    return null
  }

  return (
    <div className='min-h-screen bg-[radial-gradient(circle_at_top,#1f2937_0%,#111827_35%,#030712_100%)] text-white'>
      <main className='mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-8 pt-6'>
        <div className='space-y-2'>
          <div className='flex items-start justify-between gap-4'>
            <Badge className='w-fit border-0 bg-white/10 text-white'>Customer entry</Badge>
            <Button
              aria-label='Open Customer Hub'
              className='size-12 shrink-0 rounded-full border border-white/15 bg-white/10 text-white shadow-lg backdrop-blur hover:bg-white/20'
              onClick={() => void navigate('/profile')}
              size='icon'
              type='button'
              variant='ghost'
            >
              <UserRound aria-hidden='true' className='size-5' />
            </Button>
          </div>
          <h1 className='text-2xl font-semibold tracking-tight'>Scan your table QR</h1>
          <p className='text-sm text-white/70'>
            Use the live camera or paste the Cauppo table link or UUID from the same QR payload.
          </p>
        </div>

        <section className='mt-6 overflow-hidden rounded-[28px] border border-white/10 bg-black/50 shadow-2xl'>
          <div className='relative aspect-[4/5] w-full bg-black'>
            <video
              autoPlay
              className={cn(
                'h-full w-full object-cover',
                cameraState !== 'scanning' && cameraState !== 'starting' && 'opacity-25',
              )}
              muted
              playsInline
              ref={videoRef}
            />
            <div className='pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(3,7,18,0.3),rgba(3,7,18,0.75))]' />
            <div className='absolute inset-x-0 top-0 flex items-center justify-between px-4 py-4'>
              <Badge className='border-0 bg-white/15 text-white'>
                {getCameraStateLabel(cameraState)}
              </Badge>
              {cameraState === 'starting' ? (
                <Loader2 aria-hidden='true' className='size-4 animate-spin text-white/80' />
              ) : cameraState === 'scanning' ? (
                <Camera aria-hidden='true' className='size-4 text-white/80' />
              ) : (
                <CameraOff aria-hidden='true' className='size-4 text-white/80' />
              )}
            </div>
            <div className='absolute inset-0 flex flex-col items-center justify-center px-6'>
              <div className='relative flex size-72 max-w-full items-center justify-center rounded-[32px] border border-white/80 shadow-[0_0_0_999px_rgba(3,7,18,0.58)]'>
                <div className='absolute inset-x-6 top-8 h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent opacity-80' />
                <ScanLine aria-hidden='true' className='size-10 text-white/90' />
              </div>
              <div className='mt-6 space-y-1 text-center'>
                <p className='text-lg font-medium'>Point at the QR code</p>
                <p className='text-sm text-white/70'>on your table</p>
              </div>
            </div>
          </div>
        </section>

        {cameraMessage ? (
          <Alert className='mt-4 border-white/10 bg-white/10 text-white'>
            {cameraState === 'denied' || cameraState === 'error' ? (
              <ShieldAlert aria-hidden='true' className='size-4' />
            ) : (
              <CameraOff aria-hidden='true' className='size-4' />
            )}
            <AlertDescription>{cameraMessage}</AlertDescription>
          </Alert>
        ) : null}

        {cameraScanMessage ? (
          <Alert className='mt-4 border-amber-200/20 bg-amber-500/10 text-white'>
            <AlertDescription>{cameraScanMessage}</AlertDescription>
          </Alert>
        ) : null}

        <Card className='mt-4 border-white/10 bg-white/95 text-neutral-dark shadow-xl'>
          <CardHeader className='pb-3'>
            <div className='flex items-center gap-2'>
              <div className='flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <Keyboard aria-hidden='true' className='size-4' />
              </div>
              <div>
                <CardTitle className='text-base'>Can&apos;t scan?</CardTitle>
                <CardDescription>
                  Paste the table link or table ID from the QR code.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form className='space-y-3' onSubmit={handleManualSubmit}>
              <Input
                autoCapitalize='none'
                autoCorrect='off'
                className='h-12'
                onChange={(event) => {
                  setManualTarget(event.target.value)
                  if (manualError) {
                    setManualError(null)
                  }
                }}
                placeholder='Paste table link or table ID'
                value={manualTarget}
              />
              <p className='text-xs text-neutral-500'>
                Accepts only a Cauppo `/table/&#123;tableId&#125;` URL or a raw table UUID.
              </p>
              {manualError ? (
                <Alert variant='destructive'>
                  <AlertDescription>{manualError}</AlertDescription>
                </Alert>
              ) : null}
              <Button
                className='h-12 w-full'
                disabled={!isManualTargetValid || isResolving}
                type='submit'
              >
                {isResolving ? (
                  <Loader2 aria-hidden='true' className='size-4 animate-spin' />
                ) : null}
                Continue
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
