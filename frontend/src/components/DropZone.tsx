import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, Image, Film, Mic, AlertCircle, CheckCircle2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useFileUpload } from '../hooks/useFileUpload'

const ACCEPT = '.jpg,.jpeg,.png,.webp,.bmp,.mp4,.avi,.mov,.mkv,.webm,.wav,.mp3,.flac,.ogg,.m4a'

function getMediaIcon(type: string) {
  if (type.startsWith('image')) return Image
  if (type.startsWith('video')) return Film
  if (type.startsWith('audio')) return Mic
  return Upload
}

export default function DropZone() {
  const [dragging, setDragging]   = useState(false)
  const [fileName, setFileName]   = useState<string | null>(null)
  const { upload, uploading, progress, error, reset } = useFileUpload()
  const navigate = useNavigate()

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name)
    const result = await upload(file)
    if (result) {
      navigate(`/analysis/${result.task_id}`, { state: { filename: file.name, mediaType: result.media_type } })
    }
  }, [upload, navigate])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }, [handleFile])

  return (
    <div className="w-full">
      <label
        htmlFor="file-upload"
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`
          flex flex-col items-center justify-center gap-4 w-full min-h-64 rounded-2xl
          border-2 border-dashed cursor-pointer transition-all duration-200 select-none
          ${dragging
            ? 'border-slate-400 bg-slate-50 shadow-inner scale-[1.01]'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
          }
          ${uploading ? 'pointer-events-none opacity-75' : ''}
        `}
        aria-label="Upload media file for forensic analysis"
      >
        <input
          id="file-upload"
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={onInputChange}
          disabled={uploading}
        />

        <AnimatePresence mode="wait">
          {uploading ? (
            <motion.div
              key="uploading"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4 w-full max-w-xs px-6"
            >
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <motion.div
                  className="h-2 bg-slate-800 rounded-full"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
              <p className="text-sm font-medium text-slate-600">
                {progress < 60 ? 'Uploading file...' : 'Starting forensic analysis...'}
              </p>
              <p className="text-xs text-slate-400 truncate max-w-full">{fileName}</p>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4 px-6 py-4 text-center"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
                <Upload className="h-7 w-7 text-slate-500" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-800">
                  Drop your media file here
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  or <span className="text-slate-800 underline underline-offset-2">browse to upload</span>
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 mt-1">
                {[
                  { icon: Image, label: 'Images', types: 'JPG, PNG, WebP' },
                  { icon: Film,  label: 'Videos', types: 'MP4, MOV, AVI' },
                  { icon: Mic,   label: 'Audio',  types: 'WAV, MP3, FLAC' },
                ].map(({ icon: Icon, label, types }) => (
                  <div key={label} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                    <Icon className="h-3.5 w-3.5 text-slate-500" />
                    <span className="text-xs text-slate-600 font-medium">{label}</span>
                    <span className="text-xs text-slate-400">{types}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400">Max file size: 500 MB</p>
            </motion.div>
          )}
        </AnimatePresence>
      </label>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 border border-red-100 px-4 py-3"
          >
            <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-700">{error}</p>
              <button onClick={reset} className="text-xs text-red-500 underline mt-1">Try again</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
