import { describe, expect, it } from 'vitest'
import { parseSpreadsheet } from './spreadsheet-importer'

const row = (...cells: string[]) => cells.join('\t')

const table = [
  row('DATE', '', '', '1 Jan', '8 Jan'),
  row('EXERCISE', 'REPS', 'SETS', '', ''),
  row('Time + calories', '', '', '45m 300kcal', '30m 500 kj'),
  row('Warm up', '', '', '5 min bike', ''),
  row('Stretch', '', '', '', 'Hamstrings'),
  row('Squat', '10', '3', '60kg', 'missed'),
  row('(1) lat raises (2) bicep curls', '12', '2', '8kg', 'x'),
  row('Deadlift', '5', '5', '', '100kg'),
].join('\n')

describe('parseSpreadsheet', () => {
  it('reads sessions, their details and exercises from a table', () => {
    expect(parseSpreadsheet(table)).toEqual([
      {
        date: '1 Jan',
        time: '45m',
        calories: '300kcal',
        energy: 300,
        unit: 'kcal',
        warmUp: '5 min bike',
        exercises: [
          { name: 'Squat', reps: '10', sets: '3', performance: '60kg' },
          { name: 'lat raises', reps: '12', sets: '2', performance: '8kg' },
          { name: 'bicep curls', reps: '12', sets: '2', performance: '8kg' },
        ],
      },
      {
        date: '8 Jan',
        time: '30m',
        calories: '500 kj',
        energy: 500,
        unit: 'kj',
        stretch: 'Hamstrings',
        exercises: [
          { name: 'Deadlift', reps: '5', sets: '5', performance: '100kg' },
        ],
      },
    ])
  })

  it('reads each DATE table separately', () => {
    const second = [
      row('DATE', '', '', '15 Jan'),
      row('Bench', '8', '3', '50kg'),
    ].join('\n')

    const sessions = parseSpreadsheet(`${table}\n${second}`)

    expect(sessions.map((session) => session.date)).toEqual([
      '1 Jan',
      '8 Jan',
      '15 Jan',
    ])
  })

  it('returns nothing for text without a DATE row', () => {
    expect(parseSpreadsheet('just some text\nmore text')).toEqual([])
  })

  it('drops sessions with nothing recorded', () => {
    const sparse = [
      row('DATE', '', '', '1 Jan', '8 Jan'),
      row('Squat', '10', '3', '60kg', ''),
    ].join('\n')

    expect(parseSpreadsheet(sparse).map((session) => session.date)).toEqual([
      '1 Jan',
    ])
  })
})
