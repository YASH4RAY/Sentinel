import { motion } from 'framer-motion'
import { Upload, Shield } from 'lucide-react'
import DropZone from '../components/DropZone'

export default function UploadScan() {
  return (
    <div className="min-h-screen bg-slate-50 py-16">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Header */}
          <div className="text-center mb-10">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 shadow-md mb-5">
              <Shield className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Upload & Scan</h1>
            <p className="mt-3 text-slate-500 leading-relaxed">
              Upload your media file to begin a full forensic analysis. Supports images, videos,
              and audio files up to 500 MB.
            </p>
          </div>

          {/* Drop zone */}
          <div className="card shadow-sm">
            <DropZone />
          </div>

          {/* Info cards */}
          <div className="mt-6 grid sm:grid-cols-3 gap-4">
            {[
              { label: 'Images',  types: 'JPG, PNG, WebP, BMP', detail: 'EfficientNet-B3 + Grad-CAM' },
              { label: 'Videos',  types: 'MP4, MOV, AVI, MKV',  detail: 'Swin Transformer per-frame' },
              { label: 'Audio',   types: 'WAV, MP3, FLAC, OGG', detail: 'MobileNetV2 spectrogram' },
            ].map(({ label, types, detail }) => (
              <div key={label} className="rounded-xl bg-white border border-slate-100 p-4">
                <p className="text-sm font-semibold text-slate-800">{label}</p>
                <p className="text-xs text-slate-500 mt-1">{types}</p>
                <p className="text-xs text-indigo-600 font-medium mt-1.5">{detail}</p>
              </div>
            ))}
          </div>

          {/* Privacy note */}
          <p className="mt-6 text-center text-xs text-slate-400">
            Files are processed locally on the server and not shared externally.
            Analysis results are stored only for the current session.
          </p>
        </motion.div>
      </div>
    </div>
  )
}
