/** @vitest-environment jsdom */
import * as shared from '@gym-pilot/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  click,
  closePage,
  getField,
  hasLeftPage,
  pageText,
  renderPage,
  type,
} from '../test/renderPage'
import { SessionEditPage } from './SessionEditPage'

vi.mock('@gym-pilot/shared', async (importActual) => ({
  ...(await importActual<typeof shared>()),
  getUserSession: vi.fn(),
  getUserSessionWorkoutItemsForSession: vi.fn(),
  saveWorkoutItemsForSession: vi.fn(),
  updateUserSession: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}))

const NOTES = '[placeholder="Add any notes about this session"]'

const item = (id: string) => ({
  id,
  category: 'exercise',
  exercise_name: id,
  reps: '10',
})

const openPage = (session: Record<string, unknown> = {}) => {
  vi.mocked(shared.getUserSession).mockResolvedValue({
    data: {
      id: 'row-1',
      session_id: 'session-1',
      session_type: 'solo',
      class_name: 'Leg day',
      notes: 'Old notes',
      start_at: '2026-12-01T10:00:00.000Z',
      ...session,
    },
    error: null,
  } as never)
  return renderPage(<SessionEditPage />, '/edit/:entryId', '/edit/row-1')
}

/** The ids of the exercises sent to be saved, in order. */
const savedItemIds = () =>
  vi
    .mocked(shared.saveWorkoutItemsForSession)
    .mock.calls[0][1].map((row) => row.id)

describe('SessionEditPage', () => {
  beforeEach(() => {
    vi.mocked(shared.getUserSessionWorkoutItemsForSession).mockResolvedValue({
      data: [item('squat'), item('row')],
      error: null,
    } as never)
    vi.mocked(shared.saveWorkoutItemsForSession).mockResolvedValue({
      success: true,
    })
    vi.mocked(shared.updateUserSession).mockResolvedValue({
      data: null,
      error: null,
    })
  })

  afterEach(async () => {
    await closePage()
    vi.clearAllMocks()
  })

  it('saves the changes and keeps every exercise', async () => {
    await openPage()
    await type(NOTES, 'New notes')
    await click('Move row up')
    await click('Save changes')

    expect(savedItemIds()).toEqual(['row', 'squat'])
    expect(shared.updateUserSession).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'row-1',
        class_name: 'Leg day',
        notes: 'New notes',
        start_at: '2026-12-01T10:00:00.000Z',
      }),
    )
    expect(hasLeftPage()).toBe(true)
  })

  it('offers nothing to save when the exercises do not load', async () => {
    vi.mocked(shared.getUserSessionWorkoutItemsForSession).mockResolvedValue({
      data: null,
      error: { message: 'offline' },
    } as never)
    await openPage()

    expect(pageText()).toContain('Could not load the exercises: offline')
    expect(pageText()).not.toContain('Save changes')
  })

  it('stays open with the changes when the exercises are not saved', async () => {
    vi.mocked(shared.saveWorkoutItemsForSession).mockResolvedValue({
      success: false,
      error: new Error('offline'),
    })
    await openPage()
    await type(NOTES, 'New notes')
    await click('Save changes')

    expect(pageText()).toContain('offline')
    expect(getField(NOTES).value).toBe('New notes')
    expect(hasLeftPage()).toBe(false)
  })

  it('stays open with the changes when the session is not saved', async () => {
    vi.mocked(shared.updateUserSession).mockResolvedValue({
      data: null,
      error: { message: 'offline' },
    } as never)
    await openPage()
    await type(NOTES, 'New notes')
    await click('Save changes')

    expect(hasLeftPage()).toBe(false)
    expect(pageText()).toContain('offline')
    expect(getField(NOTES).value).toBe('New notes')
  })

  it('loads and saves the exercises of a class, which has no session id', async () => {
    await openPage({ session_id: null, session_type: 'class' })
    await click('Save changes')

    expect(shared.getUserSessionWorkoutItemsForSession).toHaveBeenCalledWith(
      'row-1',
    )
    expect(shared.saveWorkoutItemsForSession).toHaveBeenCalledWith(
      'row-1',
      expect.anything(),
      'user-1',
    )
    expect(savedItemIds()).toEqual(['squat', 'row'])
  })

  it('says so when the session does not load', async () => {
    vi.mocked(shared.getUserSession).mockResolvedValue({
      data: null,
      error: { message: 'offline' },
    } as never)
    await renderPage(<SessionEditPage />, '/edit/:entryId', '/edit/row-1')

    expect(pageText()).toContain('offline')
  })
})
