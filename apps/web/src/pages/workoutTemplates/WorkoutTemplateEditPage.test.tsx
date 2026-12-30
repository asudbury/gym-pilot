// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as service from '../../features/workoutTemplates/services/workoutTemplatesService'
import WorkoutTemplateEditPage from './WorkoutTemplateEditPage'

vi.mock('../../features/workoutTemplates/services/workoutTemplatesService')

// Stands in for the picker dialog: one button that picks an exercise.
vi.mock('../../components/exercises/ExerciseMultiPicker', () => ({
  ExerciseMultiPicker: ({
    onSelectExercises,
  }: {
    onSelectExercises: (exercises: unknown[]) => void
  }) => (
    <button onClick={() => onSelectExercises([{ id: 'curl' }])}>Pick</button>
  ),
}))

const exercise = (id: string, position: number) => ({
  id,
  exercise_id: id,
  exercise_name: id,
  position,
})

let root: Root
let container: HTMLDivElement
let stored: Array<ReturnType<typeof exercise>>

const click = async (label: string) => {
  const button = [...container.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === label,
  )
  await act(async () => button?.click())
}

const shown = () =>
  [...container.querySelectorAll('li a')].map((link) =>
    link.textContent?.toLowerCase(),
  )

describe('WorkoutTemplateEditPage', () => {
  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    stored = [exercise('squat', 0), exercise('row', 1)]
    vi.mocked(service.loadWorkoutTemplate).mockImplementation(
      async () =>
        ({
          data: {
            id: 't1',
            name: 'Legs',
            description: '',
            workout_template_exercise: [...stored],
          },
          error: null,
        }) as never,
    )
    vi.mocked(service.addExercisesToTemplate).mockImplementation(async () => {
      stored.push(exercise('curl', 2))
      return { error: null }
    })
    vi.mocked(service.removeTemplateExercise).mockImplementation(async (id) => {
      stored = stored.filter((row) => row.id !== id)
      return { error: null }
    })
    vi.mocked(service.saveWorkoutTemplate).mockResolvedValue({ error: null })

    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={['/workout-templates/t1/edit']}>
          <Routes>
            <Route
              path="/workout-templates/:id/edit"
              element={<WorkoutTemplateEditPage />}
            />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>,
      ),
    )
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('deletes cleared exercises only on save', async () => {
    await click('Clear Exercises')
    expect(shown()).toEqual([])
    expect(service.saveWorkoutTemplate).not.toHaveBeenCalled()

    await click('Save')
    expect(service.saveWorkoutTemplate).toHaveBeenCalledWith(
      't1',
      'Legs',
      '',
      [],
      ['squat', 'row'],
    )
  })

  it('keeps exercises cleared when new ones are added', async () => {
    await click('Clear Exercises')
    await click('Pick')
    expect(shown()).toEqual(['curl'])

    await click('Save')
    const [, , , kept, removedIds] = vi.mocked(service.saveWorkoutTemplate).mock
      .calls[0]
    expect(kept.map((row) => row.id)).toEqual(['curl'])
    expect(removedIds).toEqual(['squat', 'row'])
  })

  it('keeps an unsaved order when an exercise is added', async () => {
    const moveUp = container.querySelector<HTMLButtonElement>(
      '[aria-label="Move row up"]',
    )
    await act(async () => moveUp?.click())
    await click('Pick')

    expect(shown()).toEqual(['row', 'squat', 'curl'])
  })

  it('takes a removed exercise off the list', async () => {
    await click('Remove')
    await click('Confirm')

    expect(shown()).toEqual(['row'])
    expect(container.textContent).toContain('Exercise removed')
  })
})
