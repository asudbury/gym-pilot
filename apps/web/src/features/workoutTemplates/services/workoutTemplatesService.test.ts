import {
  getSupabaseClient,
  type WorkoutTemplateExercise,
} from '@gym-pilot/shared'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeClient,
  createFakeDatabase,
  type FakeDatabase,
} from '../../../test/fakeSupabase'
import { saveWorkoutTemplate } from './workoutTemplatesService'

vi.mock('@gym-pilot/shared', () => ({
  getSupabaseClient: vi.fn(),
  logger: { error: vi.fn(), warn: vi.fn() },
}))

const { WorkoutTemplate: TEMPLATE, WorkoutTemplateExercise: EXERCISE } =
  TableNames

let db: FakeDatabase

/** Saves the template with its exercises in this order. */
const saveInOrder = (...ids: string[]) =>
  saveWorkoutTemplate(
    't1',
    'New name',
    '',
    ids.map((id) => ({ id }) as WorkoutTemplateExercise),
  )

const storedOrder = () =>
  [...db.tables[EXERCISE]]
    .sort((left, right) => Number(left.position) - Number(right.position))
    .map((row) => row.id)

describe('saveWorkoutTemplate', () => {
  beforeEach(() => {
    db = createFakeDatabase()
    db.tables = {
      [TEMPLATE]: [{ id: 't1', name: 'Old name' }],
      [EXERCISE]: ['a', 'b', 'c'].map((id, position) => ({
        id,
        template_id: 't1',
        position,
      })),
    }
    vi.mocked(getSupabaseClient).mockReturnValue(createFakeClient(db) as never)
  })

  it('saves the name and the new order', async () => {
    expect(await saveInOrder('c', 'a', 'b')).toEqual({ error: null })
    expect(db.tables[TEMPLATE][0].name).toBe('New name')
    expect(storedOrder()).toEqual(['c', 'a', 'b'])
  })

  it.each([`select ${EXERCISE}`, `update ${EXERCISE}`])(
    'reports an error when "%s" fails',
    async (request) => {
      db.failOn.add(request)

      const { error } = await saveInOrder('c', 'a', 'b')

      expect(error).toContain('order')
      expect(error).toContain(`${request} failed`)
    },
  )

  it('reports an error when the database ignores the new order', async () => {
    db.blocked.add(`update ${EXERCISE}`)

    expect((await saveInOrder('c', 'a', 'b')).error).toContain('order')
  })

  it('saves a new name when the order cannot change but has not', async () => {
    db.blocked.add(`update ${EXERCISE}`)

    expect(await saveInOrder('a', 'b', 'c')).toEqual({ error: null })
    expect(db.tables[TEMPLATE][0].name).toBe('New name')
  })
})
