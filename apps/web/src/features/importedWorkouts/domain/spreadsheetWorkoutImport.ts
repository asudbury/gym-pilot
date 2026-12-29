/** A session and its workout items, ready to import. */
export interface SpreadsheetWorkoutImportSessionPayload {
  session: {
    user_id: string
    session_id: string
    session_type: 'solo'
    start_at: string
    duration_minutes: number | null
    trainer_id: string | null
    trainer_name: string | null
    class_id: string | null
    class_name: string | null
    location: string | null
    capacity: number | null
    price: number | null
    metadata: Record<string, unknown>
    role: 'client' | null
    status: 'attended' | null
    notes: string | null
    rating: number | null
    attendance_type: 'attended' | null
  }
  workout_items: Array<{
    session_id: string
    user_id: string
    item_index: number
    category: 'exercise' | 'warm_up' | 'stretch' | 'cool_down' | 'run' | 'spin'
    exercise_name: string | null
    reps: string | null
    sets: string | null
    weight: string | null
    duration_minutes: string | null
    distance_km: string | null
    speed_kph: string | null
    notes: string | null
    plan_item_id: string | null
  }>
}

/**
 * Who the sessions are for, and the year of their dates, which the spreadsheet
 * leaves out.
 */
export interface SpreadsheetWorkoutImportOptions {
  userId: string
  referenceYear: number
}

/** A session in the import preview and whether it will be imported. */
export interface SpreadsheetWorkoutImportPreviewItem {
  payload: SpreadsheetWorkoutImportSessionPayload
  selected: boolean
}

/** The sessions the user chose to import. */
export function getSelectedSpreadsheetImportPayloads(
  previewItems: SpreadsheetWorkoutImportPreviewItem[],
): SpreadsheetWorkoutImportSessionPayload[] {
  return previewItems
    .filter((item) => item.selected)
    .map((item) => item.payload)
}

/** Returns the session with a new duration. */
export function updateSpreadsheetImportPreviewDuration(
  payload: SpreadsheetWorkoutImportSessionPayload,
  durationMinutes: number | null,
): SpreadsheetWorkoutImportSessionPayload {
  return {
    ...payload,
    session: {
      ...payload.session,
      duration_minutes: durationMinutes,
    },
  }
}

/** Returns the session with a new start time. */
export function updateSpreadsheetImportPreviewDate(
  payload: SpreadsheetWorkoutImportSessionPayload,
  startAt: string,
): SpreadsheetWorkoutImportSessionPayload {
  return {
    ...payload,
    session: {
      ...payload.session,
      start_at: startAt,
    },
  }
}

/** Selects or deselects the preview item at `index`. */
export function toggleSpreadsheetImportPreviewSelection(
  previewItems: SpreadsheetWorkoutImportPreviewItem[],
  index: number,
): SpreadsheetWorkoutImportPreviewItem[] {
  return previewItems.map((item, itemIndex) =>
    itemIndex === index ? { ...item, selected: !item.selected } : item,
  )
}

/** Applies `updates` to the preview item at `index`. */
export function updateSpreadsheetImportPreviewItem(
  previewItems: SpreadsheetWorkoutImportPreviewItem[],
  index: number,
  updates: Partial<SpreadsheetWorkoutImportPreviewItem>,
): SpreadsheetWorkoutImportPreviewItem[] {
  return previewItems.map((item, itemIndex) =>
    itemIndex === index ? { ...item, ...updates } : item,
  )
}

interface WorkbookSheetInput {
  name?: string
  rows: string[][]
}

interface WorkbookInput {
  sheets: WorkbookSheetInput[]
}

/** Splits one CSV line into trimmed cells, honouring quotes and "" escapes. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"' && inQuotes && line[index + 1] === '"') {
      current += '"'
      index += 1
    } else if (character === '"') {
      inQuotes = !inQuotes
    } else if (character === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += character
    }
  }

  cells.push(current.trim())
  return cells
}

/** Splits pasted text into rows of cells, by tab or comma. */
function splitRows(content: string): string[][] {
  const normalized = content.replaceAll('\r\n', '\n').replaceAll('\r', '\n')
  const lines = normalized.split('\n').filter((line) => line.trim().length > 0)

  if (lines.length === 0) {
    return []
  }

  const hasTabs = lines.some((line) => line.includes('\t'))
  const hasCommas = lines.some((line) => line.includes(','))

  if (hasTabs && !hasCommas) {
    return lines.map((line) => line.split('\t'))
  }

  if (hasCommas) {
    return lines.map(splitCsvLine)
  }

  return lines.map((line) => [line.trim()])
}

