import { RouterProvider } from 'react-router-dom'

import { LoadingShell } from '@/components/state/loading-shell'
import { appRouter } from '@/routes/app-router'

function App() {
  return <RouterProvider fallbackElement={<LoadingShell />} router={appRouter} />
}

export default App
