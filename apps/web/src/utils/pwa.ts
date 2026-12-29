type NavigatorWithStandalone = Navigator & { standalone?: boolean }

/** Whether the browser is on an iPhone, iPad or iPod. */
export function isAppleDevice(
  userAgent = globalThis.navigator.userAgent,
): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent)
}

/**
 * Whether the app was opened from the Home Screen rather than a browser tab.
 */
export function isInstalledAsApp(
  navigatorRef: NavigatorWithStandalone = globalThis.navigator,
): boolean {
  return Boolean(
    navigatorRef.standalone ||
    globalThis.matchMedia('(display-mode: standalone)').matches,
  )
}

/** Advice on installing the app on this device. */
export function getInstallHint(isApple: boolean, isInstalled: boolean): string {
  if (isInstalled) {
    return 'You already have this app installed.'
  }

  if (isApple) {
    return 'On iPhone, tap Share and choose Add to Home Screen to create a shortcut.'
  }

  return "Preview mode: use your browser's install option to add this app to your device."
}