/**
 * Reads a date such as "3rd Jan" in the given year. Null when it is not one.
 */
function parseDateLabel(value: string, referenceYear: number): string | null {
  const trimmed = value.trim()
  if (!trimmed || trimmed === '-') {
    return null
  }

  const dayMatch = /^(\d{1,2})(?:st|nd|rd|th)?\s+/i.exec(trimmed)
  if (!dayMatch) {
    return null
  }

  const day = Number(dayMatch[1])
  const monthName = trimmed.slice(dayMatch[0].length).trim().toLowerCase()
  const monthMap = new Map([
    ['jan', 0],
    ['january', 0],
    ['feb', 1],
    ['february', 1],
    ['mar', 2],
    ['march', 2],
    ['apr', 3],
    ['april', 3],
    ['may', 4],
    ['jun', 5],
    ['june', 5],
    ['jul', 6],
    ['july', 6],
    ['aug', 7],
    ['august', 7],
    ['sep', 8],
    ['sept', 8],
    ['sep', 8],
    ['sept', 8],
    ['oct', 9],
    ['october', 9],
    ['nov', 10],
    ['november', 10],
    ['dec', 11],
    ['december', 11],
  ])

  const month = monthMap.get(monthName)
  if (month === undefined) {
    return null
  }

  const date = new Date(Date.UTC(referenceYear, month, day, 0, 0, 0))
  return date.toISOString()
}

/** Works out an exercise's category from words in its name. */
function normalizeCategory(
  exerciseName: string,
): SpreadsheetWorkoutImportSessionPayload['workout_items'][number]['category'] {
  const lower = exerciseName.toLowerCase()
  if (lower.includes('warm up')) {
    return 'warm_up'
  }
  if (lower.includes('stretch')) {
    return 'stretch'
  }
  if (lower.includes('cool')) {
    return 'cool_down'
  }
  if (lower.includes('run')) {
    return 'run'
  }
  if (lower.includes('spin')) {
    return 'spin'
  }
  return 'exercise'
}

/** The trimmed cell, or null when it is blank or "-". */
function parseCellValue(value: string): string | null {
  if (!value || value.trim() === '-' || value.trim() === '') {
    return null
  }

  return value.trim()
}

/** Finds a weight such as "20kg" in a cell. */
function extractWeight(value: string | null): string | null {
  if (!value) {
    return null
  }

  const match = /(?<!\d)(\d+(?:\.\d+)?)\s*(kg|lb)/i.exec(value)
  return match ? `${match[1]}${match[2].toLowerCase()}` : null
}

/** Reads a duration in minutes from text such as "25 min" or "0:52". */
function parseDurationMinutes(value: string | null): number | null {
  if (!value) {
    return null
  }

  const match = /(?<!\d)(\d+(?:\.\d+)?)\s*(m|min|mins|minutes|minute)\b/i.exec(
    value,
  )
  if (!match) {
    // also support hh:mm style durations (e.g. "0:52 318kcal")
    const timeMatch = /(\d{1,2}):(\d{2})/.exec(value)
    if (timeMatch) {
      const hours = Number(timeMatch[1])
      const mins = Number(timeMatch[2])
      const total = hours * 60 + mins
      return Number.isFinite(total) ? total : null
    }

    return null
  }

  const minutes = Number(match[1])
  return Number.isFinite(minutes) ? minutes : null
}

/** Whether a row is a table's row of dates. */
function isDateRow(row: string[]): boolean {
  if (row.length < 4) {
    return false
  }

  const prefix = (row[0] ?? '').trim().toLowerCase()
  if (prefix !== 'date') {
    return false
  }

  return row.slice(3).some((cell) => parseDateLabel(cell, 2000) !== null)
}

/** The first row of dates, or null. */
function findDateRow(rows: string[][]): string[] | null {
  const candidateRows = rows.filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  )

  for (const row of candidateRows) {
    if (isDateRow(row)) {
      return row
    }
  }

  return null
}

/** The first row headed "Exercise" or "Name", or null. */
function findHeaderRow(rows: string[][]): string[] | null {
  const candidateRows = rows.filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  )

  for (const row of candidateRows) {
    const firstCell = (row[0] ?? '').trim().toLowerCase()
    if (firstCell === 'exercise' || firstCell === 'name') {
      return row
    }
  }

  return null
}

type WorkoutItemPayload =
  SpreadsheetWorkoutImportSessionPayload['workout_items'][number]

