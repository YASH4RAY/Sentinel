import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, Zap, Eye, BarChart3, FileSearch, Mic, ArrowRight, Play } from 'lucide-react'
import DropZone from '../components/DropZone'

const FEATURES = [
  { icon: Eye,       title: 'Image Deepfake Detection',    desc: 'EfficientNet-B3 analyses facial textures, edge artifacts, and visual inconsistencies in photographs.' },
  { icon: Play,      title: 'Video Manipulation Analysis', desc: 'Swin Transformer runs frame-by-frame inference with temporal consistency scoring across the full video.' },
  { icon: Mic,       title: 'Synthetic Audio Detection',   desc: 'MobileNetV2 on mel spectrograms identifies voice cloning and text-to-speech generation patterns.' },
  { icon: BarChart3, title: 'Frequency-Domain Forensics',  desc: 'FFT + EfficientNet-B0 detects GAN fingerprints and diffusion model artifacts in the spectral domain.' },
  { icon: FileSearch,title: 'Grad-CAM Explainability',     desc: 'Visual heatmaps reveal which image regions influenced the model\'s decision in plain English.' },
  { icon: Zap,       title: 'Multimodal Fusion Engine',    desc: 'Weighted late fusion combines all modality scores into a single verified authenticity verdict.' },
]

const STATS = [
  { label: 'Models Active',     value: '4'  },
  { label: 'Analysis Modes',    value: '3'  },
  { label: 'Fusion Weights',    value: '4×' },
  { label: 'Explainability',    value: 'AI' },
]

export default function Home() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden bg-white border-b border-slate-100">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,#e0e7ff,transparent)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pt-20 pb-28">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 bg-indigo-50 border border-indigo-100 rounded-full px-3.5 py-1.5 text-xs font-semibold text-indigo-700 mb-6">
                <Shield className="h-3.5 w-3.5" /> AI-Powered Forensic Intelligence
              </div>
              <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
                Detect deepfakes.<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-slate-700">
                  Verify truth.
                </span>
              </h1>
              <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-lg">
                SENTINEL is a multimodal forensic intelligence platform that analyses images, videos, and audio for AI manipulation using real pretrained model inference — with explainable results in plain English.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={() => navigate('/upload')}
                  className="btn-primary px-7 py-3 text-base rounded-xl"
                  id="hero-start-scan"
                >
                  Start Scanning <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="btn-secondary px-7 py-3 text-base rounded-xl"
                  id="hero-view-dashboard"
                >
                  Live Dashboard
                </button>
              </div>

              {/* Stats */}
              <div className="mt-12 grid grid-cols-4 gap-4">
                {STATS.map(s => (
                  <div key={s.label} className="text-center">
                    <div className="text-2xl font-bold text-slate-900">{s.value}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right — score preview */}
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="hidden lg:block"
            >
              <div className="glass rounded-2xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Forensic Analysis Preview</p>
                    <p className="text-sm font-semibold text-slate-700 mt-0.5">portrait_2024.jpg</p>
                  </div>
                  <span className="badge-suspicious">Suspicious</span>
                </div>

                {/* Score bars */}
                {[
                  { label: 'Image Forensics',    score: 0.23, color: 'bg-red-500'    },
                  { label: 'Frequency Analysis', score: 0.18, color: 'bg-red-400'    },
                  { label: 'Overall Fusion',     score: 0.21, color: 'bg-red-600'    },
                ].map(({ label, score, color }) => (
                  <div key={label} className="mb-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 font-medium">{label}</span>
                      <span className="text-slate-700 font-bold">{Math.round(score * 100)}%</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${color}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${score * 100}%` }}
                        transition={{ duration: 1.2, delay: 0.6, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                ))}

                <div className="mt-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3">
                  <p className="text-xs font-semibold text-red-700 mb-1">⚠ High Priority Finding</p>
                  <p className="text-xs text-red-600">The facial skin texture appears unnaturally smooth — a common sign of AI image generation.</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Upload section */}
      <section className="mx-auto max-w-3xl px-4 sm:px-6 py-20">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-slate-900">Scan Your Media</h2>
          <p className="mt-2 text-slate-500">Upload an image, video, or audio file to begin forensic analysis.</p>
        </div>
        <DropZone />
      </section>

      {/* Features */}
      <section className="bg-white border-t border-slate-100 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center mb-12">
            <p className="section-label">Capabilities</p>
            <h2 className="text-3xl font-bold text-slate-900">Full-spectrum forensic intelligence</h2>
            <p className="mt-3 text-slate-500 max-w-xl mx-auto">
              Every analysis runs through real pretrained AI models — no mocks, no placeholders.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ icon: Icon, title, desc }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="card-hover group"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white mb-4 group-hover:bg-indigo-600 transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1.5">{title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
