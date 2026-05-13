import { Suspense } from 'react'
import { RouterProvider } from 'react-router-dom'

import { appRouter } from '@/routes/app-router'

function App() {
  return (
    <Suspense fallback={null}>
      <RouterProvider fallbackElement={null} router={appRouter} />
    </Suspense>
  )
}

export default App
