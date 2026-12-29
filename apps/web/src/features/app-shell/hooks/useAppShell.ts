import {
  findExerciseById,
  getSupabaseClient,
  logger,
  useUsers,
} from '@gym-pilot/shared'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../auth/AuthContext'
import { useDeviceType } from '../../visibility/hooks/useDeviceType'
import { HOME_FILTER_KEY } from '../../../constants/storageKeys'
import { isVisibleForTierAndDevice } from '../../../features/visibility/domain/tierDeviceVisibility'
import { getExercisePath } from '../../../utils/exerciseRouteUtils'
import { formatLabel } from '../../../utils/formatUtils'
import { navigationMeta } from '../../../utils/navigationMeta'
import {
  buildNavigationMenuItems,
  type NavigationMenuListItem,
} from '../../../utils/navigationUtils'
import { getHashHomeUrl } from '../../auth/domain/authUtils'
import {
  normalizeHomeFilters,
  sortQuickLinks,
  type HomeFilters,
  type QuickLink,
} from '../../favourites/domain/quickLinks'
import { useFavouritesFeature } from '../../favourites/hooks/useFavouritesFeature'
import { routeVisibilityRules } from './routeVisibility'
import { useBroadcastMessage } from './useBroadcastMessage'
import { useInstallHint } from './useInstallHint'
import { useMustChangePassword } from './useMustChangePassword'

const DEFAULT_HOME_FILTERS: HomeFilters = {
  searchTerm: '',
  selectedCategory: null,
  showImages: true,
}

/** The home page filters saved for this tab, or the defaults. */
function readStoredHomeFilters(): HomeFilters {
  if (typeof window === 'undefined') {
    return DEFAULT_HOME_FILTERS
  }

  const savedFilters = globalThis.sessionStorage.getItem(HOME_FILTER_KEY)
  if (!savedFilters) {
    return DEFAULT_HOME_FILTERS
  }

  try {
    return normalizeHomeFilters(
      JSON.parse(savedFilters) as Partial<HomeFilters>,
    )
  } catch {
    globalThis.sessionStorage.removeItem(HOME_FILTER_KEY)
    return DEFAULT_HOME_FILTERS
  }
}

/** On the Supabase sign-in callback route, swaps the code for a session and goes home. */
function useSupabaseAuthCallback(pathname: string, search: string) {
  useEffect(() => {
    const client = getSupabaseClient()

    if (!client || pathname !== '/auth/callback') {
      return
    }

    logger.info('[App] Handling Supabase auth callback', { pathname, search })

    void client.auth
      .exchangeCodeForSession(globalThis.location.href)
      .then(({ error }) => {
        if (error) {
          logger.error('Supabase auth callback failed', error)
          return
        }

        globalThis.location.assign(getHashHomeUrl())
      })
  }, [pathname, search])
}

/**
 * The mobile bottom bar: Home, then Exercises and Timetable when the tier
 * allows them on mobile, then Profile when signed in or Login when not.
 */
function buildBottomNavigationItems(
  tier: string,
  isSignedIn: boolean,
): NavigationMenuListItem[] {
  const items: NavigationMenuListItem[] = [
    { to: '/', label: 'Home', icon: 'home' },
  ]
  const visibleOnMobile = (key: string) => {
    const meta = navigationMeta.find((item) => item.key === key)
    return meta && isVisibleForTierAndDevice(tier, 'mobile', meta.visibility)
      ? meta
      : undefined
  }

  for (const key of ['exercises', 'timetable']) {
    const meta = visibleOnMobile(key)
    if (meta) {
      items.push({ to: meta.to, label: meta.label, icon: meta.icon })
    }
  }

  if (!isSignedIn) {
    items.push({ to: '/login', label: 'Login', icon: 'lock' })
    return items
  }

  const preferencesMeta = visibleOnMobile('preferences')
  if (preferencesMeta) {
    items.push({ to: preferencesMeta.to, label: 'Profile', icon: 'user' })
  }
  return items
}

/**
 * Everything the app shell needs: the user, menus, favourites, home filters and
 * notices.
 */
