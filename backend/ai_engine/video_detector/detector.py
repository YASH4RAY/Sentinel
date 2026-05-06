"""
Video manipulation detector using Swin Transformer (timm pretrained).

Pipeline:
  1. Extract frames at 1 FPS (up to 60 frames)
  2. Run Swin Transformer inference on each frame
  3. Aggregate frame scores temporally
  4. Flag suspicious frames
"""
import torch
import torch.nn as nn
import timm
import numpy as np
import logging
import cv2
from pathlib import Path
from typing import List, Tuple, Dict

from ai_engine.utils.device import get_device
from ai_engine.preprocessing.preprocessor import (
    preprocess_image_tensor,
    extract_video_frames,
    detect_faces_mediapipe,
    crop_face,
)

logger = logging.getLogger(__name__)

MODEL_NAME = "swin_base_patch4_window7_224"

_model_cache: dict = {}


def get_video_model() -> Tuple[nn.Module, torch.device]:
    if "model" not in _model_cache:
        device = get_device()
        model = timm.create_model(MODEL_NAME, pretrained=True, num_classes=2)
        model = model.to(device)
        model.eval()
        _model_cache["model"] = model
        _model_cache["device"] = device
        logger.info(f"Video model loaded: {MODEL_NAME} on {device}")
    return _model_cache["model"], _model_cache["device"]


def _infer_frame(frame_bgr: np.ndarray, model: nn.Module, device: torch.device) -> float:
    """Run inference on a single frame, return authenticity score [0, 1]."""
    # Try face crop first
    faces = detect_faces_mediapipe(frame_bgr)
    has_face = len(faces) > 0 and not (
        faces[0]["x"] == 0 and faces[0]["y"] == 0
        and faces[0]["w"] == frame_bgr.shape[1]
    )
    region = crop_face(frame_bgr, faces[0]) if has_face else frame_bgr

    tensor = preprocess_image_tensor(region).to(device)
    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]
        raw_real = probs[0].item()

    # Same sigmoid calibration as image detector
    import math
    score = 1.0 / (1.0 + math.exp(-10 * (raw_real - 0.5)))
    return float(score)


def _temporal_aggregation(frame_scores: List[float]) -> float:
    """
    Weighted temporal aggregation.
    Suspicious frames (low scores) are weighted more heavily using
    inverse-score weighting to surface manipulation.
    """
    if not frame_scores:
        return 0.5
    arr = np.array(frame_scores)
    # Inverse-score weights: lower authenticity → higher weight (more suspicious = more impact)
    weights = 1.0 / (arr + 1e-6)
    weights = weights / weights.sum()
    weighted_mean = float(np.dot(weights, arr))
    # Penalise high temporal variance (inconsistent frames = manipulation signal)
    variance_penalty = float(np.std(arr)) * 0.15
    final = max(0.0, min(1.0, weighted_mean - variance_penalty))
    return round(final, 4)


def identify_suspicious_frames(
    frame_scores: List[float], threshold: float = 0.50
) -> List[int]:
    return [i for i, s in enumerate(frame_scores) if s < threshold]


def _analyse_temporal_consistency(frame_scores: List[float]) -> Dict:
    """Analyse frame-to-frame consistency for temporal artifacts."""
    if len(frame_scores) < 2:
        return {"consistency": 1.0, "max_jump": 0.0, "volatile_regions": []}

    diffs = np.abs(np.diff(frame_scores))
    max_jump = float(diffs.max())
    mean_diff = float(diffs.mean())
    # Frames where score jumps sharply indicate temporal inconsistency
    volatile = [i for i, d in enumerate(diffs) if d > 0.25]
    consistency = max(0.0, 1.0 - mean_diff * 2)

    return {
        "consistency": round(consistency, 4),
        "max_jump": round(max_jump, 4),
        "volatile_regions": volatile,
    }


def _generate_video_findings(
    auth_score: float,
    suspicious_frames: List[int],
    temporal: Dict,
    total_frames: int,
) -> List[dict]:
    findings = []
    sus_ratio = len(suspicious_frames) / max(total_frames, 1)

    if auth_score < 0.45:
        findings.append({
            "type": "video_manipulation",
            "severity": "high",
            "explanation": "Multiple frames show signs of facial manipulation or digital alteration. The face region changes unnaturally across the video.",
        })
    elif auth_score < 0.65:
        findings.append({
            "type": "partial_manipulation",
            "severity": "medium",
            "explanation": "Some video frames appear inconsistent with others. Parts of the video may have been altered.",
        })

    if sus_ratio > 0.3:
        findings.append({
            "type": "suspicious_frame_density",
            "severity": "high" if sus_ratio > 0.5 else "medium",
            "explanation": f"About {int(sus_ratio * 100)}% of video frames show suspicious visual patterns — this level of inconsistency is unusual in authentic recordings.",
        })

    if temporal["max_jump"] > 0.35:
        findings.append({
            "type": "temporal_inconsistency",
            "severity": "medium",
            "explanation": "The video shows sudden lighting or facial changes between frames that would not occur naturally.",
        })

    if temporal["consistency"] < 0.5:
        findings.append({
            "type": "frame_coherence",
            "severity": "medium",
            "explanation": "Frame-to-frame coherence is low — the facial appearance shifts in ways inconsistent with genuine video footage.",
        })

    if len(temporal["volatile_regions"]) > 0:
        findings.append({
            "type": "transition_artifact",
            "severity": "low",
            "explanation": f"Sharp visual transitions detected at {len(temporal['volatile_regions'])} point(s) in the video — potential deepfake splice boundaries.",
        })

    if not findings:
        findings.append({
            "type": "no_anomaly",
            "severity": "none",
            "explanation": "No significant temporal or visual anomalies detected. The video appears consistent with authentic footage.",
        })

    return findings


def analyze_video(video_path: str, fps: float = 1.0, max_frames: int = 60) -> dict:
    """
    Full video forensic analysis pipeline.

    Returns:
        authenticity_score, frame_scores, timestamps, suspicious_frames,
        temporal_analysis, findings
    """
    model, device = get_video_model()

    frames, timestamps = extract_video_frames(video_path, fps=fps, max_frames=max_frames)
    if not frames:
        return {
            "authenticity_score": 0.5,
            "frame_scores": [],
            "timestamps": [],
            "suspicious_frames": [],
            "temporal_analysis": {},
            "findings": [{"type": "error", "severity": "low", "explanation": "No frames could be extracted from this video."}],
        }

    frame_scores = []
    for idx, frame in enumerate(frames):
        score = _infer_frame(frame, model, device)
        frame_scores.append(score)
        logger.debug(f"Frame {idx}/{len(frames)} score: {score:.3f}")

    auth_score = _temporal_aggregation(frame_scores)
    suspicious = identify_suspicious_frames(frame_scores)
    temporal = _analyse_temporal_consistency(frame_scores)
    findings = _generate_video_findings(auth_score, suspicious, temporal, len(frames))

    return {
        "authenticity_score": auth_score,
        "frame_scores": [round(s, 4) for s in frame_scores],
        "timestamps": timestamps,
        "suspicious_frames": suspicious,
        "suspicious_timestamps": [timestamps[i] for i in suspicious if i < len(timestamps)],
        "temporal_analysis": temporal,
        "total_frames_analysed": len(frames),
        "findings": findings,
    }
