from pathlib import Path
import cv2
import numpy as np
base = Path(__file__).parent
pixels = np.fromfile(base / 'light.raw', np.float32).reshape(2048, 2048, 4)
bgr = cv2.GaussianBlur(pixels[::-1, :, 2::-1], (7, 7), 1.4)
image = (np.clip(bgr / 1.4, 0, 1) * 255).astype(np.uint8)
cv2.imwrite(str(base.parent / 'public/light.webp'), image, [cv2.IMWRITE_WEBP_QUALITY, 92])
