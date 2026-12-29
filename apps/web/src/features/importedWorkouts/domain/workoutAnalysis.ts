import type { ImportedWorkout } from '@gym-pilot/shared'

type FilterType =
  | 'thisWeek'
  | 'thisMonth'
  | 'thisYear'
  | 'all'
  | 'custom'
  | 'last7days'
  | 'last31days'
  | 'last3months'

type DateRange = [Date, Date]

type TimelineChartPoint = {
  label: string
  count: number
}

/**
 * Totals, averages and chart data for a period. Durations are in seconds,
 * except `avgDuration`, which is in minutes.
 */
export type ImportedWorkoutAnalysisViewModel = {
  filteredWorkouts: ImportedWorkout[]
  currentDateRangeString: string
  totalWorkouts: number
  totalDuration: number
  totalEnergy: number
  avgWorkoutsPerWeek: string | number
  avgEnergyPerWeek: string | number
  avgDuration: string | number
  chartGranularity: 'weekly' | 'daily'
  weeklyChartData: TimelineChartPoint[]
  dailyChartData: TimelineChartPoint[]
  nameChartData: Array<{ name: string; count: number }>
}

/** Builds the CSV download of the analysis. */
export function buildImportedWorkoutAnalysisCsv(
  workoutAnalysis: ImportedWorkoutAnalysisViewModel,
): string {
  const rows = [
    ['Metric', 'Value'],
    ['Date range', workoutAnalysis.currentDateRangeString],
    ['Total workouts', String(workoutAnalysis.totalWorkouts)],
    [
      'Total duration (minutes)',
      String(Math.round(workoutAnalysis.totalDuration / 60)),
    ],
    ['Total energy (kcal)', String(Math.round(workoutAnalysis.totalEnergy))],
    ['Avg workouts / week', String(workoutAnalysis.avgWorkoutsPerWeek)],
    ['Avg energy / week (kcal)', String(workoutAnalysis.avgEnergyPerWeek)],
    ['Avg duration (minutes)', String(workoutAnalysis.avgDuration)],
    [],
    ['Workout name', 'Count'],
    ...workoutAnalysis.nameChartData.map(({ name, count }) => [
      name,
      String(count),
    ]),
  ]

  return rows.map((row) => row.join(',')).join('\n')
}

