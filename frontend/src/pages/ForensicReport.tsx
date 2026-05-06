import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Download, RefreshCw, Shield, AlertCircle } from 'lucide-react'
import { getReport } from '../services/api'
import type { ForensicReport as ReportType, RiskLevel } from '../types'
import AuthenticityMeter from '../components/AuthenticityMeter'
import FindingsList from '../components/FindingsList'
import HeatmapViewer from '../components/HeatmapViewer'
import ConfidenceChart from '../components/ConfidenceChart'
import VideoTimeline from '../components/VideoTimeline'

export default function ForensicReport() {
  const { taskId } = useParams<{ taskId: string }>()
  const navigate   = useNavigate()
  const [report, setReport]   = useState<ReportType | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    if (!taskId) return
    setLoading(true)
    getReport(taskId)
      .then(setReport)
      .catch(e => setError(e?.response?.data?.detail ?? 'Could not load report.'))
      .finally(() => setLoading(false))
  }, [taskId])

  const handlePrint = () => window.print()

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <RefreshCw className="h-6 w-6 animate-spin text-slate-400" />
    </div>
  )

  if (error || !report) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4">
      <AlertCircle className="h-8 w-8 text-red-400" />
      <p className="text-slate-600">{error ?? 'Report not found.'}</p>
      <button onClick={() => navigate('/dashboard')} className="btn-secondary">Back to Dashboard</button>
    </div>
  )

  const risk = report.risk_classification as RiskLevel

  return (
    <div className="min-h-screen bg-slate-50 py-8 print:bg-white print:py-0">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">

        {/* Toolbar (hidden on print) */}
        <div className="flex items-center justify-between mb-6 print:hidden">
          <button onClick={() => navigate(-1)} className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <button onClick={handlePrint} className="btn-primary">
            <Download className="h-4 w-4" /> Print / Export PDF
          </button>
        </div>

        {/* Report header */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">SENTINEL Forensic Report</h1>
              <p className="text-xs text-slate-400">Task ID: <code className="font-mono">{report.task_id}</code></p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-8">
            <AuthenticityMeter score={report.final_authenticity_score} risk={risk} size="lg" />
            <div className="flex-1">
              <p className="section-label">Summary</p>
              <p className="text-sm text-slate-700 leading-relaxed">{report.summary}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-400">Media type:</span> <strong className="text-slate-700 capitalize">{report.media_type}</strong></div>
                <div><span className="text-slate-400">Generated:</span> <strong className="text-slate-700">{new Date(report.generated_at).toLocaleString()}</strong></div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Score breakdown */}
        {report.score_breakdown && Object.keys(report.score_breakdown).length > 0 && (
          <div className="card mb-6">
            <p className="section-label">Modality Score Breakdown</p>
            <div className="flex flex-col gap-4">
              {Object.entries(report.score_breakdown).map(([mod, { score, weight }]) => (
                <div key={mod}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700 capitalize">{mod} Analysis <span className="font-normal text-slate-400">({Math.round(weight * 100)}% weight)</span></span>
                    <span className={`font-bold ${score >= 0.75 ? 'text-green-600' : score >= 0.45 ? 'text-amber-600' : 'text-red-600'}`}>{Math.round(score * 100)}% authentic</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${score >= 0.75 ? 'bg-green-500' : score >= 0.45 ? 'bg-amber-400' : 'bg-red-500'}`}
                      initial={{ width: 0 }} animate={{ width: `${score * 100}%` }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Findings */}
        <div className="card mb-6">
          <p className="section-label">Forensic Findings ({(report.findings || []).length})</p>
          <FindingsList findings={report.findings || []} />
        </div>

        {/* Grad-CAM */}
        {report.gradcam?.success && (
          <div className="card mb-6">
            <p className="section-label">Grad-CAM Explainability — Suspicious Region Analysis</p>
            <HeatmapViewer
              originalSrc={`/uploads/${report.task_id}`}
              overlayB64={report.gradcam.overlay_b64 ?? undefined}
              heatmapB64={report.gradcam.heatmap_b64 ?? undefined}
              title="Grad-CAM Forensic Overlay"
            />
          </div>
        )}

        {/* Video analysis */}
        {report.video_analysis && (
          <div className="card mb-6">
            <p className="section-label">Video Temporal Analysis</p>
            <div className="mb-5">
              <VideoTimeline
                timestamps={report.video_analysis.timestamps}
                frameScores={report.video_analysis.frame_scores}
                suspiciousFrames={report.video_analysis.suspicious_frames}
              />
            </div>
            <p className="section-label mt-4">Frame Confidence Graph</p>
            <ConfidenceChart
              frameScores={report.video_analysis?.frame_scores || []}
              timestamps={report.video_analysis?.timestamps || []}
              suspiciousFrames={report.video_analysis?.suspicious_frames || []}
            />
            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { label: 'Total Frames',       val: report.video_analysis?.total_frames_analysed || 0 },
                { label: 'Suspicious Frames',  val: (report.video_analysis?.suspicious_frames || []).length },
                { label: 'Frame Consistency',  val: `${Math.round((report.video_analysis?.temporal_analysis?.consistency || 0) * 100)}%` },
              ].map(({ label, val }) => (
                <div key={label} className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-center">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">{val}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Frequency analysis */}
        {report.frequency_analysis && (
          <div className="card mb-6">
            <p className="section-label">Frequency-Domain Analysis</p>
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: 'HF Energy Ratio',    val: (report.frequency_analysis?.spectral_features?.hf_ratio || 0).toFixed(5) },
                { label: 'Peak-to-Avg Ratio',  val: (report.frequency_analysis?.spectral_features?.peak_to_average_ratio || 0).toFixed(2) },
                { label: 'Azimuthal Variance', val: (report.frequency_analysis?.spectral_features?.azimuthal_variance || 0).toFixed(2) },
              ].map(({ label, val }) => (
                <div key={label} className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-center">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">{val}</p>
                </div>
              ))}
            </div>
            <FindingsList findings={report.frequency_analysis.findings} />
          </div>
        )}

        {/* Audio analysis */}
        {report.audio_analysis && (
          <div className="card mb-6">
            <p className="section-label">Audio Authenticity Analysis</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Naturalness Score',  val: `${Math.round((report.audio_analysis?.naturalness_score || 0) * 100)}%` },
                { label: 'CNN Score',          val: `${Math.round((report.audio_analysis?.cnn_score || 0) * 100)}%` },
                { label: 'Duration',           val: `${(report.audio_analysis?.acoustic_features?.duration_seconds || 0).toFixed(1)}s` },
                { label: 'Spectral Flatness',  val: (report.audio_analysis?.acoustic_features?.spectral_flatness || 0).toFixed(4) },
                { label: 'ZCR Mean',           val: (report.audio_analysis?.acoustic_features?.zcr_mean || 0).toFixed(4) },
                { label: 'MFCC Variance',      val: (report.audio_analysis?.acoustic_features?.mfcc_variance || 0).toFixed(2) },
              ].map(({ label, val }) => (
                <div key={label} className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-center">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">{val}</p>
                </div>
              ))}
            </div>
            <FindingsList findings={report.audio_analysis.findings} />
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-slate-400 pb-8 print:pb-4">
          Generated by <strong>SENTINEL</strong> — Digital Media Forensics Platform &middot; {new Date(report.generated_at).toLocaleString()}
        </div>
      </div>
    </div>
  )
}
