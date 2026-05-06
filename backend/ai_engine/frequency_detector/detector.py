"""
Frequency-domain forensic detector.

Pipeline:
  Image/Frame → FFT Transform → Log-Magnitude Spectral Map → EfficientNet-B0 → Score

GAN-generated images and diffusion-model outputs leave distinctive periodic
artifacts in the frequency domain (e.g., grid-like peaks, suppressed high-freq
content) that this module analyses.
"""
import torch
import torch.nn as nn
import timm
import numpy as np
import cv2
import logging
import math
from typing import List, Dict

from ai_engine.utils.device import get_device
from ai_engine.preprocessing.preprocessor import (
    preprocess_image_tensor,
    load_image,
    apply_fft_to_image,
)

logger = logging.getLogger(__name__)

MODEL_NAME = "efficientnet_b0.ra_in1k"

_model_cache: dict = {}


def get_frequency_model() -> tuple:
    if "model" not in _model_cache:
        device = get_device()
        model = timm.create_model(MODEL_NAME, pretrained=True, num_classes=2)
        model = model.to(device)
        model.eval()
        _model_cache["model"] = model
        _model_cache["device"] = device
        logger.info(f"Frequency model loaded: {MODEL_NAME} on {device}")
    return _model_cache["model"], _model_cache["device"]


