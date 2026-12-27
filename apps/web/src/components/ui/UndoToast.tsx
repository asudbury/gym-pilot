import { Button } from './Button'

/** A bar above the bottom navigation with a message and an Undo button. */
export function UndoToast({
  message,
  onUndo,
}: Readonly<{ message: string; onUndo: () => void }>) {
  return (
    <output
      aria-live="polite"
      className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg pwa:bottom-[calc(5rem+env(safe-area-inset-bottom))] dark:bg-slate-100 dark:text-slate-900"
    >
      <span>{message}</span>
      <Button tone="chip" className="shrink-0 font-semibold" onClick={onUndo}>
        Undo
      </Button>
    </output>
  )
}
