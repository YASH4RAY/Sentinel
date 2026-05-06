import { useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FileText, RefreshCw, Loader2, AlertCircle, Image as ImageIcon, Film, Mic } from 'lucide-react'
import { useAnalysis } from '../hooks/useAnalysis'
import AuthenticityMeter from '../components/AuthenticityMeter'
import FindingsList from '../components/FindingsList'
import HeatmapViewer from '../components/HeatmapViewer'
import ConfidenceChart from '../components/ConfidenceChart'
import VideoTimeline from '../components/VideoTimeline'
import type { RiskLevel } from '../types'

export default function AnalysisWorkspace() {
  const { taskId } = useParams<{ taskId: string }>()
  const location   = useLocation()
  const navigate   = useNavigate()
  const state      = location.state as { filename?: string; mediaType?: string } | null

  const { report, stage, progress, status, events, error, startListening } = useAnalysis()
  const [activeFrame, setActiveFrame] = useState<number | undefined>(undefined)

  useEffect(() => {
    if (taskId) startListening(taskId)
  }, [taskId])

  const mediaType = report?.media_type ?? state?.mediaType ?? 'image'
  const filename  = state?.filename ?? taskId

  const mediaIcon = mediaType === 'video' ? Film : mediaType === 'audio' ? Mic : ImageIcon

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">

        {/* Top bar */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="section-label">Analysis Workspace</p>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              {(() => { const Icon = mediaIcon; return <Icon className="h-5 w-5 text-slate-500" /> })()}
              <span className="truncate max-w-xs">{filename}</span>
            </h1>
          </div>
          {report && (
            <button onClick={() => navigate(`/report/${taskId}`)} className="btn-primary">
              <FileText className="h-4 w-4" /> Full Report
            </button>
          )}
        </div>

        <div className="grid lg:grid-cols-5 gap-6">
          {/* LEFT — media preview */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {/* Media viewer */}
            <div className="card">
              <p className="section-label">Media Preview</p>
              {mediaType === 'image' && (
                <HeatmapViewer
                  originalSrc={`/uploads/${filename}`}
                  overlayB64={report?.gradcam?.overlay_b64 ?? undefined}
                  heatmapB64={report?.gradcam?.heatmap_b64 ?? undefined}
                  title="Image Forensic View"
                />
              )}
              {mediaType === 'video' && (
                <div className="rounded-xl bg-slate-900 overflow-hidden">
                  <video
                    src={`/uploads/${filename}`}
                    controls
                    className="w-full max-h-64 object-contain"
                    aria-label="Uploaded video for analysis"
                  />
                </div>
              )}
              {mediaType === 'audio' && (
                <div className="rounded-xl bg-slate-900 p-6 flex flex-col items-center gap-4">
                  <Mic className="h-12 w-12 text-slate-400" />
                  <audio src={`/uploads/${filename}`} controls className="w-full" aria-label="Uploaded audio" />
                </div>
              )}
            </div>

            {/* Video timeline */}
            {mediaType === 'video' && report?.video_analysis && (
              <div className="card">
                <p className="section-label">Frame Timeline</p>
                <VideoTimeline
                  timestamps={report.video_analysis?.timestamps || []}
                  frameScores={report.video_analysis?.frame_scores || []}
                  suspiciousFrames={report.video_analysis?.suspicious_frames || []}
                  currentFrame={activeFrame}
                  onFrameClick={(idx) => setActiveFrame(idx)}
                />
              </div>
            )}

            {/* Score breakdown */}
            {report && report.score_breakdown && Object.keys(report.score_breakdown).length > 0 && (
              <div className="card">
                <p className="section-label">Score Breakdown</p>
                <div className="flex flex-col gap-3">
                  {Object.entries(report.score_breakdown || {}).map(([mod, data]) => {
                    const score = data?.score || 0;
                    const weight = data?.weight || 0;
                    return (
                    <div key={mod}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-600 capitalize font-medium">{mod} ({Math.round(weight * 100)}%)</span>
                        <span className="font-bold text-slate-800">{Math.round(score * 100)}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${score >= 0.75 ? 'bg-green-500' : score >= 0.45 ? 'bg-amber-400' : 'bg-red-500'}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${score * 100}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT — live forensic analysis panel */}
          <div className="lg:col-span-3 flex flex-col gap-4">

            {/* Status / progress */}
            <AnimatePresence mode="wait">
              {status === 'processing' && (
                <motion.div
                  key="processing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="card border-indigo-100 bg-indigo-50/40"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 text-indigo-600 animate-spin" />
                      <span className="text-sm font-semibold text-indigo-700">{stage}</span>
                    </div>
                    <span className="text-xs font-bold text-indigo-600">{progress}%</span>
                  </div>
                  <div className="h-1.5 bg-indigo-100 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-indigo-600 rounded-full"
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                  {/* Live event log */}
                  <div className="mt-3 max-h-28 overflow-y-auto space-y-1">
                    {events.slice(-6).map((evt, i) => (
                      <p key={i} className="text-xs text-indigo-600/70">{evt.message}</p>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Error */}
            {(status === 'failed' || error) && (
              <div className="card border-red-100 bg-red-50 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-700">Analysis Failed</p>
                  <p className="text-sm text-red-600 mt-1">{error ?? 'An unexpected error occurred.'}</p>
                  <button onClick={() => window.location.reload()} className="text-xs text-red-500 underline mt-2">
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Result */}
            {report && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-4"
              >
                {/* Main score */}
                <div className="card flex flex-col sm:flex-row items-center gap-6">
                  <AuthenticityMeter
                    score={report.final_authenticity_score || 0}
                    risk={(report.risk_classification as RiskLevel) || 'Uncertain'}
                    size="lg"
                  />
                  <div className="flex-1">
                    <p className="section-label">Forensic Summary</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{report.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                      <span>Task: <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">{taskId?.slice(0,8)}…</code></span>
                      <span>Type: <strong>{report.media_type}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Findings */}
                <div className="card">
                  <p className="section-label">Forensic Findings ({(report.findings || []).length})</p>
                  <FindingsList findings={report.findings || []} />
                </div>

                {/* Frame chart for video */}
                {report.video_analysis && (
                  <div className="card">
                    <p className="section-label">Frame-by-Frame Confidence</p>
                    <ConfidenceChart
                      frameScores={report.video_analysis?.frame_scores || []}
                      timestamps={report.video_analysis?.timestamps || []}
                      suspiciousFrames={report.video_analysis?.suspicious_frames || []}
                      onFrameClick={(idx) => setActiveFrame(idx)}
                    />
                  </div>
                )}

                {/* Audio features */}
                {report.audio_analysis && (
                  <div className="card">
                    <p className="section-label">Acoustic Features</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { label: 'Naturalness',      val: `${Math.round((report.audio_analysis?.naturalness_score || 0) * 100)}%` },
                        { label: 'CNN Score',         val: `${Math.round((report.audio_analysis?.cnn_score || 0) * 100)}%` },
                        { label: 'Duration',          val: `${(report.audio_analysis?.acoustic_features?.duration_seconds || 0).toFixed(1)}s` },
                        { label: 'Spectral Flatness', val: (report.audio_analysis?.acoustic_features?.spectral_flatness || 0).toFixed(4) },
                        { label: 'ZCR Mean',          val: (report.audio_analysis?.acoustic_features?.zcr_mean || 0).toFixed(4) },
                        { label: 'MFCC Variance',     val: (report.audio_analysis?.acoustic_features?.mfcc_variance || 0).toFixed(2) },
                      ].map(({ label, val }) => (
                        <div key={label} className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-center">
                          <p className="text-xs text-slate-500">{label}</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Frequency features */}
                {report.frequency_analysis && (
                  <div className="card">
                    <p className="section-label">Frequency Analysis</p>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: 'HF Energy Ratio',   val: (report.frequency_analysis?.spectral_features?.hf_ratio || 0).toFixed(5) },
                        { label: 'Peak-to-Avg Ratio', val: (report.frequency_analysis?.spectral_features?.peak_to_average_ratio || 0).toFixed(2) },
                        { label: 'Azimuthal Var.',    val: (report.frequency_analysis?.spectral_features?.azimuthal_variance || 0).toFixed(2) },
                      ].map(({ label, val }) => (
                        <div key={label} className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-center">
                          <p className="text-xs text-slate-500">{label}</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* Idle state */}
            {status === 'idle' && !report && (
              <div className="card flex flex-col items-center gap-3 py-16 text-center">
                <RefreshCw className="h-8 w-8 text-slate-300" />
                <p className="text-sm text-slate-400">Waiting to connect to analysis stream…</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