def _analyse_spectrum(image_bgr: np.ndarray) -> Dict:
    """
    Compute spectral statistics that reveal GAN/diffusion fingerprints.

    Key indicators:
    - Peak-to-average ratio (PAR): GAN grids → high PAR
    - High-frequency energy ratio: GAN smoothing → low HF content
    - Radial power spectrum: periodic GAN artifacts → spectral peaks
    """
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    fft = np.fft.fft2(gray)
    fft_shifted = np.fft.fftshift(fft)
    magnitude = np.abs(fft_shifted)

    h, w = magnitude.shape
    cx, cy = h // 2, w // 2

    # High-frequency energy (outer 25% of spectrum)
    total_energy = magnitude.sum() + 1e-8
    radius = min(h, w) // 4
    mask_hf = np.ones_like(magnitude, dtype=bool)
    Y, X = np.ogrid[:h, :w]
    dist = np.sqrt((Y - cx) ** 2 + (X - cy) ** 2)
    mask_hf[dist < (min(h, w) // 4 * 3)] = False
    hf_energy = magnitude[mask_hf].sum()
    hf_ratio = float(hf_energy / total_energy)

    # Peak-to-average ratio (excluding DC component)
    mag_no_dc = magnitude.copy()
    mag_no_dc[cx - 2:cx + 2, cy - 2:cy + 2] = 0
    par = float(mag_no_dc.max() / (mag_no_dc.mean() + 1e-8))

    # Azimuthal variance (GAN periodic → low azimuthal variance)
    angles = np.arctan2(Y - cx, X - cy)
    az_bins = 36
    az_power = []
    for i in range(az_bins):
        angle_mask = (angles >= -np.pi + i * (2 * np.pi / az_bins)) & \
                     (angles < -np.pi + (i + 1) * (2 * np.pi / az_bins))
        az_power.append(float(magnitude[angle_mask & (dist > 5)].mean()))
    az_var = float(np.var(az_power))

    return {
        "hf_ratio": round(hf_ratio, 6),
        "peak_to_average_ratio": round(par, 4),
        "azimuthal_variance": round(az_var, 4),
    }


def _compute_frequency_authenticity(spectrum: Dict) -> float:
    """
    Map spectral features to authenticity score.
    - Natural images: moderate HF ratio, low PAR, high azimuthal variance
    - GAN images: low HF ratio, high PAR, low azimuthal variance
    """
    score = 0.0

    # HF ratio: authentic ~> 0.05; GAN ~< 0.02
    hf = spectrum["hf_ratio"]
    hf_score = min(1.0, hf / 0.06)
    score += hf_score * 0.40

    # PAR: authentic <15; GAN >30
    par = spectrum["peak_to_average_ratio"]
    par_score = max(0.0, 1.0 - (par - 10) / 40.0)
    score += par_score * 0.35

    # Azimuthal variance: authentic → high variance
    az = spectrum["azimuthal_variance"]
    az_score = min(1.0, az / 2000.0)
    score += az_score * 0.25

    return round(min(1.0, max(0.0, score)), 4)


def _generate_frequency_findings(
    auth_score: float, spectrum: Dict, cnn_score: float
) -> List[dict]:
    findings = []
    manip = 1.0 - auth_score

    if manip > 0.55:
        findings.append({
            "type": "gan_fingerprint",
            "severity": "high",
            "explanation": "The frequency analysis found patterns in the image's hidden structure that are characteristic of AI image generators (GANs or diffusion models).",
        })

    if spectrum["hf_ratio"] < 0.02:
        findings.append({
            "type": "missing_high_frequencies",
            "severity": "medium",
            "explanation": "Real photographs contain fine detail at all frequency levels. This image is missing high-frequency details, suggesting AI smoothing.",
        })

    if spectrum["peak_to_average_ratio"] > 25:
        findings.append({
            "type": "spectral_grid_artifact",
            "severity": "high",
            "explanation": "A repeating grid pattern was detected in the image's frequency structure — a known fingerprint of some AI image generators.",
        })

    if spectrum["azimuthal_variance"] < 500:
        findings.append({
            "type": "frequency_uniformity",
            "severity": "medium",
            "explanation": "The frequency content is unusually uniform around all directions, which is rare in natural photographs.",
        })

    if not findings:
        findings.append({
            "type": "no_anomaly",
            "severity": "none",
            "explanation": "No GAN fingerprints or frequency anomalies detected. The image's frequency structure appears consistent with a real photograph.",
        })

    return findings


def analyze_frequency(image_path: str) -> dict:
    """Full frequency-domain analysis for an image file."""
    model, device = get_frequency_model()

    image_bgr = load_image(image_path)

    # Spectral statistics
    spectrum = _analyse_spectrum(image_bgr)
    spectral_auth = _compute_frequency_authenticity(spectrum)

    # CNN on spectral map
    spectral_map = apply_fft_to_image(image_bgr)           # H×W×3 uint8
    tensor = preprocess_image_tensor(spectral_map).to(device)

    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]
        raw_real = probs[0].item()

    cnn_score = 1.0 / (1.0 + math.exp(-10 * (raw_real - 0.5)))

    # Fuse spectral stats (0.6) + CNN (0.4)
    auth_score = 0.6 * spectral_auth + 0.4 * cnn_score
    auth_score = round(min(1.0, max(0.0, auth_score)), 4)

    findings = _generate_frequency_findings(auth_score, spectrum, cnn_score)

    return {
        "authenticity_score": auth_score,
        "manipulation_score": round(1.0 - auth_score, 4),
        "spectral_authenticity": spectral_auth,
        "cnn_score": round(cnn_score, 4),
        "spectral_features": spectrum,
        "findings": findings,
    }


def analyze_frequency_from_frame(frame_bgr: np.ndarray) -> dict:
    """Frequency analysis on a raw frame (numpy array)."""
    model, device = get_frequency_model()

    spectrum = _analyse_spectrum(frame_bgr)
    spectral_auth = _compute_frequency_authenticity(spectrum)

    spectral_map = apply_fft_to_image(frame_bgr)
    tensor = preprocess_image_tensor(spectral_map).to(device)

    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]
        raw_real = probs[0].item()

    cnn_score = 1.0 / (1.0 + math.exp(-10 * (raw_real - 0.5)))
    auth_score = round(0.6 * spectral_auth + 0.4 * cnn_score, 4)

    return {
        "authenticity_score": auth_score,
        "spectral_features": spectrum,
        "findings": _generate_frequency_findings(auth_score, spectrum, cnn_score),
    }
