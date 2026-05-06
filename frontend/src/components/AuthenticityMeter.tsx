import { motion } from 'framer-motion'
import type { RiskLevel } from '../types'

interface Props {
  score: number       // 0–1
  risk: RiskLevel
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
}

const SIZE = {
  sm: { r: 36, stroke: 5, viewBox: 90,  fontSize: 'text-lg'  },
  md: { r: 52, stroke: 6, viewBox: 120, fontSize: 'text-2xl' },
  lg: { r: 70, stroke: 8, viewBox: 160, fontSize: 'text-4xl' },
}

const COLORS: Record<RiskLevel, { track: string; fill: string; text: string; badge: string }> = {
  Authentic:  { track: '#dcfce7', fill: '#16a34a', text: 'text-green-700',  badge: 'badge-authentic'  },
  Uncertain:  { track: '#fef9c3', fill: '#d97706', text: 'text-amber-700',  badge: 'badge-uncertain'  },
  Suspicious: { track: '#fee2e2', fill: '#dc2626', text: 'text-red-700',    badge: 'badge-suspicious' },
}

export default function AuthenticityMeter({ score = 0, risk = 'Uncertain', size = 'md', showLabel = true }: Props) {
  const cfg   = SIZE[size] || SIZE.md
  const color = COLORS[risk] || COLORS.Uncertain
  const pct   = Math.round((score || 0) * 100)

  const circumference = 2 * Math.PI * cfg.r
  const dashOffset    = circumference * (1 - score)
  const cx = cfg.viewBox / 2
  const cy = cfg.viewBox / 2

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative inline-flex items-center justify-center">
        <svg
          width={cfg.viewBox}
          height={cfg.viewBox}
          viewBox={`0 0 ${cfg.viewBox} ${cfg.viewBox}`}
          className="-rotate-90"
          aria-label={`Authenticity score: ${pct}%`}
        >
          {/* Track */}
          <circle
            cx={cx} cy={cy} r={cfg.r}
            fill="none"
            stroke={color.track}
            strokeWidth={cfg.stroke}
          />
          {/* Progress */}
          <motion.circle
            cx={cx} cy={cy} r={cfg.r}
            fill="none"
            stroke={color.fill}
            strokeWidth={cfg.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        </svg>

        {/* Label in centre */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className={`font-bold ${cfg.fontSize} ${color.text}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            {pct}%
          </motion.span>
          {size !== 'sm' && (
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              authentic
            </span>
          )}
        </div>
      </div>

      {showLabel && (
        <span className={color.badge}>{risk}</span>
      )}
    </div>
  )
}
