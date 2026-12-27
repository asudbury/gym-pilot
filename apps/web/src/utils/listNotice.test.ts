import { describe, expect, it } from 'vitest'
import { getListNotice } from './listNotice'

const messages = {
  loadingText: 'Loading plans…',
  emptyText: 'No plans yet.',
  noMatchesText: 'No plans match your search.',
}

describe('getListNotice', () => {
  it('shows the loading message first', () => {
    expect(
      getListNotice({ ...messages, isLoading: true, totalCount: 0 }),
    ).toEqual({ kind: 'loading', text: 'Loading plans…' })
  })

  it('shows the empty message when there are no items', () => {
    expect(getListNotice({ ...messages, totalCount: 0 })).toEqual({
      kind: 'empty',
      text: 'No plans yet.',
    })
  })

  it('shows the no-matches message when the filter hides everything', () => {
    expect(
      getListNotice({ ...messages, totalCount: 3, shownCount: 0 }),
    ).toEqual({ kind: 'empty', text: 'No plans match your search.' })
  })

  it('returns null when there are items to show', () => {
    expect(
      getListNotice({ ...messages, totalCount: 3, shownCount: 1 }),
    ).toBeNull()
    expect(getListNotice({ emptyText: 'None', totalCount: 2 })).toBeNull()
  })
})
