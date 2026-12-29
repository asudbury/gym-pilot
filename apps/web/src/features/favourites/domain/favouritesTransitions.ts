/** The favourites held in React state. */
export type FavouritesTransitionState = {
  favorites: Array<{ id: string; label: string; path: string; folder?: string }>
  folders: string[]
}

/** Turns a stored value into favourites state, dropping incomplete links. */
export function resolveFavouritesHydrationState(
  storedValue: unknown,
): FavouritesTransitionState {
  const normalizedValue =
    storedValue && typeof storedValue === 'object'
      ? (storedValue as {
          favorites?: Array<{
            id?: string
            label?: string
            path?: string
            folder?: string
          }>
          folders?: string[]
        })
      : {
          favorites: [] as Array<{
            id?: string
            label?: string
            path?: string
            folder?: string
          }>,
          folders: [] as string[],
        }

  return {
    favorites: (normalizedValue.favorites ?? [])
      .filter((item) => item.id && item.label && item.path)
      .map((item) => ({
        id: item.id ?? '',
        label: item.label ?? '',
        path: item.path ?? '',
        folder: item.folder,
      })),
    folders: (normalizedValue.folders ?? []).filter(
      (value): value is string => typeof value === 'string',
    ),
  }
}

/** The part of the favourites state that is saved. */
export function resolveFavouritesPersistenceState(
  state: FavouritesTransitionState,
) {
  return {
    favorites: state.favorites.map((item) => ({
      id: item.id,
      label: item.label,
      path: item.path,
      folder: item.folder,
    })),
    folders: state.folders,
  }
}
