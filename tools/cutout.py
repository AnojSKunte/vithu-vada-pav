"""Cut food out of a plain studio background with BiRefNet-lite (MIT) on the CPU.

usage:
  python tools/cutout.py <in.png> <out.png>                    one subject -> RGBA PNG, trimmed to the subject
  python tools/cutout.py <in.png> <outdir> --parts N           exploded photo -> the N biggest separate parts,
                                                               top to bottom, plus parts.json with their boxes
  ... --parts N --erode K                                      parts that touch through thin bridges: break
                                                               bridges up to about 8*K pixels wide first

The model file lives outside the repo, in the workspace's 90-Dev-Tools/models/birefnet-lite/model.onnx (see that
folder's README for the download line); BIREFNET_ONNX overrides the path.
Edge pixels are "decontaminated": the grey backdrop is unmixed from them, so no grey fringe shows on the
yellow page.
"""
import json
import os
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

WORKSPACE = os.path.abspath(os.path.join(os.path.dirname(__file__), *[".."] * 5))
MODEL = os.environ.get("BIREFNET_ONNX", os.path.join(WORKSPACE, "90-Dev-Tools", "models", "birefnet-lite", "model.onnx"))
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def predict_alpha(img: Image.Image) -> np.ndarray:
    """Return alpha in 0..1 at the image's own size."""
    sess = ort.InferenceSession(MODEL, providers=["CPUExecutionProvider"])
    x = np.asarray(img.convert("RGB").resize((1024, 1024), Image.BILINEAR), dtype=np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None]
    y = sess.run(None, {"input_image": x})[0][0, 0]
    if y.min() < 0 or y.max() > 1:  # logits -> probability
        y = 1 / (1 + np.exp(-y))
    a = Image.fromarray((y * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC)
    return np.asarray(a, dtype=np.float32) / 255.0


def background_colour(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """Median colour of the clearly-background pixels near each spot (a smooth backdrop estimate)."""
    h, w, _ = rgb.shape
    bg = alpha < 0.05
    small = Image.fromarray(np.where(bg[..., None], rgb, 0).astype(np.uint8)).resize((w // 16, h // 16), Image.BOX)
    weight = Image.fromarray((bg * 255).astype(np.uint8)).resize((w // 16, h // 16), Image.BOX)
    s = np.asarray(small, dtype=np.float32)
    wt = np.asarray(weight, dtype=np.float32)[..., None] / 255.0
    est = np.where(wt > 0.02, s / np.maximum(wt, 1e-3), np.median(rgb[bg], axis=0))
    est_img = Image.fromarray(np.clip(est, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
    return np.asarray(est_img.resize((w, h), Image.BILINEAR), dtype=np.float32)


def cut(img: Image.Image) -> Image.Image:
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    a = predict_alpha(img)
    a = np.clip((a - 0.04) / 0.92, 0, 1)  # firm up the core, drop faint haze
    bg = background_colour(rgb, a)
    edge = (a > 0.02) & (a < 0.98)
    fg = rgb.copy()
    fg[edge] = np.clip((rgb[edge] - (1 - a[edge, None]) * bg[edge]) / np.maximum(a[edge, None], 0.15), 0, 255)
    out = np.dstack([fg, a * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def components(alpha: np.ndarray, thresh=0.5):
    """Label connected regions of the mask (4-neighbour flood fill, no SciPy needed)."""
    m = alpha > thresh
    h, w = m.shape
    labels = np.zeros((h, w), dtype=np.int32)
    n = 0
    for y0 in range(0, h, 2):
        row = m[y0]
        xs = np.nonzero(row & (labels[y0] == 0))[0]
        for x0 in xs:
            if labels[y0, x0]:
                continue
            n += 1
            stack = [(y0, x0)]
            labels[y0, x0] = n
            while stack:
                y, x = stack.pop()
                for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= yy < h and 0 <= xx < w and m[yy, xx] and not labels[yy, xx]:
                        labels[yy, xx] = n
                        stack.append((yy, xx))
    return labels, n


def split_touching(m: np.ndarray, erode: int):
    """Separate parts that touch through thin bridges: shrink the mask until the bridges break, label the
    cores, then grow each core back over its own pixels (whichever core reaches a pixel first keeps it)."""
    from collections import deque
    e = m.copy()
    for _ in range(erode):
        c = e.copy()
        c[1:-1, 1:-1] = e[1:-1, 1:-1] & e[:-2, 1:-1] & e[2:, 1:-1] & e[1:-1, :-2] & e[1:-1, 2:]
        c[0, :] = c[-1, :] = False
        c[:, 0] = c[:, -1] = False
        e = c
    labels, n = components(e.astype(np.float32), 0.5)
    q = deque(zip(*np.nonzero(labels)))
    h, w = m.shape
    while q:
        y, x = q.popleft()
        for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= yy < h and 0 <= xx < w and m[yy, xx] and not labels[yy, xx]:
                labels[yy, xx] = labels[y, x]
                q.append((yy, xx))
    return labels, n


def main():
    src, dst = sys.argv[1], sys.argv[2]
    img = Image.open(src).convert("RGB")
    rgba = cut(img)
    if "--parts" not in sys.argv:
        rgba.crop(rgba.getbbox()).save(dst)
        print(f"{dst}: {rgba.getbbox()}")
        return
    want = int(sys.argv[sys.argv.index("--parts") + 1])
    alpha = np.asarray(rgba, dtype=np.float32)[..., 3] / 255.0
    small = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).resize((img.width // 4, img.height // 4), Image.BILINEAR), dtype=np.float32) / 255.0
    erode = int(sys.argv[sys.argv.index("--erode") + 1]) if "--erode" in sys.argv else 0
    labels, n = split_touching(small > 0.5, erode) if erode else components(small)
    sizes = sorted(((int((labels == i).sum()), i) for i in range(1, n + 1)), reverse=True)[:want]
    os.makedirs(dst, exist_ok=True)
    parts = []
    for size, i in sizes:
        mask_small = Image.fromarray(((labels == i) * 255).astype(np.uint8))
        mask = np.asarray(mask_small.resize(img.size, Image.NEAREST).filter(ImageFilter.MaxFilter(9)), dtype=np.float32) / 255.0
        part = np.asarray(rgba).copy()
        part[..., 3] = (part[..., 3] * mask).astype(np.uint8)
        p = Image.fromarray(part, "RGBA")
        box = p.getbbox()
        parts.append({"box": box, "img": p.crop(box)})
    parts.sort(key=lambda p: p["box"][1])
    meta = {"source": os.path.basename(src), "size": img.size, "parts": []}
    for k, p in enumerate(parts, 1):
        name = f"part-{k}.png"
        p["img"].save(os.path.join(dst, name))
        meta["parts"].append({"file": name, "box": p["box"]})
        print(name, p["box"])
    json.dump(meta, open(os.path.join(dst, "parts.json"), "w"), indent=2)


if __name__ == "__main__":
    main()
