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

export function resolvePostLoginRedirectPath(from?: string | null) {
  const normalizedFrom = from?.trim()

  if (!normalizedFrom || normalizedFrom === '/login') {
    return '/'
  }

  return normalizedFrom
}
