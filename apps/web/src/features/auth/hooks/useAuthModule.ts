import {
  getSupabaseClient,
  isOffline,
  logger,
  recordSupabaseUserActivity,
  signInWithPassword,
  signOutFromSupabase,
} from '@gym-pilot/shared'
import type { User, UserRole } from '@gym-pilot/types'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { shouldPersistAuthSession } from '../../../auth/authPersistence'
import {
  resolveIsAuthenticated,
  resolvePersistedUserId, // This function is used for persisting the user ID
} from '../domain/authState' // Moved from authTransitions to authState
import {
  resolveAuthAccessState, // These functions are for resolving/transitioning auth state
  resolveAuthUserApplicationNameUpdate,
  resolveAuthUserGymBrandUpdate,
  resolveAuthUserGymNameUpdate,
  resolveAuthUserProfileNameUpdate,
} from '../domain/authTransitions' // Moved from authSession to authTransitions
import type { AuthUser } from '../domain/authTypes'
import { keepKnownRoles } from '../domain/knownRoles'
import {
  // These are correctly from authSession, dealing with Supabase interaction
  resolveSupabaseAuthUser,
  updateApplicationNameOnSupabase,
  updateGymBrandOnSupabase,
  updateGymNameOnSupabase,
  updateProfileNameOnSupabase,
} from '../services/authSession'
import {
  persistCurrentUserId,
  persistLogoutPending,
  persistSession,
  readLogoutPending,
  readStoredSession,
} from '../services/authStorage'

type SessionCheck =
  { reachable: true; user: AuthUser | null } | { reachable: false }

/**
 * Checks the session with Supabase. When Supabase cannot be reached, the result
 * says so, and the signed-in user is kept rather than signed out.
 */
async function checkSupabaseSession(users: User[]): Promise<SessionCheck> {
  if (isOffline()) {
    return { reachable: false }
  }

  try {
    return { reachable: true, user: await resolveSupabaseAuthUser(users) }
  } catch (error) {
    logger.warn('[Auth] Supabase is unreachable; keeping local session', error)
    return { reachable: false }
  }
}

/**
 * Holds the auth state: loads the saved session, keeps it in step with Supabase
 * and provides the auth actions.
 */
