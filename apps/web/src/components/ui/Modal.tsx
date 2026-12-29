import { type ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

type ModalProps = {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
  ariaLabel?: string
  /** 'full' fills the screen (pickers); 'dialog' is a small centred box (confirmations). */
  size?: 'full' | 'dialog'
}

const SIZE_CLASSES = {
  full: 'h-full max-h-none w-full max-w-none p-0',
  dialog:
    'h-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5 dark:bg-slate-900',
} as const

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/** Dialog shown on top of the page. */
export function Modal({
  isOpen,
  onClose,
  children,
  ariaLabel = 'Dialog',
  size = 'full',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const dialogElement = dialogRef.current

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialogElement) {
        return
      }

      const focusableElements = Array.from(
        dialogElement.querySelectorAll<HTMLElement>(focusableSelector),
      )

      if (focusableElements.length === 0) {
        event.preventDefault()
        dialogElement.focus()
        return
      }

      const firstElement = focusableElements[0]
      const lastElement = focusableElements.at(-1) ?? firstElement
      const activeElement = document.activeElement

      if (event.shiftKey && activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleEscape)
    document.addEventListener('keydown', handleTabKey)
    globalThis.setTimeout(() => {
      const firstFocusable =
        dialogElement?.querySelector<HTMLElement>(focusableSelector)
      if (firstFocusable) {
        firstFocusable.focus()
        return
      }

      dialogElement?.focus()
    }, 0)

    return () => {
      document.body.style.overflow = 'auto'
      document.removeEventListener('keydown', handleEscape)
      document.removeEventListener('keydown', handleTabKey)
      previouslyFocusedElement?.focus()
    }
  }, [isOpen, onClose])

  if (!isOpen) {
    return null
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Clicking the backdrop closes the modal; Escape does the same from the keyboard. */}
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      <dialog
        ref={dialogRef}
        open
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        className={`relative m-0 bg-white text-inherit shadow-lg ${SIZE_CLASSES[size]}`}
      >
        {children}
      </dialog>
    </div>,
    document.body,
  )
}
