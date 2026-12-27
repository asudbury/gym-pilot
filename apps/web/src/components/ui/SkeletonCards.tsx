type SkeletonCardsProps = {
  /** Read out by screen readers in place of the placeholders. */
  label: string
  count?: number
  /** Grid classes for the cards, to match the layout they stand in for. */
  className?: string
}

const LINE_WIDTHS = ['w-2/3', 'w-1/2', 'w-5/6'] as const

/**
 * Grey outlines of cards shown while a list loads, so the page doesn't jump
 * when the content arrives. Pulses unless the user prefers reduced motion.
 */
export function SkeletonCards({
  label,
  count = 3,
  className = 'grid gap-3',
}: Readonly<SkeletonCardsProps>) {
  return (
    <output aria-live="polite" className={`block ${className}`}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 motion-safe:animate-pulse dark:border-slate-700 dark:bg-slate-900"
        >
          {LINE_WIDTHS.map((width) => (
            <div
              key={width}
              className={`h-3 rounded-full bg-slate-200 dark:bg-slate-700 ${width}`}
            />
          ))}
        </div>
      ))}
    </output>
  )
}
