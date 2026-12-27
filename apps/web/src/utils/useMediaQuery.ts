import { useState, useEffect } from 'react'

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

// Pre-defined media queries for Tailwind CSS breakpoints
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)') // lg breakpoint
