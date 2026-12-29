import clsx from 'clsx'
import { useMemo } from 'react'
import { logger } from '@gym-pilot/shared'
import { DecorativeIcon } from './DecorativeIcon'

type StatusTone = 'default' | 'error' | 'success' | 'info'

interface StatusMessageNotificationProps {
  /**
   * What to show: a string, an Error, an object with a `message` (such as a
   * Supabase error), or null for nothing. Other values are shown as JSON.
   */
  message: unknown
  tone?: StatusTone
  className?: string
  onDismiss?: () => void
}

/**
 * Shows a status or error message. Renders nothing when there is no message.
 */
export function StatusMessageNotification({
  message,
  tone = 'default',
  className,
  onDismiss,
}: Readonly<StatusMessageNotificationProps>) {
  const resolvedMessage = useMemo(() => {
    if (message === null || message === undefined) {
      return null
    }

    if (typeof message === 'string') {
      return message
    }

    if (message instanceof Error) {
      return message.message
    }

    if (typeof message === 'object') {
      // Objects with a 'message' property, such as Supabase errors.
      if ('message' in message && typeof message.message === 'string') {
        return message.message
      }

      // Other objects: JSON gives more information than '[object Object]'.
      try {
        return `An unexpected error occurred: ${JSON.stringify(message)}`
      } catch (jsonError) {
        logger.warn(
          'Failed to JSON.stringify error object in StatusMessage:',
          jsonError,
        )
        return 'An unexpected error occurred.'
      }
    }

    if (
      typeof message === 'number' ||
      typeof message === 'boolean' ||
      typeof message === 'bigint'
    ) {
      return `An unexpected error occurred: ${message}`
    }

    return 'An unexpected error occurred.'
  }, [message])

  if (!resolvedMessage) {
    return null
  }

  const toneClasses = {
    error:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200',
    success:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200',
    info: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200',
    default:
      'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
  }

  return (
    <div
      className={clsx(
        'mt-4 rounded-2xl border px-4 py-3 text-sm flex items-center justify-between',
        toneClasses[tone],
        className,
      )}
    >
      <div>{resolvedMessage}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="ml-4 p-1 rounded-full hover:bg-opacity-75 focus:outline-none focus:ring-2 focus:ring-offset-2"
        >
          <DecorativeIcon icon="close" className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
