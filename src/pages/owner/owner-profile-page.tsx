import { ArrowRight, Building2, CircleAlert, CreditCard, Loader2, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import {
  getApiErrorMessage,
  isApiError,
  validateRequiredName,
} from '@/components/auth/auth-helpers'
import {
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
} from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  useGetOwnerOrganizationQuery,
  useUpdateOwnerOrganizationMutation,
} from '@/services/api/owner-api'

const textareaClassName =
  'flex min-h-32 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-neutral-dark shadow-sm transition-[border-color,box-shadow,color] duration-150 placeholder:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-red-500'

type OwnerWorkspaceSurface = 'profile' | 'subscription' | 'transfer'

type OwnerWorkspaceDestination = {
  badge: string
  description: string
  icon: typeof CreditCard
  title: string
  to: '/owner/subscription' | '/owner/transfer'
  value: Exclude<OwnerWorkspaceSurface, 'profile'>
}

const ownerWorkspaceDestinations: ReadonlyArray<OwnerWorkspaceDestination> = [
  {
    badge: 'Read only',
    description:
      'Reach the restaurant-scoped billing status workspace without exposing payment or renewal actions in Sprint 10.',
    icon: CreditCard,
    title: 'Subscription status',
    to: '/owner/subscription',
    value: 'subscription',
  },
  {
    badge: 'Current owner',
    description:
      'Reach the owner-side transfer workspace without exposing recipient acceptance or transfer-completion controls.',
    icon: Send,
    title: 'Ownership transfer',
    to: '/owner/transfer',
    value: 'transfer',
  },
]

const ownerWorkspaceCopy: Record<OwnerWorkspaceSurface, { description: string; title: string }> = {
  profile: {
    description:
      'Update the selected owner organization identity here. Billing and ownership transfer actions stay read-only or deferred during Sprint 10.',
    title: 'Organization Profile',
  },
  subscription: {
    description:
      'This route is wired from the owner workspace now. The read-only billing surface itself lands in subtask 6.2.',
    title: 'Subscription Status',
  },
  transfer: {
    description:
      'This route is wired from the owner workspace now. Current-owner transfer management lands in subtask 6.4.',
    title: 'Ownership Transfer',
  },
}

type NoticeState = {
  title: string
  description: string
  tone: 'success' | 'warning'
} | null

function Skeleton({ className }: { className: string }) {
  return (
    <div aria-hidden='true' className={cn('animate-pulse rounded-md bg-neutral-200', className)} />
  )
}

