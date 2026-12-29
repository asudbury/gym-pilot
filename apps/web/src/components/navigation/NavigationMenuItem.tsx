import { NavLink } from 'react-router-dom'
import { DecorativeIcon } from '../ui/DecorativeIcon'
import type { NavigationMenuItemProps } from '../../utils/navigationUtils'

/** One link in a navigation menu. */
export function NavigationMenuItem({
  to,
  children,
  onClick,
  className,
  icon,
}: Readonly<NavigationMenuItemProps>) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={[
        'inline-flex items-center justify-start gap-2 rounded-lg border border-transparent px-2 py-1.5 text-sm font-medium text-slate-700 transition-all duration-200 hover:border-slate-400 hover:bg-slate-100 hover:font-semibold hover:shadow-sm dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon ? (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center text-slate-500 dark:text-slate-400">
          <DecorativeIcon icon={icon} className="h-4 w-4" />
        </span>
      ) : null}
      <span className="leading-none">{children}</span>
    </NavLink>
  )
}
