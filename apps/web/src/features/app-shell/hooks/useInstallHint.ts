import { useEffect, useState } from 'react'
import { isAppleDevice, isInstalledAsApp } from '../../../utils/pwa'
import { INSTALL_HINT_KEY } from '../../../constants/storageKeys'

/**
 * Whether to suggest installing the app: only on Apple devices where it is not
 * installed and the hint has not been dismissed.
 */
export function useInstallHint() {
  const [showInstallHint, setShowInstallHint] = useState(false)

  useEffect(() => {
    const isApple = isAppleDevice()
    const isInstalled = isInstalledAsApp()

    if (typeof window === 'undefined') {
      return
    }

    const dismissed =
      globalThis.localStorage.getItem(INSTALL_HINT_KEY) === 'true'

    if (isInstalled || !isApple || dismissed) {
      setShowInstallHint(false)
      return
    }

    setShowInstallHint(true)
  }, [])

  const handleSetShowInstallHint = (value: boolean) => {
    setShowInstallHint(value)

    if (typeof window !== 'undefined' && !value) {
      globalThis.localStorage.setItem(INSTALL_HINT_KEY, 'true')
    }
  }

  return { showInstallHint, setShowInstallHint: handleSetShowInstallHint }
}
