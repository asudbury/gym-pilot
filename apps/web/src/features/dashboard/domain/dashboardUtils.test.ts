import { describe, it, expect } from 'vitest'
import {
  formatDashboardTimestamp,
  describeStoredTimestamp,
} from './dashboardUtils'

describe('formatDashboardTimestamp', () => {
  it('returns null for undefined or null input', () => {
    expect(formatDashboardTimestamp()).toBeNull()
    expect(formatDashboardTimestamp(null)).toBeNull()
    expect(formatDashboardTimestamp('')).toBeNull()
  })

  it('returns null for invalid date strings', () => {
    expect(formatDashboardTimestamp('invalid-date')).toBeNull()
    expect(formatDashboardTimestamp('2024-13-45')).toBeNull()
  })

  it("formats today's dates with time", () => {
    const now = new Date()
    const isoNow = now.toISOString()
    const result = formatDashboardTimestamp(isoNow)

    expect(result).toContain('Today,')
  })

  it("formats yesterday's dates correctly", () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(14, 30, 0)
    const isoYesterday = yesterday.toISOString()
    const result = formatDashboardTimestamp(isoYesterday)

    expect(result).toContain('Yesterday,')
  })

  it('formats dates within the past week as "X days ago"', () => {
    const fiveDaysAgo = new Date()
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5)
    fiveDaysAgo.setHours(0, 0, 0) // Set to start of day to avoid timing issues
    const isoFiveDaysAgo = fiveDaysAgo.toISOString()
    const result = formatDashboardTimestamp(isoFiveDaysAgo)

    // Should say "X days ago"
    expect(result).toMatch(/^\d+ days ago,/)
  })

  it('formats older dates with full date and time', () => {
    const oldDate = new Date()
    oldDate.setDate(oldDate.getDate() - 30)
    const isoOldDate = oldDate.toISOString()
    const result = formatDashboardTimestamp(isoOldDate)

    expect(result).not.toContain('Today')
    expect(result).not.toContain('Yesterday')
    expect(result).not.toContain('days ago')
    expect(result).toBeTruthy()
  })
})

describe('describeStoredTimestamp', () => {
  it('says when nothing is recorded', () => {
    expect(describeStoredTimestamp()).toEqual({
      text: 'Not recorded yet',
      isToday: false,
    })
    expect(describeStoredTimestamp(null).text).toBe('Not recorded yet')
  })

  it('says when the date is invalid', () => {
    expect(describeStoredTimestamp('invalid')).toEqual({
      text: 'Invalid date',
      isToday: false,
    })
  })

  it("marks today's timestamp", () => {
    const result = describeStoredTimestamp(new Date().toISOString())

    expect(result.isToday).toBe(true)
    expect(result.text).toContain('Today,')
  })

  it('does not mark other days', () => {
    const lastWeek = new Date()
    lastWeek.setDate(lastWeek.getDate() - 7)

    expect(describeStoredTimestamp(lastWeek.toISOString()).isToday).toBe(false)
  })
})
