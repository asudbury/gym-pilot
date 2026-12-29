import type { TierVisibilityRules } from '../../visibility/domain/tierDeviceVisibility'

/** Which account tiers and devices can see each route. */
export const routeVisibilityRules: Record<
  string,
  TierVisibilityRules | undefined
> = {
  '/record-session': {
    minTier: 'free',
    visibleOn: ['desktop', 'tablet', 'mobile'],
  },
  '/sessions': {
    minTier: 'free',
    visibleOn: ['desktop', 'tablet', 'mobile'],
  },
}
