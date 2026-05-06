import { motion } from 'framer-motion'
import { Code2, Zap, Globe, Lock } from 'lucide-react'

const ENDPOINTS = [
  { method: 'POST', path: '/api/upload',              desc: 'Upload a media file (image, video, or audio). Returns task_id.' },
  { method: 'POST', path: '/api/analyze/{task_id}',   desc: 'Trigger forensic analysis for an uploaded file.' },
  { method: 'GET',  path: '/api/analysis/{task_id}',  desc: 'Poll analysis status and progress percentage.' },
  { method: 'GET',  path: '/api/report/{task_id}',    desc: 'Retrieve the full forensic report once analysis is complete.' },
  { method: 'GET',  path: '/api/scans',               desc: 'List all recent scans with status and scores.' },
  { method: 'GET',  path: '/api/health',              desc: 'Health check — returns device info (GPU/CPU).' },
  { method: 'WS',   path: '/api/ws/analysis/{task_id}', desc: 'WebSocket endpoint for live streaming of analysis progress and partial results.' },
]

const METHOD_STYLE: Record<string, string> = {
  GET:  'bg-green-50 text-green-700 border-green-200',
  POST: 'bg-blue-50  text-blue-700  border-blue-200',
  WS:   'bg-purple-50 text-purple-700 border-purple-200',
}

const EXAMPLE_RESPONSE = `{
  "task_id": "a3f9c012-...",
  "media_type": "image",
  "final_authenticity_score": 0.2341,
  "risk_classification": "Suspicious",
  "summary": "This image scored 23% for authenticity...",
  "findings": [
    {
      "type": "texture_anomaly",
      "severity": "high",
      "explanation": "The facial skin texture appears unnaturally smooth."
    }
  ],
  "score_breakdown": {
    "image":     { "score": 0.23, "weight": 0.35 },
    "frequency": { "score": 0.18, "weight": 0.20 }
  }
}`

const UPLOAD_EXAMPLE = `curl -X POST http://localhost:8000/api/upload \\
  -F "file=@portrait.jpg"

# Response
{ "task_id": "a3f9c012-...", "media_type": "image", ... }`

const WS_EXAMPLE = `const ws = new WebSocket('ws://localhost:8000/api/ws/analysis/{task_id}')
ws.onmessage = (e) => {
  const event = JSON.parse(e.data)
  // event.stage    → "Image Analysis"
  // event.progress → 40
  // event.data     → partial results
  // event.message  → "Image score: 0.23"
}`

export default function APIPanel() {
  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>

          {/* Header */}
          <div className="mb-8">
            <p className="section-label">API / Integration</p>
            <h1 className="text-3xl font-extrabold text-slate-900">SENTINEL API Reference</h1>
            <p className="mt-2 text-slate-500">
              Integrate SENTINEL's forensic intelligence into your own applications using the REST API and WebSocket streaming.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="/api/docs" target="_blank" rel="noopener noreferrer" className="btn-primary">
                <Globe className="h-4 w-4" /> Interactive Docs (Swagger)
              </a>
              <a href="/api/redoc" target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <Code2 className="h-4 w-4" /> ReDoc
              </a>
            </div>
          </div>

          {/* Base URL */}
          <div className="card mb-6">
            <p className="section-label">Base URL</p>
            <code className="block bg-slate-900 text-green-400 rounded-xl px-5 py-3 text-sm font-mono">
              http://localhost:8000
            </code>
            <p className="text-xs text-slate-400 mt-2">All endpoints are prefixed with <code className="bg-slate-100 px-1 rounded">/api</code>. The WebSocket uses the <code className="bg-slate-100 px-1 rounded">ws://</code> scheme.</p>
          </div>

          {/* Endpoints */}
          <div className="card mb-6">
            <p className="section-label">Endpoints</p>
            <div className="divide-y divide-slate-50">
              {ENDPOINTS.map(({ method, path, desc }) => (
                <div key={path} className="py-4 flex items-start gap-4">
                  <span className={`text-xs font-bold border rounded-lg px-2.5 py-1 flex-shrink-0 ${METHOD_STYLE[method]}`}>
                    {method}
                  </span>
                  <div>
                    <code className="text-sm font-mono text-slate-800">{path}</code>
                    <p className="text-sm text-slate-500 mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Start */}
          <div className="card mb-6">
            <p className="section-label">Quick Start — Upload & Analyse</p>
            <pre className="bg-slate-900 text-green-300 rounded-xl px-5 py-4 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
              {UPLOAD_EXAMPLE}
            </pre>
          </div>

          {/* WebSocket */}
          <div className="card mb-6">
            <p className="section-label">WebSocket Live Streaming</p>
            <p className="text-sm text-slate-500 mb-3">
              Connect to the WebSocket endpoint to receive real-time analysis updates as each modality completes.
            </p>
            <pre className="bg-slate-900 text-purple-300 rounded-xl px-5 py-4 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
              {WS_EXAMPLE}
            </pre>
          </div>

          {/* Example report */}
          <div className="card mb-6">
            <p className="section-label">Example Report Response</p>
            <pre className="bg-slate-900 text-slate-300 rounded-xl px-5 py-4 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
              {EXAMPLE_RESPONSE}
            </pre>
          </div>

          {/* Notes */}
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { icon: Zap,  title: 'Rate Limits',    desc: 'No rate limiting in the default local deployment. Implement as needed for production.' },
              { icon: Lock, title: 'Authentication', desc: 'The API is open by default. Add bearer token or API key middleware for production use.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className="h-4 w-4 text-slate-500" />
                  <p className="text-sm font-semibold text-slate-800">{title}</p>
                </div>
                <p className="text-sm text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
