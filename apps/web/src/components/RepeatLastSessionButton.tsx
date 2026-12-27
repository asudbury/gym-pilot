import { getUserSessions, logger } from '@gym-pilot/shared'
import { useEffect, useState } from 'react'
import {
  findLastRepeatableSession,
  getRepeatSessionLink,
} from '../features/session-record/domain/repeatSession'
import ActionButton from './ui/ActionButton'

/**
 * "Repeat last session": starts a new session filled in from the latest solo
 * or PT session. Renders nothing until there is one to repeat.
 */
export function RepeatLastSessionButton({
  userId,
}: Readonly<{ userId: string }>) {
  const [link, setLink] = useState<string | null>(null)

  useEffect(() => {
    let isActive = true
    getUserSessions(userId)
      .then(({ data }) => {
        const latest = findLastRepeatableSession(data ?? [])
        if (isActive) {
          setLink(latest ? getRepeatSessionLink(latest) : null)
        }
      })
      .catch((error: unknown) => {
        logger.warn('[RepeatLastSessionButton] Could not load sessions', error)
      })

    return () => {
      isActive = false
    }
  }, [userId])

  return link ? (
    <ActionButton
      icon="clipboard"
      label="Repeat last session"
      mobileLabel="Repeat last session"
      tone="default"
      to={link}
    />
  ) : null
}
