import { formatLabel } from '../../../utils/formatUtils'

/** A saved link to a page in the app. */
export type QuickLink = {
  id: string
  label: string
  path: string
  folder?: string
}

/** Favourites as they are stored. */
export type FavouritesStorageValue = {
  favorites: QuickLink[]
  folders: string[]
}

/** The exercise list's search and filter settings. */
export type HomeFilters = {
  searchTerm: string
  selectedCategory: string | null
  showImages: boolean
}

/** Name of the group for links that are not in a folder. */
export const NO_FOLDER_NAME = 'No folder'

/** Trims a folder name. */
export function normalizeFolderName(value: string) {
  return value.trim()
}

/**
 * Reads stored favourites, dropping malformed links and folders. Also accepts
 * the older format, a plain list of links.
 */
export function normalizeFavouriteStorageValue(
  value: unknown,
): FavouritesStorageValue {
  if (Array.isArray(value)) {
    return {
      favorites: value.filter((item): item is QuickLink =>
        Boolean(
          item &&
          typeof item === 'object' &&
          typeof (item as QuickLink).path === 'string' &&
          typeof (item as QuickLink).label === 'string',
        ),
      ),
      folders: [],
    }
  }

  if (value && typeof value === 'object') {
    const candidate = value as Partial<FavouritesStorageValue>
    const folders = Array.isArray(candidate.folders)
      ? candidate.folders.filter(
          (folder): folder is string =>
            typeof folder === 'string' && folder.trim().length > 0,
        )
      : []

    const favorites = Array.isArray(candidate.favorites)
      ? candidate.favorites.filter((item): item is QuickLink =>
          Boolean(
            item &&
            typeof item === 'object' &&
            typeof item.path === 'string' &&
            typeof item.label === 'string',
          ),
        )
      : []

    return {
      favorites: favorites.map((item) => ({
        ...item,
        folder: item.folder ? normalizeFolderName(item.folder) : undefined,
      })),
      folders: Array.from(
        new Set(folders.map((folder) => normalizeFolderName(folder))),
      ).sort((left, right) => left.localeCompare(right)),
    }
  }

  return { favorites: [], folders: [] }
}

/** Fills in missing or invalid filters. The "All" category becomes null. */
export function normalizeHomeFilters(
  filters: Partial<HomeFilters> | null | undefined,
): HomeFilters {
  const selectedCategory = filters?.selectedCategory

  return {
    searchTerm:
      typeof filters?.searchTerm === 'string' ? filters.searchTerm : '',
    selectedCategory:
      typeof selectedCategory === 'string' &&
      selectedCategory !== '' &&
      selectedCategory !== 'All'
        ? selectedCategory
        : null,
    showImages:
      typeof filters?.showImages === 'boolean' ? filters.showImages : true,
  }
}

/** Sorts links by label, ignoring case, then by path. */
export function sortQuickLinks(items: QuickLink[]) {
  return [...items].sort((left, right) => {
    const leftLabel = left.label.toLowerCase()
    const rightLabel = right.label.toLowerCase()

    if (leftLabel < rightLabel) {
      return -1
    }

    if (leftLabel > rightLabel) {
      return 1
    }

    return left.path.localeCompare(right.path)
  })
}

/** Reads stored favourites and sorts the links. */
export function normalizeFavouritesState(
  value: unknown,
): FavouritesStorageValue {
  const normalized = normalizeFavouriteStorageValue(value)

  return {
    favorites: sortQuickLinks(normalized.favorites),
    folders: normalized.folders,
  }
}

/**
 * Groups links by folder, in name order. Links without a folder come last,
 * under `NO_FOLDER_NAME`.
 */
export function groupFavoritesByFolder(items: QuickLink[]) {
  const groups = new Map<string, QuickLink[]>()

  items.forEach((item) => {
    const folderName = normalizeFolderName(item.folder ?? '') || NO_FOLDER_NAME
    const currentItems = groups.get(folderName) ?? []

    currentItems.push(item)
    groups.set(folderName, currentItems)
  })

  return Array.from(groups.entries()).sort(([leftName], [rightName]) => {
    if (leftName === NO_FOLDER_NAME) {
      return 1
    }

    if (rightName === NO_FOLDER_NAME) {
      return -1
    }

    return leftName.localeCompare(rightName)
  })
}

/** Builds the link to save when the user favourites a page. */
export function getQuickLinkForPath(
  pathname: string,
  exerciseLookup: Map<string, { id: string; name: string }>,
): QuickLink | null {
  if (pathname === '/') {
    return { id: 'home', label: 'Home', path: '/' }
  }

  if (pathname === '/plans') {
    return { id: 'plans', label: 'Plans', path: '/plans' }
  }

  if (pathname === '/plans/new') {
    return { id: 'new-plan', label: 'New plan', path: '/plans/new' }
  }

  if (pathname.startsWith('/exercise/')) {
    const exerciseId = pathname.split('/').pop()

    if (!exerciseId) {
      return { id: 'exercise', label: 'Exercise', path: pathname }
    }

    const exercise = exerciseLookup.get(exerciseId)

    return exercise
      ? {
          id: `exercise-${exercise.id}`,
          label: formatLabel(exercise.name),
          path: pathname,
        }
      : { id: `exercise-${exerciseId}`, label: 'Exercise', path: pathname }
  }

  if (pathname.startsWith('/plans/')) {
    return { id: pathname, label: 'Plan', path: pathname }
  }

  return { id: pathname, label: pathname, path: pathname }
}
