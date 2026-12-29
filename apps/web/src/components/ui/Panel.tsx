import type { HTMLAttributes, ReactNode } from 'react'

type PanelVariant = 'default' | 'muted' | 'white'
type PanelPadding = 'sm' | 'md' | 'lg'

const PADDING_CLASS_NAMES: Record<PanelPadding, string> = {
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
}

type PanelProps = HTMLAttributes<HTMLElement> & {
  children: ReactNode
  className?: string
  variant?: PanelVariant
  padding?: PanelPadding
}

/**
 * Bordered box. A `bg-*` class in `className` replaces the variant's
 * background.
 */
export function Panel({
  children,
  className = '',
  variant = 'default',
  padding = 'md',
  ...props
}: PanelProps) {
  const variantClassName = variant === 'muted' ? 'bg-slate-50' : 'bg-white'
  const paddingClassName = PADDING_CLASS_NAMES[padding]
  const hasCustomBackgroundClass = /(^|\s)bg-[^\s]+/.test(className)
  const backgroundClassName = hasCustomBackgroundClass ? '' : variantClassName

  return (
    <div
      className={`rounded-2xl border border-slate-200 ${backgroundClassName} ${paddingClassName} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  )
}
