/** Device sizes the app adapts to. */
export type DeviceType = 'mobile' | 'tablet' | 'desktop'

/**
 * Which account tiers and devices can see something. Rules left out allow
 * everyone.
 */
export type TierVisibilityRules = {
  minTier?: string
  allowedTiers?: string[]
  visibleOn?: DeviceType[]
}

const tierRank: Record<string, number> = {
  free: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
}

/** The device type for a width in pixels, by default the window's. */
export function getDeviceType(width?: number): DeviceType {
  const resolvedWidth = width ?? window.innerWidth

  if (resolvedWidth < 640) {
    return 'mobile'
  }

  if (resolvedWidth < 1024) {
    return 'tablet'
  }

  return 'desktop'
}

/** Whether the rules allow this account tier and device. */
export function isVisibleForTierAndDevice(
  tier: string | null | undefined,
  device: DeviceType,
  rules: TierVisibilityRules = {},
) {
  const normalizedTier = (tier ?? 'free').toLowerCase()
  const minTier = rules.minTier?.toLowerCase()
  const allowedTiers = rules.allowedTiers?.map((value) => value.toLowerCase())

  if (minTier && (tierRank[normalizedTier] ?? 0) < (tierRank[minTier] ?? 0)) {
    return false
  }

  if (allowedTiers && !allowedTiers.includes(normalizedTier)) {
    return false
  }

  if (rules.visibleOn && rules.visibleOn.length > 0) {
    return rules.visibleOn.includes(device)
  }

  return true
}
