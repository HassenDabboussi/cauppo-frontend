import type { PropsWithChildren } from 'react'
import { Provider } from 'react-redux'

import { AuthSessionProvider, useAuthSession } from '@/app/providers/auth-session-provider'
import { LoadingShell } from '@/components/state/loading-shell'
import { store } from '@/store/store'

function AppInitializationGate({ children }: PropsWithChildren) {
  const { isInitialized } = useAuthSession()

  if (!isInitialized) {
    return <LoadingShell />
  }

  return <>{children}</>
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <Provider store={store}>
      <AuthSessionProvider>
        <AppInitializationGate>{children}</AppInitializationGate>
      </AuthSessionProvider>
    </Provider>
  )
}
