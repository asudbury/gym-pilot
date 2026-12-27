/** What a list shows instead of its items: a loading message or an empty message. */
export type ListNotice = { kind: 'loading' | 'empty'; text: string }

type ListNoticeOptions = {
  isLoading?: boolean
  /** How many items there are before filtering. */
  totalCount: number
  /** How many items are left after filtering; defaults to `totalCount`. */
  shownCount?: number
  loadingText?: string
  /** Shown when there are no items at all. */
  emptyText: string
  /** Shown when there are items but the filter hides them all. */
  noMatchesText?: string
}

/**
 * Works out whether a list should show a notice instead of its items.
 * Returns null when the items should be shown.
 */
export function getListNotice({
  isLoading = false,
  totalCount,
  shownCount = totalCount,
  loadingText = 'Loading…',
  emptyText,
  noMatchesText = emptyText,
}: ListNoticeOptions): ListNotice | null {
  if (isLoading) {
    return { kind: 'loading', text: loadingText }
  }
  if (totalCount === 0) {
    return { kind: 'empty', text: emptyText }
  }
  if (shownCount === 0) {
    return { kind: 'empty', text: noMatchesText }
  }
  return null
}
