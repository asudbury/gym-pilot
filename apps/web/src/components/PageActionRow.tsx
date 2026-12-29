import type { ReactNode } from 'react'

type PageActionRowProps = {
  children: ReactNode
  className?: string
}

/** Lays out a page's action buttons in a row. */
export function PageActionRow({
  children,
  className = '',
}: Readonly<PageActionRowProps>) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className}`.trim()}
    >
      {children}
    </div>
  )
}

/** Groups related buttons within a `PageActionRow`. */
export function PageActionGroup({
  children,
  className = '',
}: Readonly<PageActionRowProps>) {
  return (
    <div
      className={`flex flex-col gap-2 sm:flex-row sm:flex-wrap ${className}`.trim()}
    >
      {children}
    </div>
  )
}
