import { Suspense, useEffect } from 'react'
import { Routes, useLocation } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import { Header } from './components/navigation/Header'
import { PendingSessionsNotice } from './components/PendingSessionsNotice'
import { Button } from './components/ui/Button'
import { BottomNavigation } from './features/app-shell/components/BottomNavigation'
import { useAppShell } from './features/app-shell/hooks/useAppShell'
import { createAuthRoutes } from './routes/authRoutes'
import { createPublicRoutes } from './routes/publicRoutes'
import { getInstallHint } from './utils/pwa'

/** Scrolls back to the top whenever the route changes. */
function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

/** The app shell: header, notices, routes and bottom navigation. */
function App() {
  // Add PWA class to HTML element if in standalone mode
  useEffect(() => {
    const isPwa =
      globalThis.matchMedia('(display-mode: standalone)').matches ||
      (globalThis.navigator as unknown as { standalone: boolean }).standalone
    if (isPwa) {
      document.documentElement.classList.add('pwa')
    } else {
      document.documentElement.classList.remove('pwa')
    }
  }, [])

  const {
    appName,
    broadcastMessage,
    currentRouteVisibility,
    desktopMenuItems,
    handleAuthClick,
    isCurrentRouteVisible,
    mobileMenuItems,
    mustChangePassword,
    setMobileMenuOpen,
    showInstallHint,
    setShowInstallHint,
    tabletMenuItems,
    user,
    mobileMenuOpen,
  } = useAppShell()

  return (
    <div className="min-h-screen bg-slate-50 pb-16 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100 pwa:pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <ScrollToTop />
      {broadcastMessage.trim() ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-900">
          {broadcastMessage}
        </div>
      ) : null}
      {showInstallHint ? (
        <div className="border-b border-slate-200 bg-slate-900 px-4 py-3 text-sm text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <span>{getInstallHint(true, false)}</span>
            <Button
              onClick={() => setShowInstallHint(false)}
              className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              Close
            </Button>
          </div>
        </div>
      ) : null}
      <Header
        appName={appName}
        desktopMenuItems={desktopMenuItems}
        tabletMenuItems={tabletMenuItems}
        mobileMenuItems={mobileMenuItems}
        mobileMenuOpen={mobileMenuOpen}
        user={user}
        mustChangePassword={mustChangePassword}
        onAuthClick={handleAuthClick} // This prop is still needed for auth actions
        onToggleMobileMenu={() => setMobileMenuOpen((current) => !current)} // This prop is still needed for mobile menu
      />

      <PendingSessionsNotice userId={user?.id} />

      {currentRouteVisibility && !isCurrentRouteVisible ? (
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-semibold">
            This screen is not available for your current tier or device.
          </h1>
        </div>
      ) : (
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="mx-auto flex max-w-6xl px-4 py-8 text-sm text-slate-600 sm:px-6 lg:px-8">
                Loading…
              </div>
            }
          >
            <Routes>
              {createAuthRoutes()}
              {createPublicRoutes({
                user,
              })}
            </Routes>
          </Suspense>
        </ErrorBoundary>
      )}
      <BottomNavigation />
    </div>
  )
}

export default App
