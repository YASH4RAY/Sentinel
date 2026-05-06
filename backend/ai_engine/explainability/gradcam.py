"""
Grad-CAM explainability module.

Generates heatmaps showing which image regions influenced the model's decision.
Works with any timm model by hooking into the last feature-producing layer.
"""
import torch
import torch.nn as nn
import numpy as np
import cv2
import base64
import logging
from typing import Optional, Tuple
import io
from PIL import Image

logger = logging.getLogger(__name__)


class GradCAM:
    """Hook-based Grad-CAM implementation compatible with timm models."""

    def __init__(self, model: nn.Module, target_layer: nn.Module):
        self.model = model
        self.target_layer = target_layer
        self.gradients: Optional[torch.Tensor] = None
        self.activations: Optional[torch.Tensor] = None
        self._register_hooks()

    def _register_hooks(self):
        def forward_hook(module, input, output):
            self.activations = output.detach()

        def backward_hook(module, grad_input, grad_output):
            self.gradients = grad_output[0].detach()

        self.target_layer.register_forward_hook(forward_hook)
        self.target_layer.register_full_backward_hook(backward_hook)

    def generate(
        self,
        input_tensor: torch.Tensor,
        class_idx: int = 1,
    ) -> np.ndarray:
        """
        Compute Grad-CAM heatmap.

        Args:
            input_tensor: [1, 3, H, W] preprocessed image tensor
            class_idx: 1 = fake class (we want to see what triggers fake detection)

        Returns:
            heatmap: float32 numpy array [H, W], values in [0, 1]
        """
        self.model.eval()
        input_tensor.requires_grad_(True)

        # Forward pass
        output = self.model(input_tensor)

        # Backward on target class
        self.model.zero_grad()
        score = output[0, class_idx]
        score.backward()

        # Pool gradients over spatial dimensions
        gradients = self.gradients       # [1, C, H', W']
        activations = self.activations   # [1, C, H', W']

        if gradients is None or activations is None:
            logger.warning("Grad-CAM hooks did not capture gradients.")
            h = input_tensor.shape[2]
            return np.zeros((h, h), dtype=np.float32)

        weights = gradients.mean(dim=[2, 3], keepdim=True)   # [1, C, 1, 1]
        cam = (weights * activations).sum(dim=1).squeeze(0)   # [H', W']
        cam = torch.relu(cam).cpu().numpy()

        # Normalise
        if cam.max() > 0:
            cam = cam / cam.max()

        return cam.astype(np.float32)


def get_gradcam_target_layer(model: nn.Module) -> nn.Module:
    """
    Automatically find the last convolutional layer in common timm models.
    """
    # EfficientNet (B0/B3): model.blocks[-1][-1].conv_pwl or model.conv_head
    if hasattr(model, "conv_head"):
        return model.conv_head
    # Swin Transformer: model.layers[-1].blocks[-1].norm2
    if hasattr(model, "layers"):
        return model.layers[-1].blocks[-1].norm2
    # MobileNetV2: model.conv_head
    if hasattr(model, "conv_stem"):
        return model.conv_stem
    # Fallback: last child module
    last = None
    for module in model.modules():
        last = module
    return last


def generate_gradcam_heatmap(
    image_bgr: np.ndarray,
    model: nn.Module,
    device: torch.device,
    target_size: Tuple[int, int] = (224, 224),
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Generate Grad-CAM heatmap and overlay.

    Returns:
        heatmap_bgr:  colorized heatmap (H, W, 3) uint8
        overlay_bgr:  original image with heatmap overlaid (H, W, 3) uint8
    """
    from ai_engine.preprocessing.preprocessor import preprocess_image_tensor

    # Prepare input
    tensor = preprocess_image_tensor(image_bgr).to(device)

    target_layer = get_gradcam_target_layer(model)
    gradcam = GradCAM(model, target_layer)

    cam = gradcam.generate(tensor, class_idx=1)  # class 1 = fake

    # Resize cam to original image size
    orig_h, orig_w = image_bgr.shape[:2]
    cam_resized = cv2.resize(cam, (orig_w, orig_h))

    # Colorize
    cam_uint8 = (cam_resized * 255).astype(np.uint8)
    heatmap_color = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)

    # Overlay
    overlay = cv2.addWeighted(image_bgr, 0.55, heatmap_color, 0.45, 0)

    return heatmap_color, overlay


def encode_image_to_base64(image_bgr: np.ndarray) -> str:
    """Encode a BGR numpy image to base64 PNG string."""
    image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(image_rgb)
    buffer = io.BytesIO()
    pil_img.save(buffer, format="PNG")
    buffer.seek(0)
    return base64.b64encode(buffer.read()).decode("utf-8")


def generate_gradcam_base64(
    image_bgr: np.ndarray,
    model: nn.Module,
    device: torch.device,
) -> dict:
    """
    Full Grad-CAM pipeline returning base64-encoded heatmap and overlay.
    """
    try:
        heatmap, overlay = generate_gradcam_heatmap(image_bgr, model, device)
        return {
            "heatmap_b64": encode_image_to_base64(heatmap),
            "overlay_b64": encode_image_to_base64(overlay),
            "success": True,
        }
    except Exception as e:
        logger.error(f"Grad-CAM generation failed: {e}")
        return {"heatmap_b64": None, "overlay_b64": None, "success": False, "error": str(e)}
