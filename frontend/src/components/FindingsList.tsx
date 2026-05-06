import { AlertTriangle, Info, CheckCircle2, XCircle } from 'lucide-react'
import { motion } from 'framer-motion'
import type { Finding, Severity } from '../types'

const SEVERITY_CONFIG: Record<Severity, {
  icon: React.ElementType
  bg: string
  border: string
  iconColor: string
  label: string
}> = {
  high:   { icon: XCircle,       bg: 'bg-red-50',    border: 'border-red-100',   iconColor: 'text-red-500',   label: 'High Risk'   },
  medium: { icon: AlertTriangle, bg: 'bg-amber-50',  border: 'border-amber-100', iconColor: 'text-amber-500', label: 'Medium Risk' },
  low:    { icon: Info,          bg: 'bg-blue-50',   border: 'border-blue-100',  iconColor: 'text-blue-400',  label: 'Low Risk'    },
  none:   { icon: CheckCircle2,  bg: 'bg-green-50',  border: 'border-green-100', iconColor: 'text-green-500', label: 'No Issue'    },
}

interface Props {
  findings: Finding[]
}

export default function FindingsList({ findings = [] }: Props) {
  if (!findings || !findings.length) return null

  return (
    <div className="flex flex-col gap-2">
      {findings.map((finding, idx) => {
        const cfg = SEVERITY_CONFIG[finding.severity as Severity] ?? SEVERITY_CONFIG.low
        const Icon = cfg.icon
        return (
          <motion.div
            key={`${finding.type}-${idx}`}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.06 }}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${cfg.bg} ${cfg.border}`}
          >
            <Icon className={`h-4 w-4 flex-shrink-0 mt-0.5 ${cfg.iconColor}`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className={`text-xs font-semibold uppercase tracking-wide ${cfg.iconColor}`}>
                  {cfg.label}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {finding.explanation}
              </p>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
