import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, EyeOff, Maximize2 } from 'lucide-react'

interface Props {
  originalSrc?: string   // URL or base64
  overlayB64?: string    // Grad-CAM overlay base64
  heatmapB64?: string    // Pure heatmap base64
  title?: string
}

type Mode = 'original' | 'overlay' | 'heatmap'

export default function HeatmapViewer({ originalSrc, overlayB64, heatmapB64, title }: Props) {
  const [mode, setMode]       = useState<Mode>('overlay')
  const [expanded, setExpanded] = useState(false)

  const src =
    mode === 'original' ? originalSrc :
    mode === 'overlay'  ? (overlayB64 ? `data:image/png;base64,${overlayB64}` : originalSrc) :
    (heatmapB64 ? `data:image/png;base64,${heatmapB64}` : originalSrc)

  if (!src) return (
    <div className="w-full h-48 flex items-center justify-center bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-400">
      No image available
    </div>
  )

  return (
    <>
      <div className="rounded-xl overflow-hidden border border-slate-100 bg-slate-50">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-3 py-2 bg-white border-b border-slate-100">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {title ?? 'Forensic View'}
          </span>
          <div className="flex items-center gap-1">
            {(['original', 'overlay', 'heatmap'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`text-xs px-2.5 py-1 rounded-lg transition-all font-medium ${
                  mode === m
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {m === 'original' ? 'Original' : m === 'overlay' ? 'Grad-CAM' : 'Heatmap'}
              </button>
            ))}
            <button
              onClick={() => setExpanded(true)}
              className="ml-1 p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              aria-label="Expand image"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Image */}
        <AnimatePresence mode="wait">
          <motion.img
            key={mode}
            src={src}
            alt={`${mode} forensic view`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="w-full object-contain max-h-80"
          />
        </AnimatePresence>

        {/* Mode label */}
        <div className="px-3 py-2 border-t border-slate-100 bg-white">
          <p className="text-xs text-slate-400">
            {mode === 'overlay'
              ? '🔍 Red regions indicate highest suspicion. Grad-CAM highlights where the model detected manipulation.'
              : mode === 'heatmap'
              ? '🌡️ Pure activation heatmap — warmer colours = stronger manipulation signal.'
              : '📷 Original unmodified media.'}
          </p>
        </div>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setExpanded(false)}
          >
            <motion.img
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              src={src}
              alt="Expanded forensic view"
              className="max-w-full max-h-full rounded-xl shadow-2xl object-contain"
              onClick={e => e.stopPropagation()}
            />
            <button
              onClick={() => setExpanded(false)}
              className="absolute top-4 right-4 text-white/70 hover:text-white text-2xl font-light"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
