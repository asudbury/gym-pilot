import type { UserRole } from '@gym-pilot/types'
import type { TierVisibilityRules } from '../features/visibility/domain/tierDeviceVisibility'
import type { DecorativeIconName } from '../components/ui/DecorativeIcon'

/** A menu entry and who can see it. */
export type NavMetaItem = {
  key: string
  label: string
  to: string
  icon?: DecorativeIconName
  requireAuth?: boolean
  requiredRole?: UserRole | UserRole[]
  requireClubId?: boolean
  visibility?: TierVisibilityRules
}

/** Every entry in the navigation menus, in order. */
export const navigationMeta: NavMetaItem[] = [
  {
    key: 'Home',
    label: 'Home',
    to: '/',
    icon: 'home',
    requireAuth: false,
    visibility: {
      minTier: 'free',
      visibleOn: ['desktop', 'mobile', 'tablet'],
    },
  },
  {
    key: 'exercises',
    label: 'Exercises',
    to: '/exercises',
    icon: 'dumbbell',
    requireAuth: false,
    visibility: {
      minTier: 'free',
      visibleOn: ['desktop', 'tablet', 'mobile'],
    },
  },
  // {
  //   key: 'plans',
  //   label: 'Plans',
  //   to: '/plans',
  //   icon: 'clipboard',
  //   requireAuth: true,
  // },
  // {
  //   key: 'assignments',
  //   label: 'Assignments',
  //   to: '/assignments',
  //   icon: 'tasks',
  //   requireAuth: true,
  // },
  {
    key: 'timetable',
    label: 'Timetable',
    to: '/timetable',
    icon: 'calendar',
    requireAuth: false,
    visibility: {
      minTier: 'free',
      visibleOn: ['desktop', 'tablet', 'mobile'],
    },
  },
  // {
  //   key: 'imported-workouts',
  //   label: 'Imported Workouts',
  //   to: '/imported-workouts',
  //   icon: 'upload',
  //   requireAuth: true,
  //   visibility: {
  //     minTier: 'free',
  //     visibleOn: ['desktop', 'tablet', 'mobile'],
  //   },
  // },
  {
    key: 'preferences',
    label: 'Preferences',
    to: '/preferences',
    icon: 'preferences',
    requireAuth: true,
    visibility: {
      minTier: 'free',
      visibleOn: ['desktop', 'tablet', 'mobile'],
    },
  },
  {
    key: 'admin',
    label: 'Admin',
    to: '/admin',
    icon: 'settings',
    requiredRole: 'admin',
    requireAuth: true,
    visibility: {
      minTier: 'free',
      visibleOn: ['desktop', 'tablet', 'mobile'],
    },
  },
  {
    key: 'help',
    label: 'Help',
    to: '/help',
    icon: 'help',
    visibility: {
      minTier: 'free',
      visibleOn: ['desktop', 'tablet', 'mobile'],
    },
  },
]