export function useAppShell() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { users } = useUsers()
  const deviceType = useDeviceType()
  const currentTier = user?.accountTier ?? 'free'
  const { favorites, folders, setFavorites, setFolders } =
    useFavouritesFeature()
  const { broadcastMessage } = useBroadcastMessage()
  const { showInstallHint, setShowInstallHint } = useInstallHint()
  const { mustChangePassword } = useMustChangePassword()

  const [homeFilters, setHomeFilters] = useState<HomeFilters>(
    readStoredHomeFilters,
  )

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    globalThis.sessionStorage.setItem(
      HOME_FILTER_KEY,
      JSON.stringify(normalizeHomeFilters(homeFilters)),
    )
  }, [homeFilters])

  useSupabaseAuthCallback(pathname, search)

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname, user?.id, user?.email])

  const handleToggleFavoriteExercise = (exerciseId: string) => {
    logger.debug(`Toggling favorite exercise: ${exerciseId}`)

    const exercise = findExerciseById(exerciseId)

    if (!exercise) {
      return
    }

    const favoriteLink: QuickLink = {
      id: `exercise-${exercise.id}`,
      label: formatLabel(exercise.name),
      path: getExercisePath(exercise),
    }

    const alreadySaved = favorites.some(
      (item) => item.path === favoriteLink.path,
    )

    if (alreadySaved) {
      setFavorites((current) =>
        sortQuickLinks(
          current.filter((item) => item.path !== favoriteLink.path),
        ),
      )
      return
    }

    setFavorites((current) =>
      sortQuickLinks([favoriteLink, ...current]).slice(0, 8),
    )
  }

  const isExerciseFavorite = (exerciseId: string) => {
    const exercise = findExerciseById(exerciseId)

    return Boolean(
      exercise &&
      favorites.some((item) => item.path === getExercisePath(exercise)),
    )
  }

  const isTrainer = Boolean(
    user && (user.role === 'trainer' || user.roles?.includes('trainer')),
  )
  const isClient = Boolean(
    user && (user.role === 'client' || user.roles?.includes('client')),
  )
  const assignedTrainer =
    isClient && user?.trainerId
      ? users.find((candidate) => candidate.id === user.trainerId)
      : undefined
  // Clients see their trainer's app name; trainers see their own.
  const trainerAppName =
    assignedTrainer?.applicationName?.trim() || assignedTrainer?.name?.trim()
  const appName = isTrainer
    ? user?.applicationName?.trim() || 'Gym-Pilot'
    : trainerAppName || 'Gym-Pilot'

  const fallbackRoles = user?.role ? [user.role] : []
  const userRoles = Array.isArray(user?.roles) ? user.roles : fallbackRoles

  const desktopMenuItems = buildNavigationMenuItems({
    isAuthenticated: Boolean(user),
    itemClassName: 'px-2 py-1.5 text-sm font-medium',
    userRoles,
    tier: currentTier,
    deviceType,
    onItemClick: () => setMobileMenuOpen(false),
  })
  const tabletMenuItems = buildNavigationMenuItems({
    isAuthenticated: Boolean(user),
    onItemClick: () => setMobileMenuOpen(false),
    itemClassName:
      'rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50',
    userRoles,
    tier: currentTier,
    deviceType: 'tablet',
  })

  const bottomNavigationItems = buildBottomNavigationItems(
    currentTier,
    Boolean(user),
  )

  const currentRouteVisibility = routeVisibilityRules[pathname]
  const isCurrentRouteVisible = isVisibleForTierAndDevice(
    currentTier,
    deviceType,
    currentRouteVisibility,
  )

  const handleAuthClick = () => {
    setMobileMenuOpen(false)

    if (user) {
      logout()
      return
    }

    void navigate('/login')
  }

  return {
    appName,
    broadcastMessage,
    currentRouteVisibility,
    currentTier,
    desktopMenuItems,
    deviceType,
    favorites,
    folders,
    handleAuthClick,
    handleToggleFavoriteExercise,
    homeFilters,
    isCurrentRouteVisible,
    isExerciseFavorite,
    mobileMenuItems: tabletMenuItems, // For tablet menu
    bottomNavigationItems, // For mobile bottom nav
    mobileMenuOpen,
    mustChangePassword,
    pathname,
    setFavorites,
    setFolders,
    setHomeFilters,
    setMobileMenuOpen,
    setShowInstallHint,
    showInstallHint,
    tabletMenuItems,
    user,
  }
}
