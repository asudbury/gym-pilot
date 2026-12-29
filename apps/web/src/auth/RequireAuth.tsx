import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { UserRole } from '@gym-pilot/types'
import { useAuth } from './AuthContext'
import { isPublicRoute } from './publicAccess'
import { AUTH_PROTECTION_ENABLED } from './config'
import { useRequireAuthGuards } from './useRequireAuthGuards'

type RequireAuthProps = {
  requiredRole?: UserRole | UserRole[]
  requireClubId?: boolean
}

/**
 * Route guard. Redirects visitors to the login page, and signed-in users to the
 * terms, password or home page when they have not accepted the terms, must
 * change their password, or lack the required role or club.
 */
export function RequireAuth({
  requiredRole,
  requireClubId = false,
}: Readonly<RequireAuthProps>) {
  const { isAuthenticated, isReady, hasAccess, user } = useAuth()
  const location = useLocation()
  const { termsAccepted, mustChangePassword, isChecking } =
    useRequireAuthGuards()

  if (!AUTH_PROTECTION_ENABLED || isPublicRoute(location.pathname)) {
    return <Outlet />
  }

  // Wait for the saved session, or a signed-in user is sent to log in again
  if (!isReady) {
    return null
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  const mustAcceptTerms =
    user?.id &&
    location.pathname !== '/welcome' &&
    !isChecking &&
    termsAccepted === false
  if (mustAcceptTerms) {
    const returnTo = `${location.pathname}${location.search}`
    return (
      <Navigate
        to={`/welcome?returnTo=${encodeURIComponent(returnTo)}`}
        replace
      />
    )
  }

  // If the profile requires a password change, force the reset page.
  if (
    user?.id &&
    mustChangePassword &&
    location.pathname !== '/reset-password'
  ) {
    return <Navigate to="/reset-password" replace state={{ from: location }} />
  }

  if (user?.id && isChecking) {
    return null
  }

  const lacksRole = requiredRole && !hasAccess(requiredRole)
  const lacksClubId = requireClubId && !user?.gymName?.trim()
  if (lacksRole || lacksClubId) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
