/** @vitest-environment jsdom */
import * as shared from '@gym-pilot/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  click,
  closePage,
  getButton,
  getField,
  hasLeftPage,
  pageText,
  renderPage,
  type,
} from '../test/renderPage'
import { RecordSessionPage } from './RecordSessionPage'

vi.mock('@gym-pilot/shared', async (importActual) => ({
  ...(await importActual<typeof shared>()),
  loadWorkoutHistoryItems: vi.fn(async () => []),
  loadWorkoutHistorySessions: vi.fn(async () => []),
  saveSessionOrQueue: vi.fn(),
  useUsers: () => ({ users: [] }),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1', roles: ['client'] } }),
}))

// Stands in for the picker dialog: one button that picks an exercise.
vi.mock('../components/exercises/ExerciseMultiPicker', () => ({
  ExerciseMultiPicker: ({
    onSelectExercises,
  }: {
    onSelectExercises: (exercises: unknown[]) => void
  }) => (
    <button onClick={() => onSelectExercises([{ id: 'squat', name: 'squat' }])}>
      Pick
    </button>
  ),
}))

const NAME = 'input[type="text"]'

const openPage = (type = 'solo') =>
  renderPage(<RecordSessionPage />, '/record', `/record?type=${type}`)

/** Fills in a session with one exercise. */
const fillIn = async () => {
  await type(NAME, 'Leg day')
  await click('Pick')
  await click('Expand item')
  await type('[placeholder="Reps"]', '12')
}

describe('RecordSessionPage', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(shared.saveSessionOrQueue).mockResolvedValue('saved')
  })

  afterEach(async () => {
    await closePage()
    vi.clearAllMocks()
  })

  it('saves the session with its exercises and clears the draft', async () => {
    await openPage()
    await fillIn()
    await click('Record session')

    expect(shared.saveSessionOrQueue).toHaveBeenCalledWith(
      expect.objectContaining({ class_name: 'Leg day', user_id: 'user-1' }),
      [expect.objectContaining({ exercise_id: 'squat', reps: '12' })],
      'user-1',
    )
    expect(hasLeftPage()).toBe(true)

    await closePage()
    await openPage()
    expect(getField(NAME).value).toBe('')
  })

  it('keeps everything on screen when saving fails, and can try again', async () => {
    vi.mocked(shared.saveSessionOrQueue).mockRejectedValueOnce(
      new Error('rejected'),
    )
    await openPage()
    await fillIn()
    await click('Record session')

    expect(pageText()).toContain('rejected')
    expect(getField(NAME).value).toBe('Leg day')

    await click('Record session')
    const [first, second] = vi.mocked(shared.saveSessionOrQueue).mock.calls
    // The same id, so that trying again cannot record the session twice.
    expect(second[0].id).toBe(first[0].id)
    expect(second[1]).toEqual(first[1])
    expect(hasLeftPage()).toBe(true)
  })

  it('brings back an unfinished session when the page is reopened', async () => {
    await openPage()
    await fillIn()
    await closePage()
    await openPage()

    expect(pageText()).toContain('Restored your unsaved session')
    expect(getField(NAME).value).toBe('Leg day')
    expect(getButton('Record session').disabled).toBe(false)
    await click('Record session')
    expect(vi.mocked(shared.saveSessionOrQueue).mock.calls[0][1]).toEqual([
      expect.objectContaining({ exercise_id: 'squat', reps: '12' }),
    ])
  })

  it('does not fill one type of session with the draft of another', async () => {
    await openPage('solo')
    await fillIn()
    await closePage()
    await openPage('class')

    expect(pageText()).not.toContain('Restored your unsaved session')
  })

  it('asks before throwing away an unfinished session', async () => {
    await openPage()
    await fillIn()
    await click('Cancel')
    await click('Keep editing')

    expect(getField(NAME).value).toBe('Leg day')
    expect(hasLeftPage()).toBe(false)

    await click('Cancel')
    await click('Discard')
    expect(hasLeftPage()).toBe(true)
    expect(shared.saveSessionOrQueue).not.toHaveBeenCalled()
  })
})
