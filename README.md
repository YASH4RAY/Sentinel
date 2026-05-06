# SENTINEL — Digital Media Forensics Platform

An AI-powered multimodal forensic intelligence platform for deepfake detection, manipulated video analysis, and synthetic audio detection.

---

## Quick Start

### 1. Backend Setup

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# Linux/Mac
source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Backend runs at: http://localhost:8000  
API Docs: http://localhost:8000/api/docs

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: http://localhost:5173

---

## Architecture

```
SENTINEL_V2/
├── backend/
│   ├── main.py                          # FastAPI entry point
│   ├── requirements.txt
│   ├── uploads/                         # Uploaded media files
│   ├── app/
│   │   ├── api/routes.py                # REST + WebSocket endpoints
│   │   ├── models/schemas.py            # Pydantic request/response models
│   │   └── services/orchestrator.py     # Analysis pipeline coordinator
│   └── ai_engine/
│       ├── configs/config.yaml          # Model + pipeline configuration
│       ├── preprocessing/preprocessor.py # Face detection, FFT, spectrograms
│       ├── image_detector/detector.py   # EfficientNet-B3 image forensics
│       ├── video_detector/detector.py   # Swin Transformer video analysis
│       ├── audio_detector/detector.py   # MobileNetV2 audio analysis
│       ├── frequency_detector/detector.py # FFT + EfficientNet-B0
│       ├── explainability/gradcam.py    # Grad-CAM heatmaps
│       ├── fusion/fusion_engine.py      # Weighted late fusion
│       └── utils/device.py             # GPU/CPU device management
│
├── frontend/
│   └── src/
│       ├── pages/                       # Home, Upload, Workspace, Dashboard, Report, API
│       ├── components/                  # Navbar, DropZone, AuthenticityMeter, etc.
│       ├── hooks/                       # useFileUpload, useAnalysis
│       ├── services/                    # api.ts, websocket.ts
│       └── types/index.ts              # TypeScript definitions
│
├── weights/                             # Cached model weights
└── reports/                             # Generated forensic reports
```

---

## AI Model Stack

| Modality  | Model              | Source           | Weight |
|-----------|--------------------|------------------|--------|
| Image     | EfficientNet-B3    | timm pretrained  | 35%    |
| Video     | Swin Transformer   | timm pretrained  | 35%    |
| Frequency | FFT + EfficientNet-B0 | timm pretrained | 20%   |
| Audio     | MobileNetV2        | timm pretrained  | 10%    |

**Fusion:** `FinalScore = 0.35×image + 0.35×video + 0.20×frequency + 0.10×audio`

**Risk Classification:**
- ✅ Authentic: score ≥ 0.75
- ⚠️ Uncertain: 0.45 ≤ score < 0.75
- 🚨 Suspicious: score < 0.45

---

## API Endpoints

| Method | Endpoint                     | Description                        |
|--------|------------------------------|------------------------------------|
| POST   | /api/upload                  | Upload media file                  |
| POST   | /api/analyze/{task_id}       | Start forensic analysis            |
| GET    | /api/analysis/{task_id}      | Poll analysis status               |
| GET    | /api/report/{task_id}        | Get complete forensic report       |
| GET    | /api/scans                   | List all recent scans              |
| GET    | /api/health                  | Health check + device info         |
| WS     | /api/ws/analysis/{task_id}   | WebSocket live analysis stream     |

---

## Features

- **Real Inference** — All forensic scores from actual pretrained model inference
- **Grad-CAM Heatmaps** — Visual explainability showing suspicious regions
- **Layman Explanations** — Plain-English forensic findings, not technical jargon
- **WebSocket Streaming** — Live progress updates during analysis
- **Video Timeline** — Frame-by-frame clickable suspicious markers
- **Multimodal Fusion** — Weighted confidence aggregation across all modalities
- **Responsive UI** — Clean SaaS design, works on mobile and desktop

---

## Notes

- Models are loaded with ImageNet pretrained weights (inference-first architecture)
- First run will download model weights via `timm` (requires internet)
- GPU acceleration is used automatically if CUDA is available
- Max upload size: 500 MB
