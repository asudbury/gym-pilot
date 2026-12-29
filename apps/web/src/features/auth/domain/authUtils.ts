/** The full URL of the home page under hash routing. */
export function getHashHomeUrl(
  locationHref = typeof window === 'undefined'
    ? 'http://localhost/'
    : globalThis.location.href,
) {
  const targetUrl = new URL(
    locationHref,
    typeof window === 'undefined'
      ? 'http://localhost/'
      : globalThis.location.origin,
  )
  targetUrl.hash = '#/'
  return targetUrl.toString()
}

/** Where to go after signing in: the page asked for, or home. */
export function resolvePostLoginRedirectPath(from?: string | null) {
  const normalizedFrom = from?.trim()

  if (!normalizedFrom || normalizedFrom === '/login') {
    return '/'
  }

  return normalizedFrom
}
