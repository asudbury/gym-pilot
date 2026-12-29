import { useEffect, useState } from 'react'
import { StatusMessageNotification } from './ui/StatusMessageNotification'

type Toast = { id: number; text: string; tone?: 'success' | 'error' }
type ToastDetail = Omit<Toast, 'id'>

const TOAST_DURATION_MS = 3000

/** Returns the toasts without the one with this id. */
function withoutToast(toasts: Toast[], id: number): Toast[] {
  return toasts.filter((toast) => toast.id !== id)
}

/** Shows a short-lived toast for each `gym-pilot-notification` window event. */
export default function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ToastDetail | undefined>).detail
      if (!detail) {
        return
      }
      const id = Date.now()
      setToasts((t) => [...t, { id, text: detail.text, tone: detail.tone }])
      globalThis.setTimeout(
        () => setToasts((t) => withoutToast(t, id)),
        TOAST_DURATION_MS,
      )
    }

    globalThis.addEventListener('gym-pilot-notification', handler)
    return () =>
      globalThis.removeEventListener('gym-pilot-notification', handler)
  }, [])

  if (!toasts.length) return null

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2">
      {toasts.map((t) => (
        // The `max-w-xs` and `mt-2` classes are added to maintain similar styling to the removed NotificationPill.
        <StatusMessageNotification
          key={t.id}
          message={t.text}
          tone={t.tone}
          className="max-w-xs mt-2"
        />
      ))}
    </div>
  )
}
