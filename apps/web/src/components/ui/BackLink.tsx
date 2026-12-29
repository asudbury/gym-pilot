import { Link, useNavigate } from 'react-router-dom'
import { getToneClass } from '../../components/toneClasses'
import { formatBackLabel } from '../../utils/formatUtils'
import { DecorativeIcon } from './DecorativeIcon'

type BackLinkProps = {
  to?: string
  label?: string
  className?: string
  variant?: 'button' | 'inline'
}

/** Link to `to`, or back to the previous page when `to` is not given. */
export function BackLink({
  to,
  label = 'Back',
  className = '',
  variant = 'button',
}: Readonly<BackLinkProps>) {
  const navigate = useNavigate()

  const content = (
    <span className="flex items-center gap-2">
      <DecorativeIcon icon="back" className="h-4 w-4" />
      <span>{formatBackLabel(label)}</span>
    </span>
  )

  if (variant === 'inline') {
    if (!to) {
      return (
        <button
          type="button"
          onClick={() => navigate(-1)}
          className={className || 'inline-flex items-center gap-2'}
        >
          {content}
        </button>
      )
    }

    return (
      <Link to={to} className={className || 'inline-flex items-center gap-2'}>
        {content}
      </Link>
    )
  }

  if (!to) {
    return (
      <button
        type="button"
        onClick={() => navigate(-1)}
        className={getToneClass(
          'default',
          className || 'px-4 py-2 text-sm font-medium',
        )}
      >
        {content}
      </button>
    )
  }

  return (
    <Link
      to={to}
      className={getToneClass(
        'default',
        className || 'px-4 py-2 text-sm font-medium',
      )}
    >
      {content}
    </Link>
  )
}
