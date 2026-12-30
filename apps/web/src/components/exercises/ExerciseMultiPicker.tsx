import { logger } from '@gym-pilot/shared'
import { useEffect, useState, type ComponentType } from 'react'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import type { ExerciseMultiPickerProps } from './ExerciseMultiPickerDialog'

/**
 * Dialog for picking several exercises. The dialog brings the whole exercise
 * list with it, so it is only downloaded when first opened. A failed download
 * shows a message here, because an error would take down the page and the form
 * the user is filling in.
 */
export function ExerciseMultiPicker(props: Readonly<ExerciseMultiPickerProps>) {
  const { isOpen, onCancel } = props
  const [Dialog, setDialog] =
    useState<ComponentType<ExerciseMultiPickerProps> | null>(null)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    if (!isOpen || Dialog) {
      return
    }

    let isActive = true
    setHasFailed(false)
    import('./ExerciseMultiPickerDialog')
      .then(({ ExerciseMultiPickerDialog }) => {
        if (isActive) {
          setDialog(() => ExerciseMultiPickerDialog)
        }
      })
      .catch((error: unknown) => {
        logger.warn('[ExerciseMultiPicker] Could not load exercises', error)
        if (isActive) {
          setHasFailed(true)
        }
      })

    return () => {
      isActive = false
    }
  }, [isOpen, Dialog])

  if (Dialog) {
    return <Dialog {...props} />
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      ariaLabel="Exercise picker"
      size="dialog"
    >
      <p role="status" className="text-sm text-slate-600">
        {hasFailed
          ? "Couldn't load the exercises. Check your connection and try again."
          : 'Loading exercises…'}
      </p>
      <Button tone="default" onClick={onCancel} className="mt-4">
        Close
      </Button>
    </Modal>
  )
}
