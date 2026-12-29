import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'
import { ResponsiveVisibility } from './ResponsiveVisibility'

type DeviceVisibilityProps<T extends ElementType = 'div'> = {
  as?: T
  children: ReactNode
  className?: string
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'children' | 'className'>

/** Shows its children on desktop only. */
export function DesktopOnly<T extends ElementType = 'div'>(
  props: DeviceVisibilityProps<T>,
) {
  return <ResponsiveVisibility {...props} visibleOn="desktop" />
}

/** Shows its children on mobile only. */
export function MobileOnly<T extends ElementType = 'div'>(
  props: DeviceVisibilityProps<T>,
) {
  return <ResponsiveVisibility {...props} visibleOn="mobile" />
}

/** Hides its children on desktop. */
export function NotOnDesktop<T extends ElementType = 'div'>(
  props: DeviceVisibilityProps<T>,
) {
  return <ResponsiveVisibility {...props} hiddenOn="desktop" />
}