/** Works out the statistics and chart data for the chosen period. */
export function buildImportedWorkoutAnalysisViewModel({
  workouts,
  filter,
  customRange,
  referenceDate = new Date(),
}: {
  workouts: ImportedWorkout[]
  filter: FilterType
  customRange?: DateRange | null
  referenceDate?: Date
}): ImportedWorkoutAnalysisViewModel {
  const range = resolveDateRange(filter, customRange, referenceDate)
  const filteredWorkouts = filterWorkoutsByRange(workouts, range)
  const currentDateRangeString = describeDateRange(workouts, filter, range)

  const totalWorkouts = filteredWorkouts.length
  const totalDuration = filteredWorkouts.reduce(
    (sum, workout) => sum + workout.duration,
    0,
  )
  const totalEnergy = filteredWorkouts.reduce(
    (sum, workout) => sum + (workout.energy ?? 0),
    0,
  )

  const workoutsByWeek = filteredWorkouts.reduce(
    (acc, workout) => {
      const date = new Date(workout.start_date)
      const year = date.getFullYear()
      const week = Math.ceil(
        ((date.getTime() - new Date(year, 0, 1).getTime()) / 86400000 + 1) / 7,
      )
      const weekKey = `${year}-W${week.toString().padStart(2, '0')}`
      if (!acc[weekKey]) {
        acc[weekKey] = { count: 0, energy: 0 }
      }
      acc[weekKey].count += 1
      acc[weekKey].energy += workout.energy ?? 0
      return acc
    },
    {} as Record<string, { count: number; energy: number }>,
  )

  const avgWorkoutsPerWeek =
    Object.keys(workoutsByWeek).length > 0
      ? (totalWorkouts / Object.keys(workoutsByWeek).length).toFixed(0)
      : 0

  const totalEnergyFromWorkoutsByWeek = Object.values(workoutsByWeek).reduce(
    (sum, weekData) => sum + weekData.energy,
    0,
  )

  const avgEnergyPerWeek =
    Object.keys(workoutsByWeek).length > 0
      ? (
          totalEnergyFromWorkoutsByWeek / Object.keys(workoutsByWeek).length
        ).toFixed(0)
      : 0

  const avgDuration =
    totalWorkouts > 0 ? (totalDuration / totalWorkouts / 60).toFixed(0) : 0

  const weeklyChartData = Object.entries(workoutsByWeek)
    .map(([week, data]) => ({ label: week, count: data.count }))
    .sort((a, b) => a.label.localeCompare(b.label))

  const workoutsByDay = filteredWorkouts.reduce(
    (acc, workout) => {
      const date = new Date(workout.start_date)
      const dayKey = date.toISOString().slice(0, 10)
      if (!acc[dayKey]) {
        acc[dayKey] = 0
      }
      acc[dayKey] += 1
      return acc
    },
    {} as Record<string, number>,
  )

  const dailyChartData = Object.entries(workoutsByDay)
    .map(([date, count]) => ({ label: date, count }))
    .sort((a, b) => a.label.localeCompare(b.label))

  const chartGranularity = dailyChartData.length <= 7 ? 'daily' : 'weekly'

  const workoutsByName = filteredWorkouts.reduce(
    (acc, workout) => {
      const name = workout.display_name
      acc[name] = (acc[name] || 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )

  const nameChartData = Object.entries(workoutsByName)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)

  return {
    filteredWorkouts,
    currentDateRangeString,
    totalWorkouts,
    totalDuration,
    totalEnergy,
    avgWorkoutsPerWeek,
    avgEnergyPerWeek,
    avgDuration,
    chartGranularity,
    weeklyChartData,
    dailyChartData,
    nameChartData,
  }
}

/**
 * Resolves a filter to its first and last moment, or null when the filter has
 * no range of its own ("all", or "custom" before a range is picked).
 *
 * Every range is worked out from the Monday of the reference week, including
 * the "last N days" ones.
 */
function resolveDateRange(
  filter: FilterType,
  customRange: DateRange | null | undefined,
  referenceDate: Date,
): DateRange | null {
  const monday = new Date(referenceDate)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const year = monday.getFullYear()
  const month = monday.getMonth()

  switch (filter) {
    case 'last7days':
    case 'last31days': {
      const start = new Date(monday)
      start.setDate(start.getDate() - (filter === 'last7days' ? 7 : 31))
      return [start, monday]
    }
    case 'last3months': {
      const start = new Date(monday)
      start.setMonth(start.getMonth() - 3)
      return [start, monday]
    }
    case 'thisWeek': {
      const sunday = new Date(monday)
      sunday.setDate(sunday.getDate() + 6)
      return [monday, sunday]
    }
    case 'thisMonth':
      return [new Date(year, month, 1), new Date(year, month + 1, 0)]
    case 'thisYear':
      return [new Date(year, 0, 1), new Date(year, 11, 31)]
    case 'custom':
      return customRange ?? null
    default:
      return null
  }
}

/** Keeps the workouts that start within the range; no range keeps them all. */
function filterWorkoutsByRange(
  workouts: ImportedWorkout[],
  range: DateRange | null,
): ImportedWorkout[] {
  if (!range) {
    return workouts
  }

  const [start, end] = range
  return workouts.filter((workout) => {
    const date = new Date(workout.start_date)
    return date >= start && date <= end
  })
}

/** Formats a range as, for example, "Jan 2, 2024 - Jan 9, 2024". */
function formatDateRange([start, end]: DateRange): string {
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }
  return `${start.toLocaleDateString('en-US', options)} - ${end.toLocaleDateString('en-US', options)}`
}

/**
 * Describes the period on show. Without a range this is the span of all the
 * workouts, or a prompt when a custom range has still to be picked.
 */
function describeDateRange(
  workouts: ImportedWorkout[],
  filter: FilterType,
  range: DateRange | null,
): string {
  if (range) {
    return formatDateRange(range)
  }
  if (filter === 'custom') {
    return 'Select Custom Range'
  }
  if (workouts.length === 0) {
    return 'All Time'
  }

  const times = workouts.map((workout) =>
    new Date(workout.start_date).getTime(),
  )
  return formatDateRange([
    new Date(Math.min(...times)),
    new Date(Math.max(...times)),
  ])
}
