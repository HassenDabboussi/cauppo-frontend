import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Outlet } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ForbiddenShell } from '@/components/state/forbidden-shell'
import { LoadingShell } from '@/components/state/loading-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { ManagerLayout } from '@/pages/manager/manager-layout'
import { OwnerLayout } from '@/pages/owner/owner-layout'

type PlaceholderProps = {
  eyebrow: string
  title: string
  routePath: string
  description: string
  supportingCopy: string
  skeletonCount?: number
}

type RoleBoundaryProps = {
  requiredRole: string
  children: ReactNode
}

function RoleBoundary({ requiredRole, children }: RoleBoundaryProps) {
  const { hasRole, isAuthenticated, isInitialized, roles } = useAuthSession()

  if (!isInitialized) {
    return <LoadingShell />
  }

  if (!isAuthenticated || roles.length === 0 || !hasRole(requiredRole)) {
    return <ForbiddenShell description={`The ${requiredRole.toLowerCase()} route family is registered, but the current session does not carry that role.`} />
  }

  return <>{children}</>
}

export function AppShell() {
  return (
    <div className='app-atmosphere min-h-screen bg-background text-neutral-dark'>
      <Outlet />
    </div>
  )
}

export function AuthRouteShell() {
  return <Outlet />
}

export function CustomerRouteShell() {
  return (
    <RoleBoundary requiredRole='CUSTOMER'>
      <Outlet />
    </RoleBoundary>
  )
}

export function ManagerRouteShell() {
  return (
    <RoleBoundary requiredRole='MANAGER'>
      <ManagerLayout />
    </RoleBoundary>
  )
}

export function OwnerRouteShell() {
  return (
    <RoleBoundary requiredRole='OWNER'>
      <OwnerLayout />
    </RoleBoundary>
  )
}

export function RoutePlaceholder({ eyebrow, title, routePath, description, supportingCopy, skeletonCount = 3 }: PlaceholderProps) {
  return (
    <div className='fade-up space-y-5'>
      <div className='flex flex-wrap items-center gap-3'>
        <span className='rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary'>{eyebrow}</span>
        <span className='text-sm text-muted-foreground'>{routePath}</span>
      </div>
      <Card className='border-border/70 bg-surface/95 shadow-lg'>
        <CardHeader className='space-y-3'>
          <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>{title}</CardTitle>
          <CardDescription className='text-base leading-relaxed text-muted-foreground'>{description}</CardDescription>
        </CardHeader>
        <CardContent className='space-y-6'>
          <Alert>
            <ArrowRight className='size-4' />
            <AlertTitle>Coming Soon</AlertTitle>
            <AlertDescription>{supportingCopy}</AlertDescription>
          </Alert>
          <div className='grid gap-4 md:grid-cols-2'>
            {Array.from({ length: skeletonCount }).map((_, index) => (
              <Card className={cn('border-border/70 bg-muted/70 shadow-none', skeletonCount % 2 === 1 && index === skeletonCount - 1 && 'md:col-span-2')} key={`${routePath}-${index}`}>
                <CardHeader className='space-y-3'>
                  <Skeleton className='h-5 w-2/5' />
                  <Skeleton className='h-4 w-4/5' />
                </CardHeader>
                <CardContent className='space-y-3'>
                  <Skeleton className='h-4 w-full' />
                  <Skeleton className='h-4 w-3/4' />
                  <Skeleton className='h-10 w-full rounded-xl' />
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}