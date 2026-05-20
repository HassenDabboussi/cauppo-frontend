import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation, useNavigate, type NavigateFunction } from 'react-router-dom'

import { useAuthSession } from '@/app/providers/auth-session-provider'
import {
  createAccessLostLoginNotice,
  createSessionExpiredLoginNotice,
  getRoleHomePath,
  resolvePostAuthPath,
  type PostAuthResolution,
  type PostAuthResolutionState,
} from '@/components/auth/auth-helpers'
import { AuthRecoveryDialog } from '@/components/auth/auth-recovery-dialog'
import { PostAuthResolutionShell } from '@/components/auth/post-auth-resolution-shell'
import { ActiveRoleLiveWebSocketController } from '@/features/auth/active-role-live-websocket-controller'
import { useLogout } from '@/hooks/use-logout'
import { ForbiddenShell } from '@/components/state/forbidden-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { AuthRole } from '@/contracts/rest/auth.contract'
import { cn } from '@/lib/utils'
import { CashierLayout } from '@/pages/cashier/cashier-layout'
import { KitchenLayout } from '@/pages/kitchen/kitchen-layout'
import { ManagerLayout } from '@/pages/manager/manager-layout'
import { OwnerLayout } from '@/pages/owner/owner-layout'
import { WaiterLayout } from '@/pages/waiter/waiter-layout'
import type { AuthRouteNotice } from '@/types/auth'

type PlaceholderProps = {
  eyebrow: string
  title: string
  routePath: string
  description: string
  supportingCopy: string
  skeletonCount?: number
}

type RoleBoundaryProps = {
  requiredRole: AuthRole
  children: ReactNode
}

type GuardRoleLabel = AuthRole | 'UNKNOWN'

type RouteIntentState = {
  returnToPath?: string | null
}

type AuthSessionFallbackShape = ReturnType<typeof useAuthSession>

function inferSelectedRole(session: AuthSessionFallbackShape, requiredRole?: AuthRole) {
  if (session.activeRole?.selectedRole) {
    return session.activeRole.selectedRole
  }

  if (!Array.isArray(session.roles) || session.roles.length === 0) {
    return null
  }

  if (!requiredRole) {
    return session.roles[0] ?? null
  }

  return (
    session.roles.find((role) => role.role.toUpperCase() === requiredRole.toUpperCase()) ?? null
  )
}

function inferRoleReady(session: AuthSessionFallbackShape, requiredRole?: AuthRole) {
  if (typeof session.isRoleReady === 'boolean') {
    return session.isRoleReady
  }

  if (!session.isAuthenticated) {
    return false
  }

  const selectedRole = inferSelectedRole(session, requiredRole)

  if (!selectedRole) {
    return false
  }

  if (requiredRole) {
    return selectedRole.role.toUpperCase() === requiredRole.toUpperCase()
  }

  return true
}

function resolvePostAuthResolutionFallback(
  session: AuthSessionFallbackShape,
  requiredRole?: AuthRole,
): PostAuthResolution {
  const candidate = session.postAuthResolution

  if (
    candidate &&
    typeof candidate === 'object' &&
    typeof candidate.state === 'string' &&
    Array.isArray(candidate.roles)
  ) {
    return candidate
  }

  const selectedRole = inferSelectedRole(session, requiredRole)
  const isRoleReady = inferRoleReady(session, requiredRole)

  return {
    state: session.isAuthenticated
      ? isRoleReady
        ? 'direct-land'
        : 'loading'
      : 'signed-out',
    destination: isRoleReady && selectedRole ? getRoleHomePath(selectedRole.role) : null,
    selectedRole,
    roles: session.roles ?? [],
  }
}

function buildForbiddenDescription(
  activeRole: GuardRoleLabel,
  requiredRole: AuthRole,
  activeContextName?: string | null,
) {
  const baseDescription = `You are signed in as ${activeRole}. This route requires the ${requiredRole} role.`

  if (activeRole !== 'MANAGER' || requiredRole !== 'OWNER') {
    return baseDescription
  }

  const contextCopy = activeContextName ? ` for the restaurant context ${activeContextName}` : ''

  return `${baseDescription} Manager access is scoped to a restaurant context${contextCopy}, while owner access requires organization-level scope.`
}

function useRouteGuard(requiredRole: AuthRole) {
  const session = useAuthSession()
  const { activeRole, hasRole, isAuthenticated, isInitialized } = session
  const isRoleReady = inferRoleReady(session, requiredRole)
  const fallbackSelectedRole = inferSelectedRole(session, requiredRole)

  const activeRoleLabel =
    activeRole?.selectedRole.role ?? fallbackSelectedRole?.role ?? 'UNKNOWN'
  const activeContextName =
    activeRole?.selectedRole.contextName ?? fallbackSelectedRole?.contextName

  return {
    forbiddenDescription: buildForbiddenDescription(
      activeRoleLabel,
      requiredRole,
      activeContextName,
    ),
    isAllowed:
      isRoleReady &&
      (hasRole(requiredRole) ||
        fallbackSelectedRole?.role.toUpperCase() === requiredRole.toUpperCase()),
    isAuthenticated,
    isInitialized,
    isRoleReady,
  }
}

function RoleBoundary({ requiredRole, children }: RoleBoundaryProps) {
  const location = useLocation()
  const { forbiddenDescription, isAllowed, isAuthenticated, isInitialized, isRoleReady } =
    useRouteGuard(requiredRole)
  const authSession = useAuthSession()
  const postAuthResolution = resolvePostAuthResolutionFallback(authSession, requiredRole)
  const returnToPath = `${location.pathname}${location.search}${location.hash}`

  if (!isInitialized) {
    return null
  }

  if (postAuthResolution.state === 'role-picker') {
    return <Navigate replace state={{ returnToPath }} to='/role-picker' />
  }

  if (postAuthResolution.state === 'expired-session') {
    return (
      <Navigate
        replace
        state={{
          authRouteNotice: createSessionExpiredLoginNotice(),
          returnToPath,
        }}
        to='/login'
      />
    )
  }

  if (
    postAuthResolution.state === 'loading' ||
    postAuthResolution.state === 'role-set-change' ||
    postAuthResolution.state === 'access-lost'
  ) {
    return <AuthRouteResolutionGate returnToPath={returnToPath} />
  }

  if (!isAuthenticated) {
    return <Navigate replace state={{ returnToPath }} to='/login' />
  }

  if (!isAllowed) {
    return <ForbiddenShell description={forbiddenDescription} />
  }

  return <>{children}</>
}

export function AppShell() {
  return (
    <div className='app-atmosphere min-h-screen bg-background text-neutral-dark'>
      <AuthRecoveryDialog />
      <ActiveRoleLiveWebSocketController />
      <Outlet />
    </div>
  )
}

export function AuthRouteShell() {
  const location = useLocation()
  const authSession = useAuthSession()
  const { isInitialized } = authSession
  const postAuthResolution = resolvePostAuthResolutionFallback(authSession)
  const returnToPath = (location.state as RouteIntentState | null)?.returnToPath ?? null

  if (!isInitialized) {
    return null
  }

  if (postAuthResolution.state === 'signed-out') {
    return <Outlet />
  }

  if (postAuthResolution.state === 'role-picker' && location.pathname === '/role-picker') {
    return <Outlet />
  }

  if (postAuthResolution.state === 'expired-session') {
    return (
      <Navigate
        replace
        state={{
          authRouteNotice: createSessionExpiredLoginNotice(),
          ...(returnToPath ? { returnToPath } : {}),
        }}
        to='/login'
      />
    )
  }

  if (postAuthResolution.state === 'role-picker') {
    return (
      <Navigate replace state={returnToPath ? { returnToPath } : undefined} to='/role-picker' />
    )
  }

  return <AuthRouteResolutionGate returnToPath={returnToPath} />
}

function AuthRouteResolutionGate({ returnToPath }: RouteIntentState) {
  const navigate = useNavigate()
  const { logout, isLoggingOut } = useLogout()
  const authSession = useAuthSession()
  const { clearRecoveryNotice, isAuthenticated } = authSession
  const isRoleReady = inferRoleReady(authSession)
  const postAuthResolution = resolvePostAuthResolutionFallback(authSession)

  if (postAuthResolution.state === 'direct-land' && isRoleReady && postAuthResolution.destination) {
    return (
      <Navigate
        replace
        to={resolvePostAuthPath({
          returnToPath,
          destination: postAuthResolution.destination,
        })}
      />
    )
  }

  return (
    <PostAuthResolutionShell
      primaryAction={getPrimaryResolutionAction({
        clearRecoveryNotice,
        isLoggingOut,
        logout,
        navigate,
        state: postAuthResolution.state,
      })}
      secondaryAction={getSecondaryResolutionAction({
        isAuthenticated,
        isLoggingOut,
        logout,
        state: postAuthResolution.state,
      })}
      selectedRole={postAuthResolution.selectedRole}
      state={normalizeResolutionState(postAuthResolution.state)}
    />
  )
}

