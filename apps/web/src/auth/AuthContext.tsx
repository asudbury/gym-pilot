import { DexiePersistence, logger, useUsers } from '@gym-pilot/shared'
import type { UserRole } from '@gym-pilot/types'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useNavigate } from 'react-router-dom'
import type { AuthUser } from '../features/auth/domain/authTypes'
import { isUserAccessBlocked } from '../features/auth/domain/authTypes'
import { getHashHomeUrl } from '../features/auth/domain/authUtils'
import {
  persistThemePreference,
  readStoredThemePreference,
  type ThemePreference,
} from '../features/auth/domain/uiPreferences'
import { useAuthModule } from '../features/auth/hooks/useAuthModule'

type AuthContextValue = {
  user: AuthUser | null
  isAuthenticated: boolean
  /** False until the saved session has been checked after the app opens. */
  isReady: boolean
  themePreference: 'light' | 'dark'
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
  updateProfileName: (friendlyName: string) => Promise<void>
  updateApplicationName: (applicationName: string) => Promise<void>
  updateGymBrand: (gymBrand: string) => Promise<void>
  updateGymName: (gymName: string, gymBrand?: string | null) => Promise<void>
  setThemePreference: (theme: 'light' | 'dark') => void
  hasAccess: (requiredRole: UserRole | UserRole[]) => boolean
}

type AuthProviderProps = {
  children: ReactNode
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const persistence = new DexiePersistence()

/** Provides the signed-in user and the auth actions to the app. */
export function AuthProvider({ children }: Readonly<AuthProviderProps>) {
  const { users } = useUsers()
  const navigate = useNavigate()
  const {
    user,
    isReady,
    sessionExpired,
    hydrateSession,
    refreshSupabaseSession,
    persistAuthState,
    login,
    hasAccess,
    logout: logoutFromModule,
    updateProfileName: updateProfileNameInModule,
    updateApplicationName: updateApplicationNameInModule,
    updateGymBrand: updateGymBrandInModule,
    updateGymName: updateGymNameInModule,
  } = useAuthModule(users)
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    readStoredThemePreference(),
  )

  useEffect(() => {
    if (sessionExpired) {
      void navigate('/login')
    }
  }, [sessionExpired, navigate])

  useEffect(() => {
    const handleAuthStateChanged = () => {
      void refreshSupabaseSession()
    }

    globalThis.addEventListener(
      'gym-pilot-auth-updated',
      handleAuthStateChanged,
    )
    // Session checks are skipped while offline, so run one on reconnecting.
    globalThis.addEventListener('online', handleAuthStateChanged)

    void hydrateSession()
    void refreshSupabaseSession()

    return () => {
      globalThis.removeEventListener(
        'gym-pilot-auth-updated',
        handleAuthStateChanged,
      )
      globalThis.removeEventListener('online', handleAuthStateChanged)
    }
  }, [hydrateSession, refreshSupabaseSession])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshSupabaseSession()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [refreshSupabaseSession])

  useEffect(() => {
    void persistAuthState()
  }, [persistAuthState])

  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }

    document.documentElement.classList.toggle(
      'dark',
      themePreference === 'dark',
    )
    document.documentElement.style.colorScheme = themePreference
    persistThemePreference(themePreference)
  }, [themePreference])

  const handleLogin = async (email: string, password: string) => {
    logger.info('[Auth] Login requested', { email })
    const success = await login(email, password)
    return success
  }

  const logout = () => {
    logger.info('[Auth] Logout requested')
    // Delete the profile record from IndexedDB
    if (user?.id) {
      const profileKey = `profile:${user.id}`
      void persistence
        .remove(profileKey)
        .then(() => {
          logger.info(`[Auth] Deleted profile record for user ${user.id}`)
        })
        .catch((error) => {
          logger.error(
            `[Auth] Failed to delete profile record for user ${user.id}`,
            error,
          )
        })
    }
    void logoutFromModule(getHashHomeUrl())
  }

  const updateProfileName = async (friendlyName: string) => {
    if (!user) {
      return
    }

    await updateProfileNameInModule(friendlyName)
  }

  const updateApplicationName = async (applicationName: string) => {
    if (!user) {
      return
    }

    await updateApplicationNameInModule(applicationName)
  }

  const updateGymBrand = async (gymBrand: string) => {
    if (!user) {
      return
    }

    await updateGymBrandInModule(gymBrand)
  }

  const updateGymName = async (gymName: string, gymBrand?: string | null) => {
    if (!user) {
      return
    }

    await updateGymNameInModule(gymName, gymBrand)
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && !isUserAccessBlocked(user)),
      isReady,
      themePreference,
      login: handleLogin,
      logout,
      updateProfileName,
      updateApplicationName,
      updateGymBrand,
      updateGymName,
      setThemePreference,
      hasAccess,
    }),
    [user, isReady, themePreference],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Returns the auth state and actions. Throws outside an `AuthProvider`. */
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}
