import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { UsersProvider } from '@gym-pilot/shared'
import { GoogleAnalytics } from './components/GoogleAnalytics.tsx'
import { AuthProvider } from './auth/AuthContext.tsx'
import { getSupabaseClient, logger } from '@gym-pilot/shared'
import ErrorBoundary from './components/ErrorBoundary.tsx'

/**
 * Restores the saved Supabase session at start-up. Failures are only logged.
 */
async function initializeSupabaseAuth() {
  const client = getSupabaseClient()

  if (!client) {
    return
  }

  const { error } = await client.auth.getSession()

  if (error) {
    logger.error('Supabase session initialization failed', error)
  }
}

void initializeSupabaseAuth()

/**
 * The app's own <Routes> live inside App. A single catch-all route wraps it in
 * a data router so pages can use useBlocker (see UnsavedChangesPrompt).
 */
function Root() {
  return (
    <ErrorBoundary>
      <GoogleAnalytics />
      <UsersProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </UsersProvider>
    </ErrorBoundary>
  )
}

const router = createHashRouter([{ path: '*', element: <Root /> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
