import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { NavLink } from 'react-router-dom'
import type { NavigationMenuListItem } from '../../utils/navigationUtils'
import { getToneClass } from '../toneClasses'
import { Button } from '../ui/Button'
import { DecorativeIcon } from '../ui/DecorativeIcon'
import { StatusMessageNotification } from '../ui/StatusMessageNotification'
import { ResponsiveVisibility } from '../visibility/ResponsiveVisibility'
import { FavouriteLinksMenu } from './FavouriteLinksMenu'
import { HomeButton } from './HomeButton'
import {
  navigationItemBaseClassName,
  navigationItemIconClassName,
} from './navigationItemStyles'
import { NavigationMenuList } from './NavigationMenuList'

type HeaderProps = {
  appName: string
  desktopMenuItems: NavigationMenuListItem[]
  tabletMenuItems: NavigationMenuListItem[]
  mobileMenuItems: NavigationMenuListItem[]
  mobileMenuOpen: boolean
  user: unknown
  mustChangePassword?: boolean
  onAuthClick: () => void
  onToggleMobileMenu: () => void
}

// 5rem leaves room for the 4rem header plus a small buffer below it.
const mobileMenuPanelBaseClassName =
  'fixed inset-x-3 top-16 z-40 box-border max-h-[min(75vh,calc(100dvh-5rem))] w-[calc(100vw-1.5rem)] max-w-[22rem] overflow-x-hidden overflow-y-auto rounded-2xl p-3 sm:absolute sm:right-0 sm:left-auto sm:top-full sm:mt-2 sm:w-80 sm:max-w-[calc(100vw-2rem)]'
const mobileMenuPanelGlassClassName = `${mobileMenuPanelBaseClassName} border border-white/70 bg-white/75 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900`
const mobileMenuPanelSolidClassName = `${mobileMenuPanelBaseClassName} border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900`

/** A text field of the signed-in user, or '' when it is missing. */
function readUserText(user: unknown, field: 'name' | 'email'): string {
  if (!user || typeof user !== 'object' || !(field in user)) {
    return ''
  }
  return String((user as Record<string, string | undefined>)[field])
}

/**
 * While the mobile menu is open, closes it on Escape or on a click outside
 * the menu (other than on the toggle button), returning focus to the toggle.
 */
function useMobileMenuDismissal(
  isOpen: boolean,
  menuContainerRef: RefObject<HTMLDivElement | null>,
  closeMenu: (restoreFocus?: boolean) => void,
) {
  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleDocumentClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) {
        return
      }
      const isToggleTarget =
        target instanceof HTMLElement &&
        target.closest('[data-mobile-menu-toggle]')
      if (isToggleTarget || menuContainerRef.current?.contains(target)) {
        return
      }
      closeMenu(true)
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu(true)
      }
    }

    document.addEventListener('click', handleDocumentClick, true)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('click', handleDocumentClick, true)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [closeMenu, isOpen, menuContainerRef])
}

