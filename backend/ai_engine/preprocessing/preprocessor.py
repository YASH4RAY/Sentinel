"""Preprocessing pipeline: face detection, alignment, frame extraction, spectrograms."""
import cv2
import numpy as np
import torch
import torchvision.transforms as T
from pathlib import Path
from typing import List, Optional, Tuple
import librosa
import logging

logger = logging.getLogger(__name__)

# ImageNet normalization
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD  = [0.229, 0.224, 0.225]


def preprocess_image_tensor(image_bgr: np.ndarray, size: int = 224) -> torch.Tensor:
    """Convert a BGR numpy image to a normalized ImageNet tensor [1, 3, H, W]."""
    image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
    transform = T.Compose([
        T.ToPILImage(),
        T.Resize((size, size)),
        T.ToTensor(),
        T.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])
    return transform(image_rgb).unsqueeze(0)  # [1, 3, H, W]


def load_image(image_path: str) -> np.ndarray:
    """Load image from path as BGR numpy array."""
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not load image: {image_path}")
    return img


def extract_video_frames(
    video_path: str,
    fps: float = 1.0,
    max_frames: int = 60,
) -> Tuple[List[np.ndarray], List[float]]:
    """
    Extract frames from a video at the given FPS.
    Returns (frames_list, timestamps_list).
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {video_path}")

    video_fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frame_interval = max(1, int(video_fps / fps))
    frames, timestamps = [], []
    frame_idx = 0

    while len(frames) < max_frames:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % frame_interval == 0:
            frames.append(frame)
            timestamps.append(round(frame_idx / video_fps, 2))
        frame_idx += 1

    cap.release()
    logger.info(f"Extracted {len(frames)} frames from {video_path}")
    return frames, timestamps


def generate_mel_spectrogram(
    audio_path: str,
    sr: int = 22050,
    n_mels: int = 128,
    n_fft: int = 2048,
    hop_length: int = 512,
    target_size: int = 224,
) -> np.ndarray:
    """
    Generate a 3-channel mel spectrogram image (uint8, RGB) suitable for CNN input.
    """
    y, sr = librosa.load(audio_path, sr=sr, mono=True)
    mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=n_mels, n_fft=n_fft, hop_length=hop_length)
    mel_db = librosa.power_to_db(mel, ref=np.max)

    # Normalize to [0, 255]
    mel_norm = (mel_db - mel_db.min()) / (mel_db.max() - mel_db.min() + 1e-8)
    mel_uint8 = (mel_norm * 255).astype(np.uint8)

    # Resize to target_size × target_size
    mel_resized = cv2.resize(mel_uint8, (target_size, target_size))

    # Stack into 3 channels (grayscale → RGB)
    mel_rgb = np.stack([mel_resized] * 3, axis=-1)
    return mel_rgb  # H×W×3, uint8


def apply_fft_to_image(image_bgr: np.ndarray, target_size: int = 224) -> np.ndarray:
    """
    Apply 2D FFT to an image and return a log-magnitude spectrum as a 3-channel RGB image.
    """
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    fft = np.fft.fft2(gray)
    fft_shifted = np.fft.fftshift(fft)
    magnitude = np.log1p(np.abs(fft_shifted))

    # Normalize
    mag_norm = (magnitude - magnitude.min()) / (magnitude.max() - magnitude.min() + 1e-8)
    mag_uint8 = (mag_norm * 255).astype(np.uint8)

    # Colorize using COLORMAP_JET for visual clarity
    mag_color = cv2.applyColorMap(mag_uint8, cv2.COLORMAP_JET)
    mag_resized = cv2.resize(mag_color, (target_size, target_size))
    mag_rgb = cv2.cvtColor(mag_resized, cv2.COLOR_BGR2RGB)
    return mag_rgb  # H×W×3, uint8


def detect_faces_mediapipe(image_bgr: np.ndarray) -> List[dict]:
    """
    Detect faces using MediaPipe FaceMesh.
    Returns list of face bounding box dicts with keys: x, y, w, h.
    Falls back to full image if no face detected.
    """
    try:
        import mediapipe as mp
        mp_face = mp.solutions.face_detection
        image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
        h, w = image_bgr.shape[:2]

        with mp_face.FaceDetection(model_selection=1, min_detection_confidence=0.5) as detector:
            results = detector.process(image_rgb)
            faces = []
            if results.detections:
                for det in results.detections:
                    bbox = det.location_data.relative_bounding_box
                    x = max(0, int(bbox.xmin * w))
                    y = max(0, int(bbox.ymin * h))
                    fw = min(int(bbox.width * w), w - x)
                    fh = min(int(bbox.height * h), h - y)
                    faces.append({"x": x, "y": y, "w": fw, "h": fh})
            return faces if faces else [{"x": 0, "y": 0, "w": w, "h": h}]
    except Exception as e:
        logger.warning(f"Face detection failed: {e}, using full image.")
        h, w = image_bgr.shape[:2]
        return [{"x": 0, "y": 0, "w": w, "h": h}]


def crop_face(image_bgr: np.ndarray, face: dict, padding: float = 0.2) -> np.ndarray:
    """Crop face region with padding."""
    h, w = image_bgr.shape[:2]
    x, y, fw, fh = face["x"], face["y"], face["w"], face["h"]
    pad_x = int(fw * padding)
    pad_y = int(fh * padding)
    x1 = max(0, x - pad_x)
    y1 = max(0, y - pad_y)
    x2 = min(w, x + fw + pad_x)
    y2 = min(h, y + fh + pad_y)
    return image_bgr[y1:y2, x1:x2]
