import { useState, useEffect, useRef } from 'react'
import Globe from './components/Globe'
import DecayChart from './components/DecayChart'
import { fetchTle } from './lib/fetchTle'
import { simulate } from './lib/propagate'

const DEFAULT_NORAD = '25544'
// Advance 5 simulated minutes per real second — satellite moves ~5% of one orbit
// per second, smooth enough to track visually. 30 days plays in ~144 real seconds.
const SIM_MIN_PER_SEC = 5

export default function App() {
  const [noradInput, setNoradInput] = useState(DEFAULT_NORAD)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [simData, setSimData] = useState(null)
  const [satName, setSatName] = useState('')
  const [pointIndex, setPointIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const rafRef = useRef(null)
  const lastTimeRef = useRef(null)

  const runSimulation = async (id = noradInput) => {
    const trimmed = String(id).trim()
    if (!trimmed) return
    setLoading(true)
    setError(null)
    setPointIndex(0)
    setPlaying(false)
    setSimData(null)
    try {
      const { name, line1, line2 } = await fetchTle(trimmed)
      setSatName(name)
      await new Promise(r => setTimeout(r, 0))
      const data = simulate(line1, line2)
      if (!data.points.length) throw new Error('No valid orbit data')
      setSimData(data)
      setPlaying(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { runSimulation(DEFAULT_NORAD) }, [])

  useEffect(() => {
    if (!playing || !simData) return
    lastTimeRef.current = null
    const tick = (now) => {
      if (lastTimeRef.current !== null) {
        const dt = Math.min((now - lastTimeRef.current) / 1000, 0.1)
        setPointIndex(prev => {
          const next = Math.floor(prev + dt * SIM_MIN_PER_SEC)
          if (next >= simData.points.length - 1) { setPlaying(false); return simData.points.length - 1 }
          return next
        })
      }
      lastTimeRef.current = now
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [playing, simData])

  const total = simData?.points.length ?? 0
  const pt = simData?.points[Math.min(pointIndex, total - 1)]
  const dayIndex = total > 0 ? pointIndex / (24 * 60) : 0

  const decayKmDay = (() => {
    if (!simData || pointIndex < 1440) return null
    const prev = simData.points[pointIndex - 1440]
    return prev ? (prev.alt - pt.alt).toFixed(2) : null
  })()

  const reentryStr = simData?.reentry
    ? simData.reentry.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '> 30 days'

  return (
    <div className="h-screen w-screen bg-black text-white flex flex-col overflow-hidden select-none">
      <header className="flex items-center gap-3 px-5 py-2 border-b border-gray-900 shrink-0">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
        <span className="text-xs font-bold tracking-[0.25em] text-blue-400 uppercase">Orbital Decay</span>
        {satName && <span className="text-gray-600 text-xs font-mono">{satName}</span>}
        <div className="ml-auto flex items-center gap-2">
          {error && <span className="text-red-400 text-xs font-mono">{error}</span>}
          <input
            type="text"
            value={noradInput}
            onChange={e => setNoradInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && runSimulation()}
            placeholder="NORAD ID"
            className="bg-gray-950 border border-gray-800 focus:border-blue-600 rounded px-3 py-1 w-28 text-xs font-mono outline-none transition-colors"
          />
          <button
            onClick={() => runSimulation()}
            disabled={loading}
            className="bg-blue-700 hover:bg-blue-600 disabled:opacity-40 px-4 py-1 rounded text-xs font-bold tracking-widest uppercase transition-colors"
          >
            {loading ? '···' : 'Run'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <div className="flex-1 relative">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-600 text-xs font-mono z-10">
              Propagating 30-day orbit…
            </div>
          )}
          {simData && <Globe trajectory={simData.points} pointIndex={pointIndex} />}
        </div>
        {simData && (
          <div className="w-64 border-l border-gray-900 flex flex-col">
            <div className="flex-1 min-h-0 p-3">
              <DecayChart points={simData.points} playhead={pointIndex} />
            </div>
          </div>
        )}
      </div>

      {simData && (
        <div className="border-t border-gray-900 px-5 py-3 shrink-0 flex items-center gap-5">
          <button
            onClick={() => {
              if (pointIndex >= total - 1) { setPointIndex(0); setPlaying(true) }
              else setPlaying(p => !p)
            }}
            className="text-white text-base w-6 shrink-0"
          >
            {playing ? '⏸' : '▶'}
          </button>

          <div className="flex items-center gap-3 flex-1">
            <span className="text-[10px] text-gray-500 font-mono w-14 shrink-0">
              Day {dayIndex.toFixed(1)}
            </span>
            <input
              type="range" min={0} max={total - 1} step={1}
              value={pointIndex}
              onChange={e => { setPlaying(false); setPointIndex(Number(e.target.value)) }}
              className="flex-1 accent-blue-500 cursor-pointer"
            />
            <span className="text-[10px] text-gray-600 font-mono shrink-0">
              {pt?.t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <Metric label="Velocity" value={pt ? `${pt.speedKms.toFixed(2)} km/s` : '—'} />
            <Metric label="Altitude" value={pt ? `${pt.alt.toFixed(1)} km` : '—'} />
            <Metric label="Decay/day" value={decayKmDay ? `${decayKmDay} km` : '—'} highlight={decayKmDay > 1} />
            <Metric label="Reentry est." value={reentryStr} highlight={!!simData?.reentry} />
          </div>
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, highlight }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] text-gray-600 uppercase tracking-widest">{label}</span>
      <span className={`text-xs font-mono ${highlight ? 'text-orange-400' : 'text-green-400'}`}>{value}</span>
    </div>
  )
}