export function Header({
  appName,
  desktopMenuItems,
  tabletMenuItems,
  mobileMenuItems,
  mobileMenuOpen,
  user,
  mustChangePassword,
  onAuthClick,
  onToggleMobileMenu,
}: Readonly<HeaderProps>) {
  const menuContainerRef = useRef<HTMLDivElement | null>(null)

  const headerUser = readUserText(user, 'name')
  const headerUserEmail = readUserText(user, 'email')

  const headerUserLabel = headerUser || headerUserEmail || 'Signed in'
  const showRestrictedBadge = Boolean(mustChangePassword)
  const showUserBadge = Boolean(headerUser || headerUserEmail)

  const handleAuthAction = () => {
    onAuthClick()
  }

  const closeMobileMenu = useCallback(
    (restoreFocus = false) => {
      if (!mobileMenuOpen) {
        return
      }

      onToggleMobileMenu()

      if (restoreFocus) {
        document
          .querySelector<HTMLButtonElement>('button[data-mobile-menu-toggle]')
          ?.focus()
      }
    },
    [mobileMenuOpen, onToggleMobileMenu],
  )

  const menuLinkClassName = navigationItemBaseClassName

  useMobileMenuDismissal(mobileMenuOpen, menuContainerRef, closeMobileMenu)

  return (
    <nav className="sticky top-0 z-30 h-16 w-full max-w-full border-b border-slate-200 bg-white text-slate-900 shadow-sm transition-colors dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex h-full w-full min-w-0 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand / user information */}
        <div className="flex min-w-0 flex-shrink flex-col">
          <div className="flex min-w-0 items-center gap-2">
            <NavLink
              to="/"
              className="block min-w-0 max-w-full truncate text-lg font-semibold text-slate-900 transition-colors dark:text-slate-100"
            >
              <span className="block truncate">{appName}</span>
            </NavLink>
          </div>

          {showUserBadge ? (
            <div className="min-w-0 max-w-full">
              <span className="block max-w-full truncate text-xs">
                {headerUserLabel}
              </span>
            </div>
          ) : null}
        </div>

        {/* Navigation */}
        <div className="flex min-w-0 flex-shrink flex-wrap items-center justify-end gap-2">
          {/* Desktop navigation */}
          <ResponsiveVisibility visibleOn="desktop">
            <div className="flex min-w-0 flex-wrap items-end justify-end gap-2">
              <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                <HomeButton
                  variant="desktop"
                  onToggleMobileMenu={onToggleMobileMenu}
                />

                <FavouriteLinksMenu variant="header" />

                {showRestrictedBadge ? null : (
                  <NavigationMenuList
                    className="flex min-w-0 flex-wrap items-center justify-end gap-2"
                    items={desktopMenuItems.filter((item) => item.to !== '/')}
                  />
                )}

                <button
                  type="button"
                  onClick={handleAuthAction}
                  className={`${menuLinkClassName} max-w-full`}
                >
                  <span className={navigationItemIconClassName}>
                    <DecorativeIcon
                      icon={user ? 'lock' : 'user'}
                      className="h-4 w-4"
                    />
                  </span>

                  <span className="truncate leading-none">
                    {user ? 'Log out' : 'Login'}
                  </span>
                </button>
              </div>

              {showRestrictedBadge ? (
                <StatusMessageNotification
                  message="Password reset required"
                  tone="error"
                />
              ) : null}
            </div>
          </ResponsiveVisibility>

          {/* Tablet navigation */}
          <ResponsiveVisibility visibleOn="tablet">
            <div className="relative min-w-0">
              <HomeButton variant="tablet" />

              <Button
                data-mobile-menu-toggle
                onClick={onToggleMobileMenu}
                aria-expanded={mobileMenuOpen}
                aria-controls="tablet-navigation-menu"
                aria-haspopup="dialog"
                className={getToneClass(
                  'default',
                  'inline-flex max-w-full items-center gap-2 px-4 py-2 text-sm font-medium',
                )}
              >
                <DecorativeIcon icon="grid" className="h-4 w-4 shrink-0" />
                <span>Menu</span>
              </Button>

              {mobileMenuOpen ? (
                <div
                  id="tablet-navigation-menu"
                  ref={menuContainerRef}
                  aria-label="Navigation menu"
                  className={mobileMenuPanelGlassClassName}
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <FavouriteLinksMenu />

                    <NavigationMenuList
                      className="flex min-w-0 flex-col gap-2"
                      items={tabletMenuItems.filter((item) => item.to !== '/')}
                    />

                    <div className="mt-2 flex min-w-0 flex-col gap-2 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        onClick={handleAuthAction}
                        className={`${menuLinkClassName} max-w-full`}
                      >
                        <span className={navigationItemIconClassName}>
                          <DecorativeIcon
                            icon={user ? 'lock' : 'user'}
                            className="h-4 w-4"
                          />
                        </span>

                        <span className="truncate leading-none">
                          {user ? 'Logout' : 'Login'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </ResponsiveVisibility>

          {/* Mobile navigation */}
          <ResponsiveVisibility visibleOn="mobile">
            <div className="relative min-w-0">
              <HomeButton variant="mobile" />

              <Button
                data-mobile-menu-toggle
                onClick={onToggleMobileMenu}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-navigation-menu"
                aria-haspopup="dialog"
                className={getToneClass(
                  'default',
                  'inline-flex max-w-full items-center gap-2 px-4 py-2 text-sm font-medium',
                )}
              >
                <DecorativeIcon icon="grid" className="h-4 w-4 shrink-0" />
                <span>Menu</span>
              </Button>

              {mobileMenuOpen ? (
                <div
                  id="mobile-navigation-menu"
                  ref={menuContainerRef}
                  aria-label="Navigation menu"
                  className={mobileMenuPanelSolidClassName}
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <FavouriteLinksMenu />

                    <NavigationMenuList
                      className="flex min-w-0 flex-col gap-2"
                      items={mobileMenuItems.filter((item) => item.to !== '/')}
                    />

                    <div className="mt-2 flex min-w-0 flex-col gap-2 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        onClick={handleAuthAction}
                        className={`${menuLinkClassName} max-w-full`}
                      >
                        <span className={navigationItemIconClassName}>
                          <DecorativeIcon
                            icon={user ? 'lock' : 'user'}
                            className="h-4 w-4"
                          />
                        </span>

                        <span className="truncate leading-none">
                          {user ? 'Logout' : 'Login'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </ResponsiveVisibility>
        </div>
      </div>
    </nav>
  )
}
