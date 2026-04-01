import type { ReactNode } from 'react'
import {
  ArrowRight,
  Building2,
  ChartColumnBig,
  ClipboardList,
  Crown,
  Home,
  LayoutDashboard,
  LogIn,
  ScanLine,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import { ForbiddenShell } from '@/components/state/forbidden-shell'
import { LoadingShell } from '@/components/state/loading-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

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

function BrandMark({ subtitle }: { subtitle: string }) {
  return (
    <Link className='inline-flex items-center gap-3 rounded-full border border-border/70 bg-surface/90 px-4 py-2 text-sm font-medium text-neutral-dark shadow-sm transition-colors hover:bg-muted' to='/login'>
      <span className='flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground'>C</span>
      <span className='flex flex-col items-start leading-tight'>
        <span className='text-base font-semibold text-primary'>Cauppo</span>
        <span className='text-xs uppercase tracking-[0.2em] text-muted-foreground'>{subtitle}</span>
      </span>
    </Link>
  )
}

function AccountMenu() {
  const { primaryRoleLabel, roles } = useAuthSession()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className='rounded-full border border-border/70 bg-surface/80' size='icon' variant='ghost'>
          <Avatar className='size-9'>
            <AvatarFallback>{primaryRoleLabel.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuLabel>
          <div className='flex flex-col'>
            <span className='font-semibold text-neutral-dark'>{primaryRoleLabel}</span>
            <span className='text-xs font-normal text-muted-foreground'>{roles.length > 0 ? `${roles.length} role context${roles.length > 1 ? 's' : ''}` : 'Shared shell placeholder session'}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className='my-1' />
        <DropdownMenuItem asChild>
          <Link to='/role-picker'>Switch Role</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to='/login'>Sign In Flow</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ShellNavLink({ icon: Icon, label, to }: { icon: typeof Home; label: string; to: string }) {
  return (
    <Button asChild className='justify-start rounded-xl px-3' variant='ghost'>
      <NavLink
        className={({ isActive }) =>
          cn(
            'flex w-full items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-neutral-dark',
            isActive && 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground',
          )
        }
        to={to}
      >
        <Icon className='size-4' />
        <span>{label}</span>
      </NavLink>
    </Button>
  )
}

function RoleBoundary({ requiredRole, children }: RoleBoundaryProps) {
  const { hasRole, isInitialized, roles } = useAuthSession()

  if (!isInitialized) {
    return <LoadingShell />
  }

  if (roles.length > 0 && !hasRole(requiredRole)) {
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
  return (
    <div className='min-h-screen px-4 py-10 md:px-8'>
      <div className='mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]'>
        <Card className='fade-up hidden border-border/70 bg-surface/95 shadow-xl lg:block'>
          <CardHeader className='space-y-6'>
            <BrandMark subtitle='Shared Access' />
            <div className='space-y-3'>
              <CardTitle className='text-4xl font-bold tracking-tight text-neutral-dark'>App shell and routed shared states are ready.</CardTitle>
              <CardDescription className='max-w-xl text-base leading-relaxed text-muted-foreground'>Sprint 8 starts by replacing the title-only shell with stable provider boundaries, shared route states, and placeholder screens that later tasks can attach real contracts to.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className='space-y-6'>
            <Alert>
              <ShieldCheck className='size-4' />
              <AlertTitle>Provider boundary in place</AlertTitle>
              <AlertDescription>RTK Query, auth-session context, and the Router data API now have a dedicated mount surface for shared routed states.</AlertDescription>
            </Alert>
            <div className='grid gap-4 md:grid-cols-2'>
              <Card className='border-border/70 bg-muted/70 shadow-none'>
                <CardHeader className='pb-3'>
                  <CardTitle className='text-lg'>Auth routes</CardTitle>
                  <CardDescription>Login, register, and role selection are centered for mobile-first handoff.</CardDescription>
                </CardHeader>
              </Card>
              <Card className='border-border/70 bg-muted/70 shadow-none'>
                <CardHeader className='pb-3'>
                  <CardTitle className='text-lg'>Shared route states</CardTitle>
                  <CardDescription>Loading, forbidden, recoverable-error, and 404 surfaces are reusable across every route family.</CardDescription>
                </CardHeader>
              </Card>
            </div>
            <div className='grid gap-3'>
              <Skeleton className='h-4 w-4/5' />
              <Skeleton className='h-4 w-3/5' />
              <Skeleton className='h-12 w-full rounded-xl' />
            </div>
          </CardContent>
        </Card>
        <section className='fade-up mx-auto flex w-full max-w-md items-center'>
          <Outlet />
        </section>
      </div>
    </div>
  )
}

export function CustomerRouteShell() {
  const location = useLocation()

  return (
    <RoleBoundary requiredRole='CUSTOMER'>
      <div className='min-h-screen bg-background'>
        <header className='sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur'>
          <div className='mx-auto flex max-w-5xl items-center gap-3 px-4 py-4 md:px-8'>
            <BrandMark subtitle='Customer' />
            <div className='ml-auto flex items-center gap-2'>
              <Button asChild className='hidden sm:inline-flex' variant='outline'>
                <Link to='/role-picker'>Change Role</Link>
              </Button>
              <AccountMenu />
            </div>
          </div>
        </header>
        <main className='mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8'>
          <Outlet />
        </main>
        <nav className='fixed inset-x-0 bottom-0 z-20 border-t border-border/70 bg-surface/95 px-4 py-3 backdrop-blur md:hidden'>
          <div className='mx-auto grid max-w-5xl grid-cols-3 gap-2'>
            <ShellNavLink icon={ScanLine} label='Session' to={location.pathname} />
            <ShellNavLink icon={Users} label='Roles' to='/role-picker' />
            <ShellNavLink icon={LogIn} label='Login' to='/login' />
          </div>
        </nav>
      </div>
    </RoleBoundary>
  )
}

export function ManagerRouteShell() {
  return (
    <RoleBoundary requiredRole='MANAGER'>
      <div className='min-h-screen bg-background md:grid md:grid-cols-[17rem_1fr]'>
        <aside className='border-b border-border/70 bg-surface/90 md:border-b-0 md:border-r'>
          <div className='flex h-full flex-col gap-6 px-4 py-6 md:sticky md:top-0 md:px-6'>
            <BrandMark subtitle='Manager' />
            <Card className='border-border/70 bg-muted/70 shadow-none'>
              <CardHeader className='space-y-2'>
                <CardTitle className='text-lg'>Overview shell</CardTitle>
                <CardDescription>Tablet-first analytics scaffolding with a stable left navigation boundary.</CardDescription>
              </CardHeader>
            </Card>
            <nav className='grid gap-2'>
              <ShellNavLink icon={LayoutDashboard} label='Overview' to='/manager/overview' />
              <ShellNavLink icon={Users} label='Role Picker' to='/role-picker' />
              <ShellNavLink icon={LogIn} label='Login' to='/login' />
            </nav>
            <Separator className='my-2' />
            <div className='mt-auto flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/70 p-3'>
              <div>
                <p className='text-sm font-medium text-neutral-dark'>Route family</p>
                <p className='text-xs text-muted-foreground'>Manager placeholders attach here next.</p>
              </div>
              <AccountMenu />
            </div>
          </div>
        </aside>
        <main className='px-4 py-6 md:px-8'>
          <Outlet />
        </main>
      </div>
    </RoleBoundary>
  )
}

export function OwnerRouteShell() {
  return (
    <RoleBoundary requiredRole='OWNER'>
      <div className='min-h-screen bg-background'>
        <header className='border-b border-border/70 bg-surface/90 backdrop-blur'>
          <div className='mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 md:px-8'>
            <div className='flex items-center gap-3'>
              <BrandMark subtitle='Owner' />
              <div className='ml-auto'>
                <AccountMenu />
              </div>
            </div>
            <nav className='flex flex-wrap items-center gap-2'>
              <ShellNavLink icon={Crown} label='Overview' to='/owner/overview' />
              <ShellNavLink icon={Building2} label='Role Picker' to='/role-picker' />
              <ShellNavLink icon={LogIn} label='Login' to='/login' />
            </nav>
          </div>
        </header>
        <main className='mx-auto max-w-6xl px-4 py-6 md:px-8'>
          <Outlet />
        </main>
      </div>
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