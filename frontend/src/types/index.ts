// ─── Core Types ────────────────────────────────────────────────────────────

export type MediaType = 'image' | 'video' | 'audio';
export type AnalysisStatus = 'pending' | 'processing' | 'complete' | 'failed';
export type RiskLevel = 'Authentic' | 'Uncertain' | 'Suspicious';
export type Severity = 'high' | 'medium' | 'low' | 'none';

export interface Finding {
  type: string;
  severity: Severity;
  explanation: string;
  region?: { x: number; y: number; w: number; h: number };
}

export interface UploadResponse {
  task_id: string;
  filename: string;
  media_type: MediaType;
  file_size_bytes: number;
  message: string;
}

export interface AnalysisStatusResponse {
  task_id: string;
  status: AnalysisStatus;
  progress: number;
  current_stage: string;
  media_type?: string;
  started_at?: string;
}

// ─── Modality Results ──────────────────────────────────────────────────────

export interface ImageAnalysis {
  authenticity_score: number;
  manipulation_score: number;
  confidence: number;
  findings: Finding[];
  face_detected: boolean;
  face_region: { x: number; y: number; w: number; h: number } | null;
  raw_real_prob: number;
  raw_fake_prob: number;
}

export interface VideoAnalysis {
  authenticity_score: number;
  frame_scores: number[];
  timestamps: number[];
  suspicious_frames: number[];
  suspicious_timestamps: number[];
  temporal_analysis: {
    consistency: number;
    max_jump: number;
    volatile_regions: number[];
  };
  total_frames_analysed: number;
  findings: Finding[];
}

export interface AudioAnalysis {
  authenticity_score: number;
  manipulation_score: number;
  cnn_score: number;
  naturalness_score: number;
  acoustic_features: {
    centroid_variance: number;
    zcr_mean: number;
    mfcc_variance: number;
    spectral_flatness: number;
    rms_variance: number;
    duration_seconds: number;
  };
  findings: Finding[];
}

export interface FrequencyAnalysis {
  authenticity_score: number;
  manipulation_score: number;
  spectral_authenticity: number;
  cnn_score: number;
  spectral_features: {
    hf_ratio: number;
    peak_to_average_ratio: number;
    azimuthal_variance: number;
  };
  findings: Finding[];
}

export interface GradCAMResult {
  heatmap_b64: string | null;
  overlay_b64: string | null;
  success: boolean;
  error?: string;
}

export interface ScoreBreakdown {
  score: number;
  weight: number;
}

// ─── Report ────────────────────────────────────────────────────────────────

export interface ForensicReport {
  task_id: string;
  media_type: string;
  final_authenticity_score: number;
  risk_classification: RiskLevel;
  risk_color: string;
  summary: string;
  score_breakdown: Record<string, ScoreBreakdown>;
  findings: Finding[];
  image_analysis?: ImageAnalysis;
  video_analysis?: VideoAnalysis;
  audio_analysis?: AudioAnalysis;
  frequency_analysis?: FrequencyAnalysis;
  gradcam?: GradCAMResult;
  generated_at: string;
}

// ─── Scan History ──────────────────────────────────────────────────────────

export interface ScanListItem {
  task_id: string;
  filename: string;
  media_type: string;
  status: AnalysisStatus;
  authenticity_score: number | null;
  risk_classification: RiskLevel | null;
  created_at: string;
}

// ─── WebSocket ─────────────────────────────────────────────────────────────

export interface WSEvent {
  event: string;
  task_id: string;
  stage: string;
  progress: number;
  data?: {
    report?: ForensicReport;
    image?: ImageAnalysis;
    video?: VideoAnalysis;
    audio?: AudioAnalysis;
    frequency?: FrequencyAnalysis;
  };
  message: string;
}
