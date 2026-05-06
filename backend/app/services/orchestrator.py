"""
Analysis orchestrator — coordinates all AI engine modules for a given task.
Broadcasts progress via WebSocket.
"""
import asyncio
import logging
import os
import uuid
import json
import datetime
from pathlib import Path
from typing import Dict, Optional, Callable, Awaitable

logger = logging.getLogger(__name__)

# In-memory task store (replace with Redis/DB for production)
TASK_STORE: Dict[str, dict] = {}
SCAN_HISTORY: list = []

UPLOAD_DIR = Path("./uploads")
ALLOWED_IMAGE = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
ALLOWED_VIDEO = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
ALLOWED_AUDIO = {".wav", ".mp3", ".flac", ".ogg", ".m4a"}


def detect_media_type(filename: str) -> str:
    ext = Path(filename).suffix.lower()
    if ext in ALLOWED_IMAGE:
        return "image"
    if ext in ALLOWED_VIDEO:
        return "video"
    if ext in ALLOWED_AUDIO:
        return "audio"
    return "unknown"


def create_task(filename: str, file_path: str) -> dict:
    task_id = str(uuid.uuid4())
    media_type = detect_media_type(filename)
    task = {
        "task_id": task_id,
        "filename": filename,
        "file_path": file_path,
        "media_type": media_type,
        "status": "pending",
        "progress": 0,
        "current_stage": "Queued",
        "created_at": datetime.datetime.utcnow().isoformat(),
        "result": None,
        "error": None,
    }
    TASK_STORE[task_id] = task
    SCAN_HISTORY.insert(0, {
        "task_id": task_id,
        "filename": filename,
        "media_type": media_type,
        "status": "pending",
        "authenticity_score": None,
        "risk_classification": None,
        "created_at": task["created_at"],
    })
    return task


def get_task(task_id: str) -> Optional[dict]:
    return TASK_STORE.get(task_id)


def get_scan_history() -> list:
    return SCAN_HISTORY[:50]  # Last 50 scans


async def run_analysis(
    task_id: str,
    broadcast: Callable[[dict], Awaitable[None]],
):
    """
    Run the full forensic analysis pipeline for a task.
    broadcast is an async callable that sends WebSocket events.
    """
    task = TASK_STORE.get(task_id)
    if not task:
        return

    task["status"] = "processing"
    file_path = task["file_path"]
    media_type = task["media_type"]

    async def emit(stage: str, progress: int, data: dict = None, message: str = ""):
        task["current_stage"] = stage
        task["progress"] = progress
        event = {
            "event": "analysis_update",
            "task_id": task_id,
            "stage": stage,
            "progress": progress,
            "data": data or {},
            "message": message,
        }
        await broadcast(event)

    try:
        from ai_engine.fusion.fusion_engine import build_full_report
        from ai_engine.image_detector.detector import analyze_image, get_image_model
        from ai_engine.frequency_detector.detector import analyze_frequency
        from ai_engine.video_detector.detector import analyze_video
        from ai_engine.audio_detector.detector import analyze_audio
        from ai_engine.explainability.gradcam import generate_gradcam_base64
        import cv2

        image_result = video_result = audio_result = freq_result = gradcam_result = None

        await emit("Preprocessing", 5, message="Loading and validating media file...")
        await asyncio.sleep(0.1)

        # ── IMAGE ──────────────────────────────────────────────────────────
        if media_type == "image":
            await emit("Image Analysis", 20, message="Running EfficientNet-B3 image forensics...")
            image_result = await asyncio.get_event_loop().run_in_executor(
                None, analyze_image, file_path
            )
            await emit("Image Analysis", 40, data={"image": image_result},
                       message=f"Image score: {image_result['authenticity_score']:.2f}")

            await emit("Frequency Analysis", 55, message="Applying FFT frequency-domain analysis...")
            freq_result = await asyncio.get_event_loop().run_in_executor(
                None, analyze_frequency, file_path
            )
            await emit("Frequency Analysis", 70, data={"frequency": freq_result},
                       message=f"Frequency score: {freq_result['authenticity_score']:.2f}")

            await emit("Explainability", 80, message="Generating Grad-CAM heatmap...")
            model, device = get_image_model()
            img_bgr = cv2.imread(file_path)
            if img_bgr is not None:
                gradcam_result = await asyncio.get_event_loop().run_in_executor(
                    None, generate_gradcam_base64, img_bgr, model, device
                )

        # ── VIDEO ──────────────────────────────────────────────────────────
        elif media_type == "video":
            await emit("Frame Extraction", 10, message="Extracting video frames...")
            video_result = await asyncio.get_event_loop().run_in_executor(
                None, analyze_video, file_path
            )
            await emit("Video Analysis", 55, data={"video": video_result},
                       message=f"Video score: {video_result['authenticity_score']:.2f}")

            await emit("Frequency Analysis", 70, message="Analysing frequency patterns in key frames...")
            # Analyse the middle frame for frequency
            import cv2 as cv
            cap = cv.VideoCapture(file_path)
            total = int(cap.get(cv.CAP_PROP_FRAME_COUNT))
            cap.set(cv.CAP_PROP_POS_FRAMES, total // 2)
            ret, mid_frame = cap.read()
            cap.release()
            if ret:
                from ai_engine.frequency_detector.detector import analyze_frequency_from_frame
                freq_result = await asyncio.get_event_loop().run_in_executor(
                    None, analyze_frequency_from_frame, mid_frame
                )
                await emit("Frequency Analysis", 80, data={"frequency": freq_result})

        # ── AUDIO ──────────────────────────────────────────────────────────
        elif media_type == "audio":
            await emit("Audio Analysis", 30, message="Generating mel spectrogram...")
            audio_result = await asyncio.get_event_loop().run_in_executor(
                None, analyze_audio, file_path
            )
            await emit("Audio Analysis", 70, data={"audio": audio_result},
                       message=f"Audio score: {audio_result['authenticity_score']:.2f}")

        # ── FUSION ─────────────────────────────────────────────────────────
        await emit("Fusion", 90, message="Fusing multimodal forensic signals...")
        report = build_full_report(
            task_id=task_id,
            media_type=media_type,
            image_result=image_result,
            video_result=video_result,
            audio_result=audio_result,
            frequency_result=freq_result,
            gradcam_result=gradcam_result,
        )
        report["generated_at"] = datetime.datetime.utcnow().isoformat()

        task["status"] = "complete"
        task["progress"] = 100
        task["result"] = report

        # Update scan history
        for scan in SCAN_HISTORY:
            if scan["task_id"] == task_id:
                scan["status"] = "complete"
                scan["authenticity_score"] = report["final_authenticity_score"]
                scan["risk_classification"] = report["risk_classification"]
                break

        await emit("Complete", 100, data={"report": report},
                   message="Forensic analysis complete.")

    except Exception as e:
        logger.exception(f"Analysis failed for task {task_id}: {e}")
        task["status"] = "failed"
        task["error"] = str(e)
        for scan in SCAN_HISTORY:
            if scan["task_id"] == task_id:
                scan["status"] = "failed"
                break
        await emit("Failed", 0, message=f"Analysis failed: {str(e)}")
