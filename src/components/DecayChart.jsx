import { useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer,
} from 'recharts'

const SAMPLE_INTERVAL = 90 // one point per ~90 minutes

export default function DecayChart({ points, playhead }) {
  const chartData = useMemo(() => {
    return points
      .filter((_, i) => i % SAMPLE_INTERVAL === 0)
      .map((p, i) => ({
        day: parseFloat((i * SAMPLE_INTERVAL / (24 * 60)).toFixed(2)),
        alt: parseFloat(p.alt.toFixed(1)),
      }))
  }, [points])

  const currentDay = parseFloat((playhead / (24 * 60)).toFixed(2))

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-gray-900 border border-gray-700 rounded px-2 py-1 text-xs font-mono">
        <div className="text-gray-400">Day {label}</div>
        <div className="text-blue-300">{payload[0].value} km</div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-2 pl-1">
        Altitude Decay — 30 Day
      </div>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 4, right: 8, left: -18, bottom: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis
              dataKey="day"
              stroke="#374151"
              tick={{ fill: '#6b7280', fontSize: 9, fontFamily: 'monospace' }}
              label={{ value: 'days', position: 'insideBottom', offset: -4, fill: '#4b5563', fontSize: 9 }}
            />
            <YAxis
              stroke="#374151"
              tick={{ fill: '#6b7280', fontSize: 9, fontFamily: 'monospace' }}
              label={{ value: 'km', angle: -90, position: 'insideLeft', offset: 18, fill: '#4b5563', fontSize: 9 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine
              x={currentDay}
              stroke="rgba(255,255,255,0.3)"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
            <Line
              type="monotone"
              dataKey="alt"
              stroke="#00aaff"
              dot={false}
              strokeWidth={1.5}
              activeDot={{ r: 3, fill: '#00aaff', stroke: '#fff', strokeWidth: 1 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
