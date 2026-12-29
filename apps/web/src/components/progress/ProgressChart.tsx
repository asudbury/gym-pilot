import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatMetricValue,
  metricLabels,
  type ExerciseProgress,
} from '../../features/progress/domain/personalBests'

/** Formats a YYYY-MM-DD day, such as "5 Jan 26". */
function formatDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  })
}

/** Chart of an exercise's best result per day. */
export default function ProgressChart({
  metric,
  points,
}: Readonly<Pick<ExerciseProgress, 'metric' | 'points'>>) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart
        data={points}
        margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
      >
        <CartesianGrid
          vertical={false}
          stroke="currentColor"
          strokeOpacity={0.15}
        />
        <XAxis
          dataKey="date"
          tickFormatter={formatDay}
          interval="preserveStartEnd"
          minTickGap={24}
          tick={{ fill: 'currentColor', fontSize: 12 }}
          stroke="currentColor"
          strokeOpacity={0.3}
        />
        <YAxis
          width={44}
          domain={['auto', 'auto']}
          tick={{ fill: 'currentColor', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          labelFormatter={(label) =>
            typeof label === 'string' ? formatDay(label) : label
          }
          formatter={(value) => [
            formatMetricValue(Number(value), metric),
            metricLabels[metric],
          ]}
          labelStyle={{ color: '#334155' }}
        />
        <Line
          type="linear"
          dataKey="value"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={{ r: 4, fill: '#3b82f6' }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
