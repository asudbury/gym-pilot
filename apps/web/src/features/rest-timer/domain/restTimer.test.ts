import { describe, expect, it } from 'vitest'
import {
  formatRestTime,
  getRemainingSeconds,
  resolveSavedRestSeconds,
} from './restTimer'

describe('rest timer', () => {
  it('rounds up and never goes below zero', () => {
    expect(getRemainingSeconds(10_000, 8_500)).toBe(2)
    expect(getRemainingSeconds(10_000, 60_000)).toBe(0)
  })

  it('formats minutes and seconds', () => {
    expect(formatRestTime(90)).toBe('1:30')
    expect(formatRestTime(5)).toBe('0:05')
  })

  it('falls back to the default for unknown saved values', () => {
    expect(resolveSavedRestSeconds('120')).toBe(120)
    expect(resolveSavedRestSeconds('7')).toBe(90)
    expect(resolveSavedRestSeconds(null)).toBe(90)
  })
})
