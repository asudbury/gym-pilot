/** @vitest-environment jsdom */
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { closePage, pageText, renderPage } from '../../test/renderPage'
import { ExerciseMultiPicker } from './ExerciseMultiPicker'

const dialog = vi.hoisted(() => ({ loads: 0, fail: false }))

vi.mock('./ExerciseMultiPickerDialog', () => {
  dialog.loads += 1
  return {
    get ExerciseMultiPickerDialog() {
      if (dialog.fail) {
        throw new Error('offline')
      }
      return () => 'the exercise list'
    },
  }
})

const open = (isOpen: boolean) =>
  renderPage(
    <>
      <p>the form</p>
      <ExerciseMultiPicker
        isOpen={isOpen}
        onSelectExercises={() => undefined}
        onCancel={() => undefined}
      />
    </>,
    '/',
  )

/** Waits for the dialog's download to finish or fail. */
const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
  })

describe('ExerciseMultiPicker', () => {
  afterEach(async () => {
    await closePage()
    dialog.fail = false
  })

  it('does not download the exercises until it is opened', async () => {
    await open(false)
    await settle()
    expect(dialog.loads).toBe(0)
    await closePage()

    await open(true)
    await settle()
    expect(dialog.loads).toBe(1)
    expect(pageText()).toContain('the exercise list')
  })

  it('keeps the form when the download fails', async () => {
    dialog.fail = true
    await open(true)
    await settle()

    expect(pageText()).toContain("Couldn't load the exercises")
    expect(pageText()).toContain('the form')
  })
})
