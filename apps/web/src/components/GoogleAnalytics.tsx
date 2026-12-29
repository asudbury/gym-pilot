import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

declare global {
  // Globals set up by the Google Analytics tag. `var` is required to declare
  // a property of globalThis.
  // eslint-disable-next-line no-var
  var dataLayer: unknown[] | undefined
  // eslint-disable-next-line no-var
  var gtag: ((...args: unknown[]) => void) | undefined
}

const ANALYTICS_ID = 'G-P2QV3LZH5Y'
const ANALYTICS_ENABLED = import.meta.env?.VITE_ENABLE_ANALYTICS === 'true'

/**
 * Reports each page view to Google Analytics. Does nothing on localhost or
 * unless `VITE_ENABLE_ANALYTICS` is "true". Renders nothing.
 */
export function GoogleAnalytics() {
  const location = useLocation()

  useEffect(() => {
    if (!ANALYTICS_ENABLED || globalThis.location.hostname === 'localhost') {
      return
    }

    if (!document.getElementById('gym-pilot-analytics-script')) {
      const analyticsScript = document.createElement('script')
      analyticsScript.id = 'gym-pilot-analytics-script'
      analyticsScript.async = true
      analyticsScript.src = `https://www.googletagmanager.com/gtag/js?id=${ANALYTICS_ID}`
      document.head.appendChild(analyticsScript)
    }

    globalThis.dataLayer = globalThis.dataLayer ?? []
    globalThis.gtag =
      globalThis.gtag ??
      ((...args: unknown[]) => {
        globalThis.dataLayer?.push(args)
      })

    globalThis.gtag('js', new Date())
    globalThis.gtag('config', ANALYTICS_ID, {
      page_path: location.hash || location.pathname + location.search,
    })
  }, [location])

  return null
}
