import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageCardLayout } from '../layouts/PageCardLayout'
import { PageLayout } from '../layouts/PageLayout'
import { CreateFolderForm } from '../components/CreateFolderForm'
import { FavouriteFolderGroup } from '../components/FavouriteFolderGroup'
import { type QuickLink } from '../features/favourites/domain/quickLinks'
import {
  NO_FOLDER_NAME,
  normalizeFolderName,
  sortQuickLinks,
} from '../features/favourites/domain/quickLinks'
import { resolveFavouritesPageViewModel } from '../features/favourites/domain/favouritesPage'
import { DecorativeIcon } from '../components/ui/DecorativeIcon'
import { useFavouritesFeature } from '../features/favourites/hooks/useFavouritesFeature'

/** The user's favourite links, grouped into folders. */
export function FavouritesPage() {
  const navigate = useNavigate()
  const {
    favorites,
    folders,
    setFolders: onFoldersChange,
    setFavorites: onFavoritesChange,
  } = useFavouritesFeature()
  const [newFolderName, setNewFolderName] = useState('')
  const [expandedFolders, setExpandedFolders] = useState<
    Record<string, boolean>
  >({})

  const viewModel = useMemo(
    () => resolveFavouritesPageViewModel(favorites, folders),
    [favorites, folders],
  )
  const folderOptions = viewModel.folderOptions
  const groupedFavorites = viewModel.groupedFavorites

  const toggleFolder = (folderName: string) => {
    setExpandedFolders((current) => ({
      ...current,
      [folderName]: !current[folderName],
    }))
  }

  const handleCreateFolder = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()

    const folderName = normalizeFolderName(newFolderName)

    if (!folderName) {
      return
    }

    onFoldersChange(
      Array.from(new Set([...folders, folderName])).sort((left, right) =>
        left.localeCompare(right),
      ),
    )
    setExpandedFolders((current) => ({ ...current, [folderName]: true }))
    setNewFolderName('')
  }

  const handleMoveLink = (link: QuickLink, folderName: string) => {
    const normalizedFolder = normalizeFolderName(folderName)

    onFavoritesChange(
      sortQuickLinks(
        favorites.map((item) =>
          item.path === link.path
            ? { ...item, folder: normalizedFolder || undefined }
            : item,
        ),
      ),
    )
  }

  const handleDeleteFolder = (folderName: string) => {
    const normalizedFolder = normalizeFolderName(folderName)

    if (!normalizedFolder || normalizedFolder === NO_FOLDER_NAME) {
      return
    }

    onFavoritesChange(
      sortQuickLinks(
        favorites.map((item) =>
          item.folder === normalizedFolder
            ? { ...item, folder: undefined }
            : item,
        ),
      ),
    )

    onFoldersChange(
      folders.filter((name) => normalizeFolderName(name) !== normalizedFolder),
    )
    setExpandedFolders((current) => {
      const next = { ...current }
      delete next[normalizedFolder]
      return next
    })
  }

  const handleOpenLink = (link: QuickLink) => {
    void navigate(link.path)
  }

  const handleRemoveLink = (link: QuickLink) => {
    onFavoritesChange(
      sortQuickLinks(favorites.filter((item) => item.path !== link.path)),
    )
  }

  return (
    <PageLayout>
      <PageCardLayout
        title="Favourites"
        subtitle="Your saved shortcuts"
        description="Group favourite pages into folders so they are easier to manage."
      >
        <div className="mb-4 flex items-start gap-3">
          <DecorativeIcon icon="star" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">
              Saved shortcuts
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Keep your most-used pages close at hand and sorted by folder.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <CreateFolderForm
            newFolderName={newFolderName}
            onNewFolderNameChange={setNewFolderName}
            onSubmit={handleCreateFolder}
          />

          {groupedFavorites.length > 0 ? (
            <div className="flex flex-col gap-3">
              {groupedFavorites.map(([folderName, items]) => (
                <FavouriteFolderGroup
                  key={folderName}
                  folderName={folderName}
                  items={items}
                  folderOptions={folderOptions}
                  isExpanded={expandedFolders[folderName] ?? true}
                  onToggle={toggleFolder}
                  onDeleteFolder={handleDeleteFolder}
                  onMoveLink={handleMoveLink}
                  onOpenLink={handleOpenLink}
                  onRemoveLink={handleRemoveLink}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
              No favourites yet. Add one from the header menu or create a folder
              to organise them.
            </div>
          )}
        </div>
      </PageCardLayout>
    </PageLayout>
  )
}
