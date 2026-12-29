import { useState, useEffect } from 'react'

/** Whether a CSS media query matches, updated as it changes. */
function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => {
    if (typeof window !== 'undefined') {
      return globalThis.matchMedia(query).matches
    }
    return false
  })

  useEffect(() => {
    const media = globalThis.matchMedia(query)
    const listener = () => setMatches(media.matches)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [query])

  return matches
}

/** Whether the window is at least as wide as Tailwind's `lg` breakpoint. */
// Pre-defined media queries for Tailwind CSS breakpoints
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)') // lg breakpoint