function OwnerWorkspaceNavigationCards({
  activeSurface,
  isLoading,
}: {
  activeSurface: OwnerWorkspaceSurface
  isLoading: boolean
}) {
  if (isLoading) {
    return (
      <div className='grid gap-4 xl:grid-cols-2'>
        {ownerWorkspaceDestinations.map((destination) => (
          <Card className='border-neutral-200 bg-surface shadow-sm' key={destination.value}>
            <CardHeader className='space-y-3'>
              <div className='flex items-center justify-between gap-3'>
                <Skeleton className='h-10 w-10 rounded-xl' />
                <Skeleton className='h-5 w-24' />
              </div>
              <Skeleton className='h-6 w-40' />
              <Skeleton className='h-4 w-full' />
              <Skeleton className='h-4 w-5/6' />
            </CardHeader>
            <CardFooter className='justify-end pt-0'>
              <Skeleton className='h-9 w-32' />
            </CardFooter>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className='grid gap-4 xl:grid-cols-2'>
      {ownerWorkspaceDestinations.map((destination) => {
        const Icon = destination.icon
        const isActive = destination.value === activeSurface

        return (
          <Card
            className={cn(
              'border-neutral-200 bg-surface shadow-sm transition-colors duration-150',
              isActive ? 'border-primary/40 bg-primary/5' : null,
            )}
            key={destination.value}
          >
            <CardHeader className='space-y-4'>
              <div className='flex items-start justify-between gap-3'>
                <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary'>
                  <Icon className='h-5 w-5' />
                </div>
                <Badge variant='outline'>{destination.badge}</Badge>
              </div>
              <div className='space-y-2'>
                <CardTitle className='text-lg'>{destination.title}</CardTitle>
                <CardDescription className='text-sm leading-6 text-neutral-500'>
                  {destination.description}
                </CardDescription>
              </div>
            </CardHeader>
            <CardFooter className='justify-end pt-0'>
              <Button asChild size='sm' variant={isActive ? 'secondary' : 'outline'}>
                <Link to={destination.to}>
                  <span>{isActive ? 'Viewing destination' : 'Open destination'}</span>
                  <ArrowRight className='h-4 w-4' />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        )
      })}
    </div>
  )
}

export function OwnerProfilePage() {
  const location = useLocation()
  const organizationQuery = useGetOwnerOrganizationQuery()
  const [updateOrganization, updateOrganizationState] = useUpdateOwnerOrganizationMutation()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<NoticeState>(null)

  const activeSurface: OwnerWorkspaceSurface = location.pathname.startsWith('/owner/subscription')
    ? 'subscription'
    : location.pathname.startsWith('/owner/transfer')
      ? 'transfer'
      : 'profile'
  const isProfileSurface = activeSurface === 'profile'

  useEffect(() => {
    if (!organizationQuery.data) {
      return
    }

    setName(organizationQuery.data.name)
    setDescription(organizationQuery.data.description ?? '')
    setFieldErrors({})
  }, [organizationQuery.data])

  const organization = organizationQuery.data
  const isRestricted = organization?.isActive === false
  const isLoading = organizationQuery.isLoading && !organization
  const isForbidden = isApiError(organizationQuery.error) && organizationQuery.error.status === 403
  const isNotFound = isApiError(organizationQuery.error) && organizationQuery.error.status === 404
  const isUnavailable =
    Boolean(organizationQuery.error) && !isForbidden && !isNotFound && !organization
  const submitErrorMessage = updateOrganizationState.error
    ? getApiErrorMessage(
        updateOrganizationState.error,
        'Unable to update the organization right now.',
      )
    : null
  const pageCopy = ownerWorkspaceCopy[activeSurface]

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}
    const trimmedName = name.trim()
    const trimmedDescription = description.trim()
    const requiredNameError = validateRequiredName(trimmedName, 'Organization name')

    if (requiredNameError) {
      nextErrors.name = requiredNameError
    } else if (trimmedName.length < 2 || trimmedName.length > 200) {
      nextErrors.name = 'Organization name must stay between 2 and 200 characters.'
    }

    if (trimmedDescription.length > 1000) {
      nextErrors.description = 'Description must stay within 1000 characters.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    try {
      const response = await updateOrganization({
        name: trimmedName,
        description: trimmedDescription,
      }).unwrap()

      setNotice({
        title: 'Organization updated',
        description: `${response.name} will stay in sync across the owner workspace on the next read.`,
        tone: 'success',
      })
      setFieldErrors({})
    } catch (error) {
      if (isApiError(error) && error.code === 'ORGANIZATION_INACTIVE') {
        setNotice({
          title: 'Organization is currently restricted',
          description:
            'Organization updates are atomic and blocked while the selected organization remains inactive.',
          tone: 'warning',
        })
      }
    }
  }

  if (isForbidden) {
    return (
      <ContentForbiddenState description='Your current session cannot read the selected owner organization. Switch roles or return to a route that matches your access scope.' />
    )
  }

  if (isNotFound) {
    return (
      <div className='space-y-4'>
        <Alert variant='destructive'>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Organization context unavailable</AlertTitle>
          <AlertDescription>
            The selected owner organization could not be resolved. Choose a different owner role
            context before continuing.
          </AlertDescription>
        </Alert>
        <ContentEmptyState
          description='The owner workspace needs a resolvable organization context before profile settings can load.'
          icon={Building2}
          title='No owner organization found'
        />
      </div>
    )
  }

  if (isUnavailable) {
    return (
      <SectionUnavailableCard
        action={{ label: 'Retry', onClick: () => void organizationQuery.refetch() }}
        description={getApiErrorMessage(
          organizationQuery.error,
          'Unable to load the organization profile right now.',
        )}
        title='Organization profile unavailable'
      />
    )
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>
              {pageCopy.title}
            </h1>
            {!isProfileSurface ? (
              <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                Owner workspace
              </Badge>
            ) : null}
            {organization ? (
              <Badge
                className={
                  organization.isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }
                variant='outline'
              >
                {organization.isActive ? 'Active' : 'Restricted read only'}
              </Badge>
            ) : null}
          </div>
          <p className='mt-1 max-w-2xl text-sm text-neutral-500'>{pageCopy.description}</p>
        </div>

        {!isProfileSurface ? (
          <Button asChild variant='outline'>
            <Link to='/owner/profile'>Back to profile</Link>
          </Button>
        ) : null}

        {organization ? (
          <div className='grid grid-cols-3 gap-3 rounded-2xl border border-neutral-200 bg-surface px-4 py-3 text-center shadow-sm'>
            <div>
              <p className='text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Restaurants
              </p>
              <p className='mt-1 text-lg font-semibold text-neutral-dark'>
                {organization.restaurantCount}
              </p>
            </div>
            <div>
              <p className='text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Managers
              </p>
              <p className='mt-1 text-lg font-semibold text-neutral-dark'>
                {organization.totalManagerCount}
              </p>
            </div>
            <div>
              <p className='text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Staff
              </p>
              <p className='mt-1 text-lg font-semibold text-neutral-dark'>
                {organization.totalStaffCount}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {!isProfileSurface ? (
        <Alert className='border-primary/20 bg-primary/5 text-neutral-dark [&>svg]:text-primary'>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Route wired for Sprint 10 navigation</AlertTitle>
          <AlertDescription>
            This destination is intentionally limited to owner-workspace reachability in subtask
            6.1. Detailed billing-status content and transfer-management controls are deferred to
            the next frontend subtasks.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className='border-neutral-200 bg-surface shadow-sm'>
        <CardHeader>
          <CardTitle>Owner Workspace Access</CardTitle>
          <CardDescription>
            Reach subscription status and ownership transfer from the profile surface without
            exposing payment execution or transfer-completion actions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OwnerWorkspaceNavigationCards activeSurface={activeSurface} isLoading={isLoading} />
        </CardContent>
      </Card>

      {notice ? (
        <Alert
          className={cn(
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 [&>svg]:text-emerald-700'
              : 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700',
          )}
        >
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      ) : null}

      {isRestricted ? (
        <Alert className='border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'>
          <CircleAlert className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>Restricted organization view</AlertTitle>
          <AlertDescription>
            This organization is inactive. The profile remains readable, but updates are blocked
            until the organization is reactivated.
          </AlertDescription>
        </Alert>
      ) : null}

      {isProfileSurface ? (
        <Card className='border-neutral-200 bg-surface shadow-sm'>
          <CardHeader>
            <CardTitle>Organization Details</CardTitle>
            <CardDescription>
              Name and description save atomically. There is no partial-save behavior on the
              organization profile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className='space-y-4'>
                <Skeleton className='h-4 w-32' />
                <Skeleton className='h-10 w-full' />
                <Skeleton className='h-4 w-40' />
                <Skeleton className='h-32 w-full rounded-2xl' />
              </div>
            ) : organization ? (
              <form className='space-y-5' onSubmit={handleSubmit}>
                <div className='space-y-2'>
                  <Label htmlFor='organization-name'>Organization Name</Label>
                  <Input
                    aria-invalid={Boolean(fieldErrors.name)}
                    disabled={isRestricted || updateOrganizationState.isLoading}
                    id='organization-name'
                    onChange={(event) => setName(event.target.value)}
                    value={name}
                  />
                  {fieldErrors.name ? (
                    <p className='text-sm font-medium text-destructive'>{fieldErrors.name}</p>
                  ) : null}
                </div>

                <div className='space-y-2'>
                  <Label htmlFor='organization-description'>Description</Label>
                  <textarea
                    aria-invalid={Boolean(fieldErrors.description)}
                    className={textareaClassName}
                    disabled={isRestricted || updateOrganizationState.isLoading}
                    id='organization-description'
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder='Describe the organization, its operating model, or its brand focus.'
                    value={description}
                  />
                  {fieldErrors.description ? (
                    <p className='text-sm font-medium text-destructive'>
                      {fieldErrors.description}
                    </p>
                  ) : null}
                </div>

                {submitErrorMessage ? (
                  <Alert variant='destructive'>
                    <CircleAlert className='h-4 w-4' aria-hidden='true' />
                    <AlertTitle>Unable to save organization changes</AlertTitle>
                    <AlertDescription>{submitErrorMessage}</AlertDescription>
                  </Alert>
                ) : null}

                <CardFooter className='justify-end px-0 pb-0'>
                  <Button
                    disabled={isRestricted || updateOrganizationState.isLoading}
                    type='submit'
                  >
                    {updateOrganizationState.isLoading ? (
                      <Loader2 className='h-4 w-4 animate-spin' />
                    ) : null}
                    Save Changes
                  </Button>
                </CardFooter>
              </form>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <Card className='border-dashed border-neutral-300 bg-surface shadow-sm'>
          <CardHeader>
            <CardTitle>{pageCopy.title} destination ready</CardTitle>
            <CardDescription>
              Navigation is in place and aligned with the owner canvas. The detailed surface stays
              deferred so subtask 6.1 does not leak payment execution or transfer-completion UI.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className='space-y-3'>
                <Skeleton className='h-4 w-48' />
                <Skeleton className='h-4 w-full' />
                <Skeleton className='h-4 w-5/6' />
              </div>
            ) : (
              <div className='space-y-3 text-sm leading-6 text-neutral-500'>
                <p>
                  {organization
                    ? `${organization.name} can now reach this owner workspace destination from both the profile surface and the sidebar.`
                    : 'This owner workspace destination is now reachable from both the profile surface and the sidebar.'}
                </p>
                <p>
                  The next subtask will replace this placeholder with the contract-bound read
                  surface for the active route.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
