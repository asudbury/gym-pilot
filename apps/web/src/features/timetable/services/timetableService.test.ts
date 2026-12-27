import { afterEach, describe, expect, it, vi } from 'vitest'
import { timetableCache } from '../domain/timetableCache'
import type { TimetableSession } from '../domain/timetableView'
import { loadTimetable } from './timetableService'

function createSetters() {
  return {
    setErrorMessage: vi.fn(),
    setIsLoading: vi.fn(),
    setSessions: vi.fn(),
    setActiveInstructor: vi.fn(),
    setActiveClassName: vi.fn(),
  }
}

function load(
  clubId: string,
  setters: ReturnType<typeof createSetters>,
  isCancelled: () => boolean,
) {
  return loadTimetable(
    clubId,
    'Virgin',
    clubId,
    setters.setErrorMessage,
    setters.setIsLoading,
    setters.setSessions,
    setters.setActiveInstructor,
    setters.setActiveClassName,
    isCancelled,
  )
}

describe('loadTimetable', () => {
  afterEach(() => {
    timetableCache.clear()
  })

  it('stores the sessions when the load is still current', async () => {
    const sessions = [] as TimetableSession[]
    timetableCache.set('101', Promise.resolve(sessions))
    const setters = createSetters()

    await load('101', setters, () => false)

    expect(setters.setSessions).toHaveBeenCalledWith(sessions)
    expect(setters.setIsLoading).toHaveBeenLastCalledWith(false)
  })

  it('ignores the result when cancelled while the request was in flight', async () => {
    let resolveRequest: (sessions: TimetableSession[]) => void = () => {}
    timetableCache.set(
      '101',
      new Promise((resolve) => {
        resolveRequest = resolve
      }),
    )
    const setters = createSetters()
    let cancelled = false

    const pending = load('101', setters, () => cancelled)
    cancelled = true
    resolveRequest([])
    await pending

    expect(setters.setSessions).not.toHaveBeenCalled()
    expect(setters.setIsLoading).not.toHaveBeenCalledWith(false)
  })
})