function normalizeResolutionState(
  state: PostAuthResolutionState,
): Extract<
  PostAuthResolutionState,
  'loading' | 'role-set-change' | 'direct-land' | 'access-lost' | 'expired-session'
> {
  if (
    state === 'loading' ||
    state === 'role-set-change' ||
    state === 'direct-land' ||
    state === 'access-lost' ||
    state === 'expired-session'
  ) {
    return state
  }

  return 'loading'
}

function getPrimaryResolutionAction(input: {
  state: PostAuthResolutionState
  isLoggingOut: boolean
  logout: (options?: { notice?: AuthRouteNotice }) => Promise<void>
  navigate: NavigateFunction
  clearRecoveryNotice: () => void
}) {
  if (input.state === 'access-lost') {
    return {
      label: 'Sign in again',
      onClick: () => input.logout({ notice: createAccessLostLoginNotice() }),
      pending: input.isLoggingOut,
    }
  }

  if (input.state === 'expired-session') {
    return {
      label: 'Go to login',
      onClick: () => {
        input.clearRecoveryNotice()
        input.navigate('/login', {
          replace: true,
          state: { authRouteNotice: createSessionExpiredLoginNotice() },
        })
      },
    }
  }

  return undefined
}

function getSecondaryResolutionAction(input: {
  state: PostAuthResolutionState
  isAuthenticated: boolean
  isLoggingOut: boolean
  logout: () => Promise<void>
}) {
  if (!input.isAuthenticated) {
    return undefined
  }

  if (input.state === 'access-lost' || input.state === 'expired-session') {
    return {
      label: 'Log out',
      onClick: () => input.logout(),
      pending: input.isLoggingOut,
    }
  }

  return undefined
}

export function CustomerRouteShell() {
  return (
    <RoleBoundary requiredRole='CUSTOMER'>
      <Outlet />
    </RoleBoundary>
  )
}

export function CashierRouteShell() {
  return (
    <RoleBoundary requiredRole='CASHIER'>
      <CashierLayout />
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

export function WaiterRouteShell() {
  return (
    <RoleBoundary requiredRole='WAITER'>
      <WaiterLayout />
    </RoleBoundary>
  )
}

export function KitchenRouteShell() {
  return (
    <RoleBoundary requiredRole='CHEF'>
      <KitchenLayout />
    </RoleBoundary>
  )
}

export function RoutePlaceholder({
  eyebrow,
  title,
  routePath,
  description,
  supportingCopy,
  skeletonCount = 3,
}: PlaceholderProps) {
  return (
    <div className='fade-up space-y-5'>
      <div className='flex flex-wrap items-center gap-3'>
        <span className='rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary'>
          {eyebrow}
        </span>
        <span className='text-sm text-muted-foreground'>{routePath}</span>
      </div>
      <Card className='border-border/70 bg-surface/95 shadow-lg'>
        <CardHeader className='space-y-3'>
          <CardTitle className='text-2xl font-bold tracking-tight text-neutral-dark'>
            {title}
          </CardTitle>
          <CardDescription className='text-base leading-relaxed text-muted-foreground'>
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-6'>
          <Alert>
            <ArrowRight className='size-4' />
            <AlertTitle>Coming Soon</AlertTitle>
            <AlertDescription>{supportingCopy}</AlertDescription>
          </Alert>
          <div className='grid gap-4 md:grid-cols-2'>
            {Array.from({ length: skeletonCount }, (_, index) => ({
              classIndex: index,
              key: `${routePath}-skeleton-${index + 1}`,
            })).map((skeleton) => (
              <Card
                className={cn(
                  'border-border/70 bg-muted/70 shadow-none',
                  skeletonCount % 2 === 1 &&
                    skeleton.classIndex === skeletonCount - 1 &&
                    'md:col-span-2',
                )}
                key={skeleton.key}
              >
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
