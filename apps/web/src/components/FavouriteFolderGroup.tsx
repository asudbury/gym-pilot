import { getToneClass } from './toneClasses'
import { Button } from './ui/Button'
import {
  NO_FOLDER_NAME,
  normalizeFolderName,
  type QuickLink,
} from '../features/favourites/domain/quickLinks'

type FavouriteFolderGroupProps = {
  folderName: string
  items: QuickLink[]
  folderOptions: string[]
  isExpanded: boolean
  onToggle: (folderName: string) => void
  onDeleteFolder: (folderName: string) => void
  onMoveLink: (link: QuickLink, folderName: string) => void
  onOpenLink: (link: QuickLink) => void
  onRemoveLink: (link: QuickLink) => void
}

/** One favourites folder and the links in it. */
export function FavouriteFolderGroup({
  folderName,
  items,
  folderOptions,
  isExpanded,
  onToggle,
  onDeleteFolder,
  onMoveLink,
  onOpenLink,
  onRemoveLink,
}: Readonly<FavouriteFolderGroupProps>) {
  const isCollapsed = !isExpanded

  return (
    <section
      aria-label={folderName}
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* The folder title is the drag handle for copying the folder's links. */}
        <Button
          draggable
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'copy'
            event.dataTransfer.setData(
              'application/x-gym-pilot-links',
              JSON.stringify({ folderName, items }),
            )
            event.dataTransfer.setData(
              'text/plain',
              JSON.stringify({ folderName, items }),
            )
          }}
          onClick={() => onToggle(folderName)}
          className="flex w-full items-center gap-2 text-left text-sm font-semibold tracking-wide text-slate-600 sm:w-auto"
        >
          <span className="text-base text-slate-400">
            {isCollapsed ? '▶' : '▼'}
          </span>
          <span>{folderName}</span>
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {folderName !== NO_FOLDER_NAME && (
            <Button
              onClick={() => onDeleteFolder(folderName)}
              className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100 sm:w-auto"
            >
              Delete folder
            </Button>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {items.length}
          </span>
        </div>
      </div>
      {!isCollapsed && (
        <div className="ml-3 flex flex-col gap-2 border-l border-slate-200 pl-3">
          {items.map((link) => (
            <div
              key={link.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <Button
                onClick={() => onOpenLink(link)}
                className="w-full flex-1 text-left"
                draggable
                onDragStart={(event) => {
                  event.stopPropagation()
                  event.dataTransfer.effectAllowed = 'copy'
                  event.dataTransfer.setData(
                    'application/x-gym-pilot-links',
                    JSON.stringify([{ label: link.label, path: link.path }]),
                  )
                  event.dataTransfer.setData(
                    'text/plain',
                    JSON.stringify([{ label: link.label, path: link.path }]),
                  )
                }}
              >
                <div className="text-sm font-semibold text-slate-900">
                  {link.label}
                </div>
                <div className="mt-1 text-xs text-slate-500">{link.path}</div>
              </Button>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span className="sr-only">Folder</span>
                  <select
                    value={
                      normalizeFolderName(link.folder ?? '') || NO_FOLDER_NAME
                    }
                    onChange={(event) => onMoveLink(link, event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 sm:w-auto"
                  >
                    <option value="">{NO_FOLDER_NAME}</option>
                    {folderOptions.map((folderOption) => (
                      <option key={folderOption} value={folderOption}>
                        {folderOption}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  onClick={() => onOpenLink(link)}
                  className={getToneClass(
                    'default',
                    'w-full rounded-lg px-3 py-2 text-sm font-medium sm:w-auto',
                  )}
                >
                  Open
                </Button>
                <Button
                  onClick={() => onRemoveLink(link)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
