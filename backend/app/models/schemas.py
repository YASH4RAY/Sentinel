"""Pydantic schemas for SENTINEL API."""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from enum import Enum
import datetime


class MediaType(str, Enum):
    image = "image"
    video = "video"
    audio = "audio"


class AnalysisStatus(str, Enum):
    pending    = "pending"
    processing = "processing"
    complete   = "complete"
    failed     = "failed"


class Finding(BaseModel):
    type: str
    severity: str  # high | medium | low | none
    explanation: str
    region: Optional[Dict[str, int]] = None


class ScoreBreakdown(BaseModel):
    score: float
    weight: float


class UploadResponse(BaseModel):
    task_id: str
    filename: str
    media_type: MediaType
    file_size_bytes: int
    message: str


class AnalysisStatusResponse(BaseModel):
    task_id: str
    status: AnalysisStatus
    progress: int = Field(ge=0, le=100)
    current_stage: str
    media_type: Optional[str] = None
    started_at: Optional[str] = None


class ForensicReport(BaseModel):
    task_id: str
    media_type: str
    final_authenticity_score: float
    risk_classification: str
    risk_color: str
    summary: str
    score_breakdown: Dict[str, ScoreBreakdown]
    findings: List[Finding]
    image_analysis: Optional[Dict[str, Any]] = None
    video_analysis: Optional[Dict[str, Any]] = None
    audio_analysis: Optional[Dict[str, Any]] = None
    frequency_analysis: Optional[Dict[str, Any]] = None
    gradcam: Optional[Dict[str, Any]] = None
    generated_at: str = Field(default_factory=lambda: datetime.datetime.utcnow().isoformat())


class ScanListItem(BaseModel):
    task_id: str
    filename: str
    media_type: str
    status: str
    authenticity_score: Optional[float] = None
    risk_classification: Optional[str] = None
    created_at: str


class WebSocketEvent(BaseModel):
    event: str
    task_id: str
    stage: str
    progress: int
    data: Optional[Dict[str, Any]] = None
    message: str
