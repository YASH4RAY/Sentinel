"""SENTINEL FastAPI Application Entry Point."""
import logging
import sys
import os
from pathlib import Path

# Ensure ai_engine is importable from backend/
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="SENTINEL — Digital Media Forensics Platform",
    description="AI-powered multimodal forensic intelligence for deepfake and manipulated media detection.",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS — allow React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")

# Serve uploaded files statically
uploads_dir = Path("./uploads")
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")


@app.on_event("startup")
async def startup_event():
    logger.info("SENTINEL backend starting up...")
    Path("./uploads").mkdir(exist_ok=True)
    logger.info("Upload directory ready.")


@app.get("/")
async def root():
    return {
        "platform": "SENTINEL",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/api/docs",
    }
