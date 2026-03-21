import { AppShell } from './app/app-shell'
import { AppProviders } from './app/providers'

function App() {
  return (
    <AppProviders>
      <AppShell />
    </AppProviders>
  )
}

export default App