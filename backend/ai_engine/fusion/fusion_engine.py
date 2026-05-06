"""
Feature Fusion Engine — Weighted Late Fusion.

Final Score = 0.35×image + 0.35×video + 0.20×frequency + 0.10×audio
"""
from typing import Optional, List, Dict
import logging

logger = logging.getLogger(__name__)

WEIGHTS = {
    "image":     0.35,
    "video":     0.35,
    "frequency": 0.20,
    "audio":     0.10,
}


def fuse_scores(
    image_score: Optional[float] = None,
    video_score: Optional[float] = None,
    frequency_score: Optional[float] = None,
    audio_score: Optional[float] = None,
) -> float:
    """
    Weighted late fusion of modality scores.
    Missing modalities are excluded and weights redistributed proportionally.
    """
    available = {}
    if image_score is not None:
        available["image"] = image_score
    if video_score is not None:
        available["video"] = video_score
    if frequency_score is not None:
        available["frequency"] = frequency_score
    if audio_score is not None:
        available["audio"] = audio_score

    if not available:
        return 0.5  # No data → uncertain

    total_weight = sum(WEIGHTS[k] for k in available)
    fused = sum(WEIGHTS[k] * v for k, v in available.items()) / total_weight
    return round(min(1.0, max(0.0, fused)), 4)


def classify_risk(score: float) -> str:
    """Classify authenticity risk level."""
    if score >= 0.75:
        return "Authentic"
    elif score >= 0.45:
        return "Uncertain"
    else:
        return "Suspicious"


def get_risk_color(risk: str) -> str:
    """Return UI color for risk classification."""
    return {
        "Authentic":  "#16a34a",   # green-600
        "Uncertain":  "#d97706",   # amber-600
        "Suspicious": "#dc2626",   # red-600
    }.get(risk, "#6b7280")


def synthesize_findings(all_findings: List[dict]) -> List[dict]:
    """
    Merge findings from all modalities, deduplicate, and sort by severity.
    """
    severity_order = {"high": 0, "medium": 1, "low": 2, "none": 3}

    seen = set()
    merged = []
    for f in all_findings:
        key = f.get("type", "")
        if key not in seen:
            seen.add(key)
            merged.append(f)

    merged.sort(key=lambda f: severity_order.get(f.get("severity", "none"), 3))
    return merged


def generate_summary_explanation(
    final_score: float,
    risk: str,
    media_type: str,
    findings: List[dict],
) -> str:
    """
    Generate a human-readable summary of the forensic analysis.
    Driven entirely by actual score and finding data.
    """
    high_findings = [f for f in findings if f.get("severity") == "high"]
    medium_findings = [f for f in findings if f.get("severity") == "medium"]

    score_pct = int(final_score * 100)

    if risk == "Authentic":
        return (
            f"This {media_type} has an authenticity score of {score_pct}%, "
            "indicating it is likely genuine. No significant signs of digital manipulation "
            "or AI generation were detected across visual, frequency, and temporal analysis."
        )
    elif risk == "Uncertain":
        finding_note = ""
        if medium_findings:
            finding_note = f" Notably: {medium_findings[0]['explanation']}"
        return (
            f"This {media_type} scored {score_pct}% for authenticity — placing it in an "
            f"uncertain zone that warrants further review.{finding_note} "
            "Some characteristics are inconsistent with authentic media but are not conclusive."
        )
    else:  # Suspicious
        finding_note = ""
        if high_findings:
            finding_note = f" Key concern: {high_findings[0]['explanation']}"
        return (
            f"This {media_type} scored only {score_pct}% for authenticity and shows "
            f"strong indicators of manipulation or AI generation.{finding_note} "
            "Multiple forensic signals across different analysis dimensions support this conclusion."
        )


def build_full_report(
    task_id: str,
    media_type: str,
    image_result: Optional[dict] = None,
    video_result: Optional[dict] = None,
    audio_result: Optional[dict] = None,
    frequency_result: Optional[dict] = None,
    gradcam_result: Optional[dict] = None,
) -> dict:
    """
    Assemble complete forensic report from all modality results.
    """
    image_score = image_result["authenticity_score"] if image_result else None
    video_score = video_result["authenticity_score"] if video_result else None
    freq_score  = frequency_result["authenticity_score"] if frequency_result else None
    audio_score = audio_result["authenticity_score"] if audio_result else None

    final_score = fuse_scores(image_score, video_score, freq_score, audio_score)
    risk = classify_risk(final_score)

    all_findings = []
    if image_result:
        all_findings.extend(image_result.get("findings", []))
    if video_result:
        all_findings.extend(video_result.get("findings", []))
    if frequency_result:
        all_findings.extend(frequency_result.get("findings", []))
    if audio_result:
        all_findings.extend(audio_result.get("findings", []))

    merged_findings = synthesize_findings(all_findings)
    summary = generate_summary_explanation(final_score, risk, media_type, merged_findings)

    score_breakdown = {}
    if image_score is not None:
        score_breakdown["image"] = {"score": image_score, "weight": WEIGHTS["image"]}
    if video_score is not None:
        score_breakdown["video"] = {"score": video_score, "weight": WEIGHTS["video"]}
    if freq_score is not None:
        score_breakdown["frequency"] = {"score": freq_score, "weight": WEIGHTS["frequency"]}
    if audio_score is not None:
        score_breakdown["audio"] = {"score": audio_score, "weight": WEIGHTS["audio"]}

    return {
        "task_id": task_id,
        "media_type": media_type,
        "final_authenticity_score": final_score,
        "risk_classification": risk,
        "risk_color": get_risk_color(risk),
        "summary": summary,
        "score_breakdown": score_breakdown,
        "findings": merged_findings,
        "image_analysis": image_result,
        "video_analysis": video_result,
        "audio_analysis": audio_result,
        "frequency_analysis": frequency_result,
        "gradcam": gradcam_result,
    }
