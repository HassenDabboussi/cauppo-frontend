import { Camera, CheckCircle2, Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { AuthShell } from '@/components/auth/auth-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'

type StaffProfileLocationState = {
  continuationPath?: string
  grantedRole?: string
  restaurantName?: string
}

export function StaffProfileCompletionPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { postAuthResolution } = useAuthSession()
  const routeState = location.state as StaffProfileLocationState | null
  const [avatarUrl, setAvatarUrl] = useState('')
  const [employmentType, setEmploymentType] = useState('')
  const [skills, setSkills] = useState('')
  const [availability, setAvailability] = useState('')
  const [isSaved, setIsSaved] = useState(false)

  const completionValue = useMemo(() => {
    const fields = [avatarUrl, employmentType, skills, availability]
    const completed = fields.filter((value) => value.trim().length > 0).length

    return 40 + completed * 15
  }, [avatarUrl, availability, employmentType, skills])

  const continuationPath = routeState?.continuationPath?.startsWith('/')
    ? routeState.continuationPath
    : postAuthResolution.state === 'role-picker'
      ? '/role-picker'
      : postAuthResolution.state === 'direct-land' && postAuthResolution.destination
        ? postAuthResolution.destination
        : '/login'
  const isContinuationLoading =
    !routeState?.continuationPath && postAuthResolution.state === 'loading'
  const continuationLabel =
    continuationPath === '/role-picker'
      ? 'Continue to role selection'
      : continuationPath === '/login'
        ? 'Return to login'
        : 'Continue to workspace'

  return (
    <AuthShell
      description='Optional staff profile details can be added now or later. This page stays separate from the role grant so onboarding never blocks access.'
      title='Complete your profile'
    >
      <Card className='rounded-3xl border border-border bg-surface/95 shadow-lg'>
        <CardHeader className='space-y-4 p-6'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
            <div className='space-y-2'>
              <CardTitle className='text-xl text-neutral-dark'>Optional profile setup</CardTitle>
              <CardDescription className='leading-relaxed text-neutral-500'>
                Add context your team can use without blocking the approved login, role-picker, or
                direct-landing flow.
              </CardDescription>
            </div>
            <Button
              className='h-10'
              disabled={isContinuationLoading}
              onClick={() => navigate(continuationPath)}
              type='button'
              variant='ghost'
            >
              {isContinuationLoading ? (
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              ) : null}
              Skip for now
            </Button>
          </div>
          <div className='space-y-2'>
            <div className='flex items-center justify-between text-sm text-neutral-500'>
              <span>Profile completion</span>
              <span>{completionValue}%</span>
            </div>
            <Progress className='h-2 bg-border' value={completionValue} />
          </div>
        </CardHeader>
        <CardContent className='space-y-5 px-6 pb-6'>
          {routeState?.grantedRole || routeState?.restaurantName ? (
            <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
              <AlertTitle>Recent invitation</AlertTitle>
              <AlertDescription>
                {routeState.grantedRole ?? 'Staff access'}
                {routeState.restaurantName ? ` for ${routeState.restaurantName}` : ''} is already
                available. These details are optional.
              </AlertDescription>
            </Alert>
          ) : null}

          {isSaved ? (
            <Alert className='border-emerald-200 bg-emerald-50 text-emerald-800'>
              <CheckCircle2 className='h-4 w-4' aria-hidden='true' />
              <AlertTitle>Preview saved</AlertTitle>
              <AlertDescription>
                The UI state is ready, but Task 5.5 still needs to connect these fields to the
                authoritative profile workflow.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className='grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]'>
            <div className='rounded-3xl border border-dashed border-neutral-300 bg-background/80 p-4 text-center'>
              <div className='mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <Camera className='h-8 w-8' aria-hidden='true' />
              </div>
              <p className='mt-3 text-sm font-medium text-neutral-dark'>Profile photo</p>
              <p className='mt-1 text-xs text-neutral-500'>Optional, non-blocking</p>
            </div>

            <div className='grid gap-4'>
              <div className='space-y-2'>
                <Label htmlFor='staff-profile-avatar'>Photo URL</Label>
                <Input
                  className='h-11'
                  id='staff-profile-avatar'
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  placeholder='https://example.com/profile-photo.jpg'
                  value={avatarUrl}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='staff-profile-employment'>Employment type</Label>
                <Input
                  className='h-11'
                  id='staff-profile-employment'
                  onChange={(event) => setEmploymentType(event.target.value)}
                  placeholder='Full-time, part-time, contractor'
                  value={employmentType}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='staff-profile-skills'>Skills</Label>
                <Input
                  className='h-11'
                  id='staff-profile-skills'
                  onChange={(event) => setSkills(event.target.value)}
                  placeholder='Customer service, grill, POS systems'
                  value={skills}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='staff-profile-availability'>Availability</Label>
                <Input
                  className='h-11'
                  id='staff-profile-availability'
                  onChange={(event) => setAvailability(event.target.value)}
                  placeholder='Weekdays AM, weekends PM'
                  value={availability}
                />
              </div>
            </div>
          </div>

          <div className='grid gap-3 sm:grid-cols-2'>
            <Button
              className='h-11 bg-primary text-primary-foreground hover:bg-primary/90'
              onClick={() => setIsSaved(true)}
              type='button'
            >
              Save preview
            </Button>
            <Button
              className='h-11'
              disabled={isContinuationLoading}
              onClick={() => navigate(continuationPath)}
              type='button'
              variant='outline'
            >
              {isContinuationLoading ? (
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              ) : null}
              {continuationLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  )
}
