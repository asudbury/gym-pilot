# Showing UI by device and subscription tier

Two separate mechanisms decide what a user sees:

| Rule | How it works | Use it for |
| --- | --- | --- |
| Device (mobile, tablet, desktop) | CSS classes on a wrapper element, with no JavaScript | Swapping layouts or hiding parts of a page |
| Subscription tier (free, bronze, silver, gold), optionally combined with device | The pure function `isVisibleForTierAndDevice` | Deciding which navigation entries or features a user gets |

Breakpoints are the same in both: mobile below 640px, tablet from 640px to 1023px, desktop from 1024px (Tailwind's `sm` and `lg`).

## Device visibility

[DeviceVisibility.tsx](../apps/web/src/components/visibility/DeviceVisibility.tsx) provides the components to use:

| Component | Visible on |
| --- | --- |
| `<DesktopOnly>` | desktop |
| `<MobileOnly>` | mobile |
| `<NotOnDesktop>` | mobile and tablet |

```tsx
import { DesktopOnly, MobileOnly } from '../components/visibility/DeviceVisibility'

<DesktopOnly>
  <WorkoutTable />
</DesktopOnly>
<MobileOnly as="section" className="space-y-2">
  <WorkoutCards />
</MobileOnly>
```

All three wrap [ResponsiveVisibility](../apps/web/src/components/visibility/ResponsiveVisibility.tsx). For any other combination, use it directly with `visibleOn` or `hiddenOn`:

```tsx
<ResponsiveVisibility visibleOn="tablet">…</ResponsiveVisibility>
```

`as` sets the wrapper element (a `div` by default), and other props pass through to it.

Both views are rendered and CSS hides one, so this is cheap to switch but renders twice. If one side is expensive, branch on `useDeviceType()` instead.

## Tier and device rules in code

[tierDeviceVisibility.ts](../apps/web/src/features/visibility/domain/tierDeviceVisibility.ts) holds the rules:

```ts
type TierVisibilityRules = {
  minTier?: string        // e.g. 'silver': silver and gold pass
  allowedTiers?: string[] // an explicit list, e.g. ['bronze', 'gold']
  visibleOn?: DeviceType[] // e.g. ['desktop', 'tablet']
}

isVisibleForTierAndDevice(tier, device, rules) // → boolean
```

- A missing tier counts as `free`.
- An empty rule set always passes.
- Tier ranks are `free` < `bronze` < `silver` < `gold`.

Get the current device with the `useDeviceType()` hook in [features/visibility/hooks/useDeviceType.ts](../apps/web/src/features/visibility/hooks/useDeviceType.ts). It updates when the window is resized.

This is how the navigation menu works. Each entry in [navigationMeta.ts](../apps/web/src/utils/navigationMeta.ts) has a `visibility` rule set, and [navigationUtils.ts](../apps/web/src/utils/navigationUtils.ts) drops the entries that fail for the current user.

```ts
// utils/navigationMeta.ts (example entry)
{
  key: 'analysis',
  label: 'Analysis',
  to: '/analysis',
  visibility: { minTier: 'silver', visibleOn: ['desktop', 'tablet'] },
}
```

To gate a feature by tier, add a rule set and call `isVisibleForTierAndDevice` from the feature's hook or page. Because it's a pure function, unit test your rules in `tierDeviceVisibility.test.ts`.
