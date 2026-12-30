import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { logger, type Exercise } from '@gym-pilot/shared'
import { HOME_FILTER_KEY } from '../../../constants/storageKeys'
import {
  getQuickLinkForPath,
  groupFavoritesByFolder,
  normalizeHomeFilters,
  type HomeFilters,
  type QuickLink,
} from '../domain/quickLinks'
import { useFavouritesFeature } from './useFavouritesFeature'

type UseFavouriteLinksMenuOptions = {
  onMenuOpenChange?: (open: boolean) => void
}

const EXERCISE_PATH = '/exercise/'

/**
 * The exercise whose page is open, by its slug, so it can be saved under its
 * name. The exercise list is large, so it is only loaded on an exercise page,
 * which needs it anyway.
 */
function useOpenExercise(pathname: string): Map<string, Exercise> {
  const [lookup, setLookup] = useState(() => new Map<string, Exercise>())

  useEffect(() => {
    if (!pathname.startsWith(EXERCISE_PATH)) {
      return
    }

    let isActive = true
    const slug = pathname.slice(EXERCISE_PATH.length)
    import('../../exercises/domain/exerciseView')
      .then(({ resolveExercisePageViewModel }) => {
        const { exercise } = resolveExercisePageViewModel(slug)
        if (isActive && exercise) {
          setLookup(new Map([[slug, exercise]]))
        }
      })
      .catch((error: unknown) => {
        logger.warn('[useFavouriteLinksMenu] Could not load exercises', error)
      })

    return () => {
      isActive = false
    }
  }, [pathname])

  return lookup
}

/** State and actions for the favourites menu. */
export function useFavouriteLinksMenu({
  onMenuOpenChange,
}: UseFavouriteLinksMenuOptions = {}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedFolder, setSelectedFolder] = useState('')
  const [homeFilters, setHomeFilters] = useState<HomeFilters>(() => {
    if (typeof window === 'undefined') {
      return { searchTerm: '', selectedCategory: null, showImages: true }
    }

    const savedFilters = globalThis.sessionStorage.getItem(HOME_FILTER_KEY)

    if (!savedFilters) {
      return { searchTerm: '', selectedCategory: null, showImages: true }
    }

    try {
      const parsed = JSON.parse(savedFilters) as Partial<HomeFilters>
      return normalizeHomeFilters(parsed)
    } catch {
      globalThis.sessionStorage.removeItem(HOME_FILTER_KEY)
      return { searchTerm: '', selectedCategory: null, showImages: true }
    }
  })

  const { favorites, setFavorites, folders } = useFavouritesFeature()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    globalThis.sessionStorage.setItem(
      HOME_FILTER_KEY,
      JSON.stringify(normalizeHomeFilters(homeFilters)),
    )
  }, [homeFilters])

  useEffect(() => {
    onMenuOpenChange?.(menuOpen)
  }, [menuOpen, onMenuOpenChange])

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null
      const menu = document.getElementById('quick-links-menu')
      const trigger = document.getElementById('quick-links-trigger')

      if (
        menu &&
        trigger &&
        !menu.contains(target) &&
        !trigger.contains(target)
      ) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick)

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
    }
  }, [menuOpen])

  useEffect(() => {
    const handleOpenRequest = () => {
      setMenuOpen(true)
    }

    globalThis.addEventListener(
      'gym-pilot-open-favourites-menu',
      handleOpenRequest,
    )

    return () => {
      globalThis.removeEventListener(
        'gym-pilot-open-favourites-menu',
        handleOpenRequest,
      )
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMenuOpen((current) => !current)
      }
    }

    globalThis.addEventListener('keydown', handleShortcut)

    return () => {
      globalThis.removeEventListener('keydown', handleShortcut)
    }
  }, [menuOpen])

  const exerciseLookup = useOpenExercise(location.pathname)

  const currentQuickLink = useMemo(() => {
    return getQuickLinkForPath(location.pathname, exerciseLookup)
  }, [exerciseLookup, location.pathname])

  const favoriteGroups = useMemo(() => {
    const visibleFavorites = selectedFolder
      ? favorites.filter((item) => (item.folder ?? '') === selectedFolder)
      : favorites

    return groupFavoritesByFolder(visibleFavorites)
  }, [favorites, selectedFolder])

  const folderOptions = useMemo(() => {
    const folderNames = Array.from(
      new Set([
        ...folders,
        ...favorites.flatMap((item) => (item.folder ? [item.folder] : [])),
      ]),
    ).filter(Boolean)

    return folderNames.sort((left, right) => left.localeCompare(right))
  }, [favorites, folders])

  const isCurrentLinkFavorite = useMemo(() => {
    if (!currentQuickLink) {
      return false
    }

    return favorites.some((item) => item.path === currentQuickLink.path)
  }, [currentQuickLink, favorites])

  const handleToggleCurrentFavorite = () => {
    if (!currentQuickLink) {
      return
    }

    const isFavorite = favorites.some(
      (item) => item.path === currentQuickLink.path,
    )

    if (isFavorite) {
      setFavorites((current) =>
        current.filter((item) => item.path !== currentQuickLink.path),
      )
      return
    }

    setFavorites((current) => [
      ...current,
      {
        ...currentQuickLink,
        folder: selectedFolder || undefined,
      },
    ])
  }

  const handleRemoveFavoriteLink = (link: QuickLink) => {
    setFavorites((current) =>
      current.filter((item) => item.path !== link.path && item.id !== link.id),
    )
  }

  const handleOpenQuickLink = (link: QuickLink) => {
    void navigate(link.path)
    setMenuOpen(false)
  }

  const handleOpenFavouritesPage = () => {
    void navigate('/favourites')
    setMenuOpen(false)
  }

  return useMemo(
    () => ({
      menuOpen,
      setMenuOpen,
      selectedFolder,
      setSelectedFolder,
      favorites,
      currentQuickLink,
      favoriteGroups,
      folderOptions,
      isCurrentLinkFavorite,
      handleToggleCurrentFavorite,
      handleRemoveFavoriteLink,
      handleOpenQuickLink,
      handleOpenFavouritesPage,
      homeFilters,
      setHomeFilters,
    }),
    [
      currentQuickLink,
      favoriteGroups,
      favorites,
      folderOptions,
      homeFilters,
      isCurrentLinkFavorite,
      menuOpen,
      selectedFolder,
    ],
  )
}