/** The workout items recorded in one week's column of a sheet. */
function buildWeekWorkoutItems(
  workoutRows: string[][],
  column: number,
  sessionId: string,
  userId: string,
): WorkoutItemPayload[] {
  const workoutItems: WorkoutItemPayload[] = []

  for (const row of workoutRows) {
    const cellValue = parseCellValue(row[column] ?? '')
    const exerciseName = parseCellValue(row[0] ?? '')
    if (!cellValue || !exerciseName) {
      continue
    }

    workoutItems.push({
      session_id: sessionId,
      user_id: userId,
      item_index: workoutItems.length,
      category: normalizeCategory(exerciseName),
      exercise_name: exerciseName,
      reps: parseCellValue(row[1] ?? ''),
      sets: parseCellValue(row[2] ?? ''),
      weight: extractWeight(cellValue),
      duration_minutes: null,
      distance_km: null,
      speed_kph: null,
      notes: cellValue,
      plan_item_id: null,
    })
  }

  return workoutItems
}

/** The session row for one week of a sheet. */
function buildWeekSession(input: {
  sessionId: string
  userId: string
  startAt: string
  weekIndex: number
  sheetName: string
  summaryValue: string | null
}): SpreadsheetWorkoutImportSessionPayload['session'] {
  const weekLabel = `Week ${input.weekIndex + 1}`

  return {
    user_id: input.userId,
    session_id: input.sessionId,
    session_type: 'solo',
    start_at: input.startAt,
    duration_minutes: parseDurationMinutes(input.summaryValue),
    trainer_id: null,
    trainer_name: null,
    class_id: null,
    class_name: null,
    location: null,
    capacity: null,
    price: null,
    metadata: {
      source: 'numbers',
      summary: input.summaryValue,
      week_label: weekLabel,
      sheet_name: input.sheetName,
    },
    role: 'client',
    status: 'attended',
    notes: [
      'Imported',
      `${weekLabel}: ${input.summaryValue ?? 'Workout logged'}`,
    ].join('\n'),
    rating: null,
    attendance_type: 'attended',
  }
}

const isSummaryRow = (row: string[]) =>
  parseCellValue(row[0] ?? '')?.toLowerCase() === 'time + calories'

/**
 * One session per week column of a sheet. Columns from the fourth on are
 * weeks; the first three are exercise name, reps and sets.
 */
function buildSheetPayloads(
  sheet: WorkbookSheetInput,
  options: SpreadsheetWorkoutImportOptions,
): SpreadsheetWorkoutImportSessionPayload[] {
  const rows = sheet.rows.filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  )
  if (rows.length < 2) {
    return []
  }

  const dateRow = findDateRow(rows) ?? findHeaderRow(rows)
  if (!dateRow) {
    return []
  }

  const rowsAfterDates = rows.slice(rows.indexOf(dateRow) + 1)
  const workoutRows = rowsAfterDates.filter(
    (row) => Boolean(parseCellValue(row[0] ?? '')) && !isSummaryRow(row),
  )
  const summaryRow = rowsAfterDates.find(isSummaryRow)
  const sheetName = sheet.name ?? 'default'
  const payloads: SpreadsheetWorkoutImportSessionPayload[] = []

  dateRow.slice(3).forEach((dateValue, weekIndex) => {
    const startAt = parseDateLabel(dateValue ?? '', options.referenceYear)
    if (!startAt) {
      return
    }

    const column = 3 + weekIndex
    const sessionId = `numbers:${options.userId}:${startAt}:${weekIndex}:${sheetName}`
    const workoutItems = buildWeekWorkoutItems(
      workoutRows,
      column,
      sessionId,
      options.userId,
    )
    if (workoutItems.length === 0) {
      return
    }

    payloads.push({
      session: buildWeekSession({
        sessionId,
        userId: options.userId,
        startAt,
        weekIndex,
        sheetName,
        summaryValue: summaryRow
          ? parseCellValue(summaryRow[column] ?? '')
          : null,
      }),
      workout_items: workoutItems,
    })
  })

  return payloads
}

/** Reads the sessions to import from pasted text or a workbook's sheets. */
export function buildSpreadsheetWorkoutImportPayloads(
  content: string | WorkbookInput,
  options: SpreadsheetWorkoutImportOptions,
): SpreadsheetWorkoutImportSessionPayload[] {
  const sheetInputs: WorkbookSheetInput[] =
    typeof content === 'string'
      ? [{ name: 'default', rows: splitRows(content) }]
      : content.sheets

  return sheetInputs.flatMap((sheet) => buildSheetPayloads(sheet, options))
}