export function useAuthModule(users: User[]) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const userRef = useRef<AuthUser | null>(null)
  const hasHydratedSessionRef = useRef(false)
  const hadAuthenticatedUserRef = useRef(false)

  const hydrateSession = useCallback(async () => {
    const storedUser = await readStoredSession()

    if (storedUser) {
      userRef.current = storedUser
      setUser(storedUser)
      hadAuthenticatedUserRef.current = true
      persistCurrentUserId(storedUser.id)
      setIsReady(true)
    }

    // Always validate against Supabase to detect sessions that expired between visits
    const check = await checkSupabaseSession(users)

    setIsReady(true)

    if (!check.reachable) {
      hasHydratedSessionRef.current = true
      return
    }

    const supabaseUser =
      check.user && keepKnownRoles(check.user, userRef.current, users)

    if (supabaseUser) {
      userRef.current = supabaseUser
      setUser(supabaseUser)
      hadAuthenticatedUserRef.current = true
      persistCurrentUserId(supabaseUser.id)
    } else if (storedUser) {
      // Stored session is stale – Supabase reports no valid session
      userRef.current = null
      setUser(null)
      persistCurrentUserId(null)
      setSessionExpired(true)
    }

    hasHydratedSessionRef.current = true
  }, [users])

  const refreshSupabaseSession = useCallback(async () => {
    if (readLogoutPending()) {
      logger.info(
        '[Auth] Skipping Supabase session sync while logout is pending',
      )
      return
    }

    const check = await checkSupabaseSession(users)

    if (!check.reachable) {
      return
    }

    const supabaseUser =
      check.user && keepKnownRoles(check.user, userRef.current, users)

    if (supabaseUser) {
      if (JSON.stringify(userRef.current) !== JSON.stringify(supabaseUser)) {
        userRef.current = supabaseUser
        setUser(supabaseUser)
      }
      hadAuthenticatedUserRef.current = true
      persistCurrentUserId(supabaseUser.id)
      return
    }

    if (userRef.current) {
      // Supabase reports no active session – clear stale user state
      userRef.current = null
      setUser(null)
      persistCurrentUserId(null)
      setSessionExpired(true)
    }
  }, [users])

  const persistAuthState = useCallback(async () => {
    if (
      !shouldPersistAuthSession(
        hasHydratedSessionRef.current,
        user,
        hadAuthenticatedUserRef.current,
      )
    ) {
      return
    }

    await persistSession(user)
  }, [user])

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      try {
        const response = await signInWithPassword(email, password)

        if (response.error) {
          logger.error('[AuthModule] Sign-in failed:', response.error)
          // Supabase errors often have a 'message' property
          throw new Error(response.error.message || 'Sign-in failed')
        }

        // After successful sign-in, resolve the AuthUser from the new session
        // resolveSupabaseAuthUser will fetch the current session and user from Supabase
        // and map it to our AuthUser type, also checking for access blocking.
        const nextUser = await resolveSupabaseAuthUser(users)

        if (!nextUser) {
          logger.error(
            '[AuthModule] Failed to resolve AuthUser after successful sign-in. This might indicate an issue with user data or access blocking.',
          )
          throw new Error('Failed to retrieve user information after login.')
        }

        userRef.current = nextUser
        hadAuthenticatedUserRef.current = true
        persistCurrentUserId(resolvePersistedUserId(nextUser))
        setUser(nextUser)

        void recordSupabaseUserActivity('login', {}, nextUser.id, nextUser.name)
        return true
      } catch (error: unknown) {
        // Catch any error from signInWithPassword or resolveSupabaseAuthUser
        logger.error('[AuthModule] Login process failed:', error)
        if (error instanceof Error) {
          throw error // Re-throw the error so the calling component (LoginPage) can handle it
        }
        throw new Error('An unknown error occurred during login.')
      }
    },
    [users],
  )

  const hasAccess = useCallback(
    (requiredRole: UserRole | UserRole[]) => {
      const accessState = resolveAuthAccessState(user, requiredRole)
      return accessState.hasAccess
    },
    [user],
  )

  const isAuthenticated = useMemo(() => resolveIsAuthenticated(user), [user])

  // Subscribe to Supabase auth state changes so that server-side session
  // expiry, token revocation, and cross-tab sign-outs are detected promptly.
  useEffect(() => {
    let client: ReturnType<typeof getSupabaseClient> | null = null

    try {
      client = getSupabaseClient()
    } catch {
      return
    }

    if (!client) {
      return
    }

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !readLogoutPending()) {
        userRef.current = null
        setUser(null)
        persistCurrentUserId(null)
        setSessionExpired(true)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const logout = useCallback(
    async (redirectTo?: string) => {
      const currentUserId = user?.id
      const currentFriendlyName = user?.name

      persistLogoutPending(true)
      persistCurrentUserId(null)
      userRef.current = null
      setUser(null)
      hasHydratedSessionRef.current = true

      if (currentUserId) {
        await recordSupabaseUserActivity(
          'logout',
          {},
          currentUserId,
          currentFriendlyName,
        )
      }

      // Explicitly persist null session to trigger removal from IndexedDB and Supabase
      await persistSession(null)

      await signOutFromSupabase()
      persistLogoutPending(false)

      if (redirectTo) {
        globalThis.location.assign(redirectTo)
      }
    },
    [user],
  )

  const updateProfileName = useCallback(
    async (friendlyName: string) => {
      const nextState = resolveAuthUserProfileNameUpdate(user, friendlyName)

      if (!nextState) {
        return
      }

      setUser(nextState.user)
      persistCurrentUserId(nextState.persistedUserId)
      await updateProfileNameOnSupabase(nextState.user, friendlyName)
    },
    [user],
  )

  const updateApplicationName = useCallback(
    async (applicationName: string) => {
      const nextState = resolveAuthUserApplicationNameUpdate(
        user,
        applicationName,
      )

      if (!nextState) {
        return
      }

      userRef.current = nextState.user
      setUser(nextState.user)
      persistCurrentUserId(nextState.persistedUserId)
      await updateApplicationNameOnSupabase(nextState.user, applicationName)
    },
    [user],
  )

  const updateGymBrand = useCallback(
    async (gymBrand: string) => {
      const nextState = resolveAuthUserGymBrandUpdate(user, gymBrand)

      if (!nextState) {
        return
      }

      userRef.current = nextState.user
      setUser(nextState.user)
      persistCurrentUserId(nextState.persistedUserId)
      await updateGymBrandOnSupabase(nextState.user, gymBrand)
      if (nextState.isVirginBrand) {
        await updateGymNameOnSupabase(
          nextState.user,
          nextState.previousGymName ?? '',
          gymBrand,
        )
      }
    },
    [user],
  )

  const updateGymName = useCallback(
    async (gymName: string, gymBrand?: string | null) => {
      const nextState = resolveAuthUserGymNameUpdate(user, gymName, gymBrand)

      if (!nextState) {
        return
      }

      userRef.current = nextState.user
      setUser(nextState.user)
      persistCurrentUserId(nextState.persistedUserId)
      await updateGymNameOnSupabase(
        nextState.user,
        gymName,
        gymBrand ?? nextState.user.gymBrand ?? null,
      )
    },
    [user],
  )

  return {
    user,
    setUser,
    isAuthenticated,
    isReady,
    sessionExpired,
    hydrateSession,
    refreshSupabaseSession,
    persistAuthState,
    login,
    hasAccess,
    logout,
    updateProfileName,
    updateApplicationName,
    updateGymBrand,
    updateGymName,
  }
}
