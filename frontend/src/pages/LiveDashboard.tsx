import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { RefreshCw, Image as ImageIcon, Film, Mic, ArrowRight, Activity } from 'lucide-react'
import { listScans } from '../services/api'
import type { ScanListItem } from '../types'

const RISK_BADGE: Record<string, string> = {
  Authentic:  'badge-authentic',
  Uncertain:  'badge-uncertain',
  Suspicious: 'badge-suspicious',
}
const MEDIA_ICON = { image: ImageIcon, video: Film, audio: Mic }

function formatDate(iso: string) {
  try { return new Date(iso).toLocaleString() } catch { return iso }
}

export default function LiveDashboard() {
  const [scans, setScans]     = useState<ScanListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [lastRefresh, setLR]  = useState(new Date())
  const navigate = useNavigate()

  const refresh = useCallback(async () => {
    setLoading(true)
    try { const d = await listScans(); setScans(d); setLR(new Date()) }
    catch { /* noop */ } finally { setLoading(false) }
  }, [])

  useEffect(() => { refresh(); const iv = setInterval(refresh, 8000); return () => clearInterval(iv) }, [refresh])

  const total      = scans?.length || 0
  const complete   = (scans ?? []).filter(s => s.status === 'complete').length
  const suspicious = (scans ?? []).filter(s => s.risk_classification === 'Suspicious').length
  const avgScore   = complete > 0
    ? scans.filter(s => s.authenticity_score != null).reduce((a, s) => a + (s.authenticity_score ?? 0), 0) / complete
    : null

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="section-label">Live Detection Dashboard</p>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Activity className="h-6 w-6 text-indigo-500" /> Scan Intelligence
            </h1>
            <p className="text-xs text-slate-400 mt-1">Last updated: {lastRefresh.toLocaleTimeString()}</p>
          </div>
          <div className="flex gap-3">
            <button onClick={refresh} disabled={loading} className="btn-secondary">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button onClick={() => navigate('/upload')} className="btn-primary">
              New Scan <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Scans',      val: total,      color: 'text-slate-800' },
            { label: 'Completed',        val: complete,   color: 'text-green-700' },
            { label: 'Suspicious',       val: suspicious, color: 'text-red-600'   },
            { label: 'Avg Authenticity', val: avgScore != null ? `${Math.round(avgScore * 100)}%` : '—', color: 'text-indigo-700' },
          ].map(({ label, val, color }) => (
            <div key={label} className="card text-center">
              <p className={`text-3xl font-extrabold ${color}`}>{val}</p>
              <p className="text-xs text-slate-500 mt-1 font-medium">{label}</p>
            </div>
          ))}
        </div>

        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Recent Scans</h2>
            <span className="text-xs text-slate-400">{total} total</span>
          </div>
          {loading && !(scans?.length) ? (
            <div className="flex items-center justify-center py-20">
              <RefreshCw className="h-6 w-6 animate-spin text-slate-300" />
            </div>
          ) : !(scans?.length) ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <Activity className="h-8 w-8 text-slate-200" />
              <p className="text-sm text-slate-400">No scans yet.</p>
              <button onClick={() => navigate('/upload')} className="btn-primary mt-2">Start Scanning</button>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {scans.map((scan, i) => {
                const Icon = MEDIA_ICON[scan.media_type as keyof typeof MEDIA_ICON] ?? ImageIcon
                const isProcessing = scan.status === 'processing' || scan.status === 'pending'
                return (
                  <motion.div key={scan.task_id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 transition-colors group">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 flex-shrink-0">
                      <Icon className="h-4 w-4 text-slate-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">{scan.filename}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{formatDate(scan.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      {scan.authenticity_score != null && (
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-800">{Math.round(scan.authenticity_score * 100)}%</p>
                          <p className="text-xs text-slate-400">authentic</p>
                        </div>
                      )}
                      {isProcessing ? (
                        <span className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                          <RefreshCw className="h-3 w-3 animate-spin" /> Processing
                        </span>
                      ) : scan.risk_classification ? (
                        <span className={RISK_BADGE[scan.risk_classification] ?? 'badge-uncertain'}>{scan.risk_classification}</span>
                      ) : (
                        <span className="text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-full">{scan.status}</span>
                      )}
                      <button
                        onClick={() => navigate(scan.status === 'complete' ? `/report/${scan.task_id}` : `/analysis/${scan.task_id}`)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors opacity-0 group-hover:opacity-100">
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
