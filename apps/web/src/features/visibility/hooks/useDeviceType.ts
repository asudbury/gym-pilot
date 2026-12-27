import { useEffect, useState } from 'react'
import { getDeviceType, type DeviceType } from '../domain/tierDeviceVisibility'

/**
 * Returns the current device class (`mobile`, `tablet` or `desktop`) from the
 * window width, and updates it when the window is resized. Breakpoints live in
 * `getDeviceType`.
 */
export function useDeviceType(): DeviceType {
  const [device, setDevice] = useState<DeviceType>(() => {
    if (typeof window === 'undefined') {
      return 'desktop'
    }

    return getDeviceType(window.innerWidth)
  })

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    const handleResize = () => {
      setDevice(getDeviceType(window.innerWidth))
    }

    handleResize()
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return device
}
