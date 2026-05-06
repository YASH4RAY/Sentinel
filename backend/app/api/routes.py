"""FastAPI API routes for SENTINEL."""
import os
import shutil
import asyncio
import logging
from pathlib import Path
from typing import Dict, List
from fastapi import APIRouter, UploadFile, File, HTTPException, WebSocket, WebSocketDisconnect, BackgroundTasks
from fastapi.responses import JSONResponse

from app.models.schemas import UploadResponse, AnalysisStatusResponse, ScanListItem
from app.services.orchestrator import (
    create_task, get_task, get_scan_history,
    run_analysis, ALLOWED_IMAGE, ALLOWED_VIDEO, ALLOWED_AUDIO, UPLOAD_DIR
)

logger = logging.getLogger(__name__)
router = APIRouter()

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, task_id: str, ws: WebSocket):
        await ws.accept()
        self.connections.setdefault(task_id, []).append(ws)

    def disconnect(self, task_id: str, ws: WebSocket):
        if task_id in self.connections:
            self.connections[task_id].discard(ws) if hasattr(self.connections[task_id], 'discard') else None
            try:
                self.connections[task_id].remove(ws)
            except ValueError:
                pass

    async def broadcast(self, task_id: str, data: dict):
        conns = self.connections.get(task_id, [])
        dead = []
        for ws in conns:
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(task_id, ws)

manager = ConnectionManager()


def _validate_file(filename: str) -> str:
    ext = Path(filename).suffix.lower()
    all_allowed = ALLOWED_IMAGE | ALLOWED_VIDEO | ALLOWED_AUDIO
    if ext not in all_allowed:
        raise HTTPException(
            status_code=400,
            detail=f"File type '{ext}' not supported. Allowed: images, videos, audio."
        )
    if ext in ALLOWED_IMAGE:
        return "image"
    if ext in ALLOWED_VIDEO:
        return "video"
    return "audio"


@router.post("/upload", response_model=UploadResponse)
async def upload_media(file: UploadFile = File(...)):
    """Upload a media file and create an analysis task."""
    media_type = _validate_file(file.filename)

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    dest = UPLOAD_DIR / file.filename

    # Avoid name collisions
    counter = 1
    stem = Path(file.filename).stem
    ext  = Path(file.filename).suffix
    while dest.exists():
        dest = UPLOAD_DIR / f"{stem}_{counter}{ext}"
        counter += 1

    content = await file.read()
    file_size = len(content)

    MAX_SIZE = 500 * 1024 * 1024  # 500 MB
    if file_size > MAX_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds 500 MB limit.")

    with open(dest, "wb") as f:
        f.write(content)

    task = create_task(dest.name, str(dest))
    logger.info(f"Uploaded {dest.name} → task {task['task_id']}")

    return UploadResponse(
        task_id=task["task_id"],
        filename=dest.name,
        media_type=media_type,
        file_size_bytes=file_size,
        message="File uploaded successfully. Ready for analysis.",
    )


@router.post("/analyze/{task_id}")
async def trigger_analysis(task_id: str, background_tasks: BackgroundTasks):
    """Trigger forensic analysis for an uploaded task."""
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task["status"] not in ("pending", "failed"):
        return {"message": f"Task is already {task['status']}."}

    async def _broadcast(data: dict):
        await manager.broadcast(task_id, data)

    background_tasks.add_task(run_analysis, task_id, _broadcast)
    return {"message": "Analysis started.", "task_id": task_id}


@router.get("/analysis/{task_id}", response_model=AnalysisStatusResponse)
async def get_analysis_status(task_id: str):
    """Poll analysis status."""
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    return AnalysisStatusResponse(
        task_id=task_id,
        status=task["status"],
        progress=task["progress"],
        current_stage=task["current_stage"],
        media_type=task.get("media_type"),
        started_at=task.get("created_at"),
    )


@router.get("/report/{task_id}")
async def get_report(task_id: str):
    """Get the full forensic report for a completed task."""
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task["status"] != "complete":
        raise HTTPException(status_code=202, detail=f"Analysis not complete. Status: {task['status']}")
    return task["result"]


@router.get("/scans", response_model=List[ScanListItem])
async def list_scans():
    """List all recent scans."""
    return get_scan_history()


@router.get("/health")
async def health_check():
    from ai_engine.utils.device import get_device_info
    return {"status": "ok", "device": get_device_info()}


@router.websocket("/ws/analysis/{task_id}")
async def websocket_analysis(websocket: WebSocket, task_id: str):
    """WebSocket endpoint for live analysis streaming."""
    await manager.connect(task_id, websocket)
    try:
        # If already complete, send result immediately
        task = get_task(task_id)
        if task and task["status"] == "complete":
            await websocket.send_json({
                "event": "analysis_update",
                "task_id": task_id,
                "stage": "Complete",
                "progress": 100,
                "data": {"report": task["result"]},
                "message": "Analysis already complete.",
            })
        # Keep connection alive
        while True:
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=30)
            except asyncio.TimeoutError:
                await websocket.send_json({"event": "ping"})
    except WebSocketDisconnect:
        manager.disconnect(task_id, websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        manager.disconnect(task_id, websocket)
