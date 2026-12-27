import { describe, expect, it } from 'vitest'
import { keysForLabels, reorder } from './arrayUtils'

describe('keysForLabels', () => {
  it('keys unique labels by the label itself', () => {
    expect(keysForLabels(['Chest', 'Barbell'])).toEqual(['Chest', 'Barbell'])
  })

  it('numbers repeated labels', () => {
    expect(keysForLabels(['Chest', 'Back', 'Chest', 'Chest'])).toEqual([
      'Chest',
      'Back',
      'Chest#2',
      'Chest#3',
    ])
  })
})

describe('reorder', () => {
  it('moves an item up or down', () => {
    expect(reorder(['a', 'b', 'c'], 1, 'up')).toEqual(['b', 'a', 'c'])
    expect(reorder(['a', 'b', 'c'], 1, 'down')).toEqual(['a', 'c', 'b'])
  })

  it('leaves the list alone for moves past either end', () => {
    const items = ['a', 'b']
    expect(reorder(items, 0, 'up')).toBe(items)
    expect(reorder(items, 1, 'down')).toBe(items)
  })
})
