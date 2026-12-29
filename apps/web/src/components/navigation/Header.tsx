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

type AuthButtonProps = {
  isSignedIn: boolean
  signOutLabel: string
  onClick: () => void
}

/** Signs the user out, or takes a signed-out visitor to the login page. */
function AuthButton({
  isSignedIn,
  signOutLabel,
  onClick,
}: Readonly<AuthButtonProps>) {
  return (
    <button
      type="button"
      onClick={() => onClick()}
      className={`${navigationItemBaseClassName} max-w-full`}
    >
      <span className={navigationItemIconClassName}>
        <DecorativeIcon
          icon={isSignedIn ? 'lock' : 'user'}
          className="h-4 w-4"
        />
      </span>

      <span className="truncate leading-none">
        {isSignedIn ? signOutLabel : 'Login'}
      </span>
    </button>
  )
}

type CompactMenuProps = {
  variant: 'tablet' | 'mobile'
  items: NavigationMenuListItem[]
  panelClassName: string
  isOpen: boolean
  isSignedIn: boolean
  menuContainerRef: RefObject<HTMLDivElement | null>
  onAuthClick: () => void
  onToggle: () => void
}

/** The home button and drop-down menu shown on tablets and phones. */
function CompactMenu({
  variant,
  items,
  panelClassName,
  isOpen,
  isSignedIn,
  menuContainerRef,
  onAuthClick,
  onToggle,
}: Readonly<CompactMenuProps>) {
  const menuId = `${variant}-navigation-menu`

  return (
    <ResponsiveVisibility visibleOn={variant}>
      <div className="relative min-w-0">
        <HomeButton variant={variant} />

        <Button
          data-mobile-menu-toggle
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={menuId}
          aria-haspopup="dialog"
          className={getToneClass(
            'default',
            'inline-flex max-w-full items-center gap-2 px-4 py-2 text-sm font-medium',
          )}
        >
          <DecorativeIcon icon="grid" className="h-4 w-4 shrink-0" />
          <span>Menu</span>
        </Button>

        {isOpen ? (
          <div
            id={menuId}
            ref={menuContainerRef}
            aria-label="Navigation menu"
            className={panelClassName}
          >
            <div className="flex min-w-0 flex-col gap-2">
              <FavouriteLinksMenu />

              <NavigationMenuList
                className="flex min-w-0 flex-col gap-2"
                items={items.filter((item) => item.to !== '/')}
              />

              <div className="mt-2 flex min-w-0 flex-col gap-2 border-t border-slate-200 pt-3">
                <AuthButton
                  isSignedIn={isSignedIn}
                  signOutLabel="Logout"
                  onClick={onAuthClick}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </ResponsiveVisibility>
  )
}

/**
 * The bar at the top of every page: app name, user and navigation for each
 * screen size.
 */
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

                <AuthButton
                  isSignedIn={Boolean(user)}
                  signOutLabel="Log out"
                  onClick={onAuthClick}
                />
              </div>

              {showRestrictedBadge ? (
                <StatusMessageNotification
                  message="Password reset required"
                  tone="error"
                />
              ) : null}
            </div>
          </ResponsiveVisibility>

          <CompactMenu
            variant="tablet"
            items={tabletMenuItems}
            panelClassName={mobileMenuPanelGlassClassName}
            isOpen={mobileMenuOpen}
            isSignedIn={Boolean(user)}
            menuContainerRef={menuContainerRef}
            onAuthClick={onAuthClick}
            onToggle={onToggleMobileMenu}
          />
          <CompactMenu
            variant="mobile"
            items={mobileMenuItems}
            panelClassName={mobileMenuPanelSolidClassName}
            isOpen={mobileMenuOpen}
            isSignedIn={Boolean(user)}
            menuContainerRef={menuContainerRef}
            onAuthClick={onAuthClick}
            onToggle={onToggleMobileMenu}
          />
        </div>
      </div>
    </nav>
  )
}
