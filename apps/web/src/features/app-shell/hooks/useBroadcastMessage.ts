import { useEffect, useState } from 'react'
import { loadAppSetting, logger } from '@gym-pilot/shared'

/**
 * The message the admin is showing to everyone, or '' when there is none or it
 * cannot be loaded.
 */
export function useBroadcastMessage() {
  const [broadcastMessage, setBroadcastMessage] = useState('')

  useEffect(() => {
    let isActive = true

    const refreshBroadcastMessage = async () => {
      try {
        const message = await loadAppSetting('broadcast_messages', '')

        if (isActive) {
          setBroadcastMessage(typeof message === 'string' ? message : '')
        }
      } catch (error) {
        logger.error('Failed to load broadcast message', error)
        if (isActive) {
          setBroadcastMessage('')
        }
      }
    }

    void refreshBroadcastMessage()

    const handleSettingsUpdated = () => {
      void refreshBroadcastMessage()
    }

    globalThis.addEventListener(
      'gym-pilot-settings-updated',
      handleSettingsUpdated,
    )

    return () => {
      isActive = false
      globalThis.removeEventListener(
        'gym-pilot-settings-updated',
        handleSettingsUpdated,
      )
    }
  }, [])

  return { broadcastMessage }
}
