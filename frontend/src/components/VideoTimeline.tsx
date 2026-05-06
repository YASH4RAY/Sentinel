import { motion } from 'framer-motion'
import { Flag } from 'lucide-react'

interface Props {
  timestamps: number[]
  frameScores: number[]
  suspiciousFrames: number[]
  currentFrame?: number
  onFrameClick?: (frameIdx: number, timestamp: number) => void
  totalDuration?: number
}

export default function VideoTimeline({
  timestamps = [],
  frameScores = [],
  suspiciousFrames = [],
  currentFrame,
  onFrameClick,
  totalDuration,
}: Props) {
  if (!timestamps || !timestamps.length) return null

  const duration = totalDuration ?? (timestamps[timestamps.length - 1] ?? 0)

  return (
    <div className="w-full">
      {/* Tick bar */}
      <div className="relative w-full h-10 bg-slate-100 rounded-lg overflow-hidden">
        {frameScores.map((score, idx) => {
          const pct   = duration > 0 ? ((timestamps[idx] ?? 0) / duration) * 100 : (idx / (frameScores?.length || 1)) * 100
          const isSus = suspiciousFrames.includes(idx)
          const color = score < 0.5 ? '#ef4444' : score < 0.75 ? '#f59e0b' : '#22c55e'
          const isCur = currentFrame === idx

          return (
            <button
              key={idx}
              title={`Frame ${idx} @ ${timestamps[idx]}s — ${Math.round(score * 100)}% authentic`}
              onClick={() => onFrameClick?.(idx, timestamps[idx] ?? 0)}
              style={{ left: `${pct}%` }}
              className="absolute top-0 h-full w-1.5 -translate-x-1/2 transition-transform hover:scale-x-150 focus:outline-none"
              aria-label={`Jump to frame ${idx}`}
            >
              <div
                className="w-full h-full rounded-sm"
                style={{ backgroundColor: color, opacity: isSus ? 1 : 0.45 }}
              />
              {isCur && (
                <motion.div
                  layoutId="timeline-cursor"
                  className="absolute inset-0 ring-2 ring-indigo-500 rounded-sm"
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Legend + suspicious count */}
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-green-500 inline-block" />Authentic</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />Uncertain</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />Suspicious</span>
        </div>
        {(suspiciousFrames || []).length > 0 && (
          <span className="flex items-center gap-1 text-xs font-medium text-red-600">
            <Flag className="h-3.5 w-3.5" />
            {suspiciousFrames.length} suspicious frame{suspiciousFrames.length > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Suspicious timestamp chips */}
      {(suspiciousFrames || []).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suspiciousFrames.slice(0, 12).map(idx => (
            <button
              key={idx}
              onClick={() => onFrameClick?.(idx, timestamps[idx] ?? 0)}
              className="text-xs bg-red-50 border border-red-100 text-red-700 rounded-full px-2.5 py-0.5 hover:bg-red-100 transition-colors"
            >
              {timestamps[idx] !== undefined ? `${timestamps[idx]}s` : `Frame ${idx}`}
            </button>
          ))}
          {suspiciousFrames.length > 12 && (
            <span className="text-xs text-slate-400 py-0.5">+{suspiciousFrames.length - 12} more</span>
          )}
        </div>
      )}
    </div>
  )
}
