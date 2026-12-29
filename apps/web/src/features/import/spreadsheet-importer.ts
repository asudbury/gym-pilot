interface ParsedExercise {
  name: string
  reps: string
  sets: string
  performance: string
}

/** One session read from a pasted spreadsheet. */
export interface ParsedSession {
  date: string
  exercises: ParsedExercise[]
  time?: string
  calories?: string
  energy?: number
  unit?: string
  warmUp?: string
  stretch?: string
}

/** Splits a multi-exercise line like "(1) lat raises (2) bicep curls" into
 * individual exercise names. Returns a single-element array for plain names.
 */
function parseMultiExerciseNames(name: string): string[] {
  const trimmed = name.trim()
  const matches = [...trimmed.matchAll(/\(\d+\)\s*([^()]+)/g)]

  if (matches.length === 0) {
    return [trimmed]
  }

  return matches.map((match) => match[1].trim()).filter((n) => n.length > 0)
}

/** Reads the energy from text such as "318kcal". */
function parseEnergy(value: string): { energy?: number; unit?: string } {
  if (!value) {
    return {}
  }
  const kcalMatch = /(?<!\d)(\d+)\s*(kcal|kal)/i.exec(value)
  if (kcalMatch) {
    return { energy: parseInt(kcalMatch[1], 10), unit: 'kcal' }
  }
  const kjMatch = /(?<!\d)(\d+)\s*kj/i.exec(value)
  if (kjMatch) {
    return { energy: parseInt(kjMatch[1], 10), unit: 'kj' }
  }
  return {}
}

const SKIPPED_PERFORMANCES = new Set(['missed', 'x', ''])

/** Reads "45m 300kcal" into the session's time, calories and energy. */
function applyTimeAndCalories(session: ParsedSession, value: string) {
  const [time, ...calorieParts] = value.split(/\s+/)
  session.time = time
  if (calorieParts.length === 0) {
    return
  }
  const calorieString = calorieParts.join(' ')
  session.calories = calorieString
  const { energy, unit } = parseEnergy(calorieString)
  if (energy) {
    session.energy = energy
  }
  if (unit) {
    session.unit = unit
  }
}

/** Adds one exercise row's names, reps and sets to every session it was done in. */
function applyExerciseRow(
  sessions: ParsedSession[],
  columns: string[],
  itemName: string,
  performances: string[],
) {
  // Handles both single names and lines like "(1) lat raises (2) bicep curls".
  const exerciseNames = parseMultiExerciseNames(itemName)
  const reps = columns[1]?.trim() ?? ''
  const sets = columns[2]?.trim() ?? ''

  performances.forEach((performance, index) => {
    const value = performance.trim()
    const session = sessions[index]
    if (!session || SKIPPED_PERFORMANCES.has(value.toLowerCase())) {
      return
    }
    for (const name of exerciseNames) {
      session.exercises.push({ name, reps, sets, performance: value })
    }
  })
}

/** Applies one non-heading row of a table to the sessions it has values for. */
function applyRow(
  sessions: ParsedSession[],
  columns: string[],
  dataStartIndex: number,
) {
  const itemName = columns[0].trim()
  if (!itemName) {
    return
  }

  const performances = columns.slice(dataStartIndex)
  const rowKind = itemName.toLowerCase()

  if (
    !['time + calories', 'warm up', 'stretch'].some((kind) =>
      rowKind.includes(kind),
    )
  ) {
    applyExerciseRow(sessions, columns, itemName, performances)
    return
  }

  performances.forEach((rawValue, index) => {
    const value = rawValue.trim()
    const session = sessions[index]
    if (!session || !value) {
      return
    }
    if (rowKind.includes('time + calories')) {
      applyTimeAndCalories(session, value)
    } else if (rowKind.includes('warm up')) {
      session.warmUp = value
    } else {
      session.stretch = value
    }
  })
}

/** Whether a line is a table's date or exercise heading. */
function isHeadingRow(line: string): boolean {
  const upper = line.trim().toUpperCase()
  return upper.startsWith('DATE') || upper.startsWith('EXERCISE')
}

/** Reads the sessions from one table, which has a column per date. */
function parseTable(table: string): ParsedSession[] {
  const lines = table.split(/\r?\n/).filter((line) => line.trim() !== '')
  if (lines.length < 2) return []

  const dateRow = lines.find((line) =>
    line.trim().toUpperCase().startsWith('DATE'),
  )
  if (!dateRow) return []

  const dateRowCells = dateRow.split('\t')

  const dataStartIndex = dateRowCells.findIndex(
    (cell, index) => index > 1 && cell.trim() !== '' && cell.trim() !== '-',
  )
  if (dataStartIndex === -1) return []

  const dates = dateRowCells.slice(dataStartIndex).filter((d) => d.trim())
  if (dates.length === 0) return []

  const sessions: ParsedSession[] = dates.map((date) => ({
    date: date.trim(),
    exercises: [],
  }))

  for (const line of lines) {
    if (!isHeadingRow(line)) {
      applyRow(sessions, line.split('\t'), dataStartIndex)
    }
  }

  return sessions.filter(
    (s) => s.exercises.length > 0 || !!s.warmUp || !!s.stretch || !!s.time,
  )
}

/**
 * Reads the sessions from pasted, tab-separated text. Each "DATE" row starts a
 * new table.
 */
export const parseSpreadsheet = (input: string): ParsedSession[] => {
  const lines = input.split(/\r?\n/)
  const tables: string[] = []
  let currentTableLines: string[] = []

  for (const line of lines) {
    if (line.trim().startsWith('DATE')) {
      if (currentTableLines.some((l) => l.trim().startsWith('DATE'))) {
        tables.push(currentTableLines.join('\n'))
        currentTableLines = [line]
      } else {
        currentTableLines.push(line)
      }
    } else {
      currentTableLines.push(line)
    }
  }

  if (currentTableLines.length > 0) {
    tables.push(currentTableLines.join('\n'))
  }

  const allSessions = tables.flatMap((table) => parseTable(table))

  return allSessions
}
