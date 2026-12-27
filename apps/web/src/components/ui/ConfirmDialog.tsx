import type { ToneName } from '../toneClasses'
import { Button } from './Button'
import { Modal } from './Modal'

type ConfirmDialogProps = {
  isOpen: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  confirmTone?: ToneName
  onConfirm: () => void
  onCancel: () => void
}

/** A small yes/no dialog. Escape or the backdrop count as cancel. */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmTone = 'destructive',
  onConfirm,
  onCancel,
}: Readonly<ConfirmDialogProps>) {
  return (
    <Modal isOpen={isOpen} onClose={onCancel} ariaLabel={title} size="dialog">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        {message}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button tone="default" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button tone={confirmTone} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
