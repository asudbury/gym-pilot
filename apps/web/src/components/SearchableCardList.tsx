import type { ReactNode } from 'react'
import type { ListNotice } from '../utils/listNotice'
import { SkeletonCards } from './ui/SkeletonCards'

type SearchableCardListProps = {
  searchText: string
  onSearchTextChange: (searchText: string) => void
  /** Buttons shown beside the search box. */
  actions: ReactNode
  /** Shown instead of the cards while loading or when there are none. */
  notice: ListNotice | null
  /** The cards. */
  children: ReactNode
}

/** A search box with action buttons above a grid of cards, or a notice in its place. */
export function SearchableCardList({
  searchText,
  onSearchTextChange,
  actions,
  notice,
  children,
}: Readonly<SearchableCardListProps>) {
  return (
    <>
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="w-full max-w-sm">
          <input
            type="text"
            placeholder="Search..."
            value={searchText}
            onChange={(event) => onSearchTextChange(event.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-slate-500 focus:border-slate-500"
          />
        </div>
        <div>{actions}</div>
      </div>

      {notice?.kind === 'loading' && (
        <SkeletonCards label={notice.text} className="mt-4 grid gap-3" />
      )}
      {notice?.kind === 'empty' && (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
          {notice.text}
        </div>
      )}
      {notice === null && (
        <div className="grid gap-4 md:grid-cols-2 mt-4">{children}</div>
      )}
    </>
  )
}
