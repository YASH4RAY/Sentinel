import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend
} from 'recharts'
import type { VideoAnalysis } from '../types'

interface Props {
  frameScores?: number[]
  timestamps?: number[]
  suspiciousFrames?: number[]
  onFrameClick?: (frameIdx: number, timestamp: number) => void
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  const score = payload?.[0]?.value as number ?? 0
  const pct   = Math.round(score * 100)
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-semibold text-slate-700">t = {label ?? 0}s</p>
      <p className={`font-bold ${score < 0.5 ? 'text-red-600' : score < 0.75 ? 'text-amber-600' : 'text-green-600'}`}>
        {pct}% authentic
      </p>
    </div>
  )
}

export default function ConfidenceChart({ frameScores = [], timestamps = [], suspiciousFrames = [], onFrameClick }: Props) {
  const data = (frameScores || []).map((score, i) => ({
    t:      (timestamps || [])[i] ?? i,
    score:  score || 0,
    isSus:  (suspiciousFrames || []).includes(i),
  }))

  return (
    <div className="w-full h-52">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
          onClick={(d) => {
            if (d?.activePayload && onFrameClick) {
              const idx = d.activeTooltipIndex ?? 0
              onFrameClick(idx, data[idx]?.t ?? 0)
            }
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis
            dataKey="t"
            tickFormatter={v => `${v}s`}
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 1]}
            tickFormatter={v => `${Math.round(v * 100)}%`}
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0.5}  stroke="#ef4444" strokeDasharray="4 3" strokeWidth={1} label={{ value: 'Suspicious', fontSize: 9, fill: '#ef4444', position: 'insideTopRight' }} />
          <ReferenceLine y={0.75} stroke="#d97706" strokeDasharray="4 3" strokeWidth={1} label={{ value: 'Uncertain',  fontSize: 9, fill: '#d97706', position: 'insideTopRight' }} />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#334155"
            strokeWidth={2}
            dot={(props: any) => {
              const isSus = (suspiciousFrames || []).includes(props.index)
              return (
                <circle
                  key={props.index}
                  cx={props.cx} cy={props.cy} r={isSus ? 5 : 3}
                  fill={isSus ? '#ef4444' : '#334155'}
                  stroke="white"
                  strokeWidth={1.5}
                  style={{ cursor: 'pointer' }}
                />
              )
            }}
            activeDot={{ r: 6, fill: '#6366f1' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
