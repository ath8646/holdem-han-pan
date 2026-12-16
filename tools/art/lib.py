# 세트 그림을 칠하는 도구 모음: 잡음(noise) · 빛 번짐(glow) · cairo 로 모양 그리기 · webp 저장
# 그림은 크게 그린 뒤 줄여서 저장한다 (가장자리가 깨끗하게).
import math, os
import numpy as np
import cv2
import cairocffi as cairo
from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'client', 'assets', 'sets')

def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)

# ───── 잡음 ─────
def _fade(t): return t * t * t * (t * (t * 6 - 15) + 10)

def vnoise(shape, cells, seed=0, period=None):
    """값 잡음 (0..1). cells: 가로 칸 수 (세로는 비율대로). period 를 주면 가로가 이어진다."""
    h, w = shape
    rng = np.random.default_rng(seed)
    cw = cells; chh = max(1, int(round(cells * h / w)))
    grid = rng.random((chh + 2, cw + 2))
    if period: grid[:, cw:cw + 2] = grid[:, 0:2]
    ys = np.linspace(0, chh, h, endpoint=False); xs = np.linspace(0, cw, w, endpoint=False)
    yi = ys.astype(int); xi = xs.astype(int)
    yf = _fade(ys - yi)[:, None]; xf = _fade(xs - xi)[None, :]
    a = grid[yi][:, xi]; b = grid[yi][:, xi + 1]; c = grid[yi + 1][:, xi]; d = grid[yi + 1][:, xi + 1]
    return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf

def fbm(shape, cells=4, octaves=5, seed=0, gain=0.5):
    acc = np.zeros(shape); amp = 1.0; tot = 0.0
    for o in range(octaves):
        acc += amp * vnoise(shape, cells * (2 ** o), seed + o * 101)
        tot += amp; amp *= gain
    return acc / tot

def noise3(x, y, z, seed=0):
    """3차원 값 잡음 (배열 x,y,z 같은 모양, 0..1)"""
    rng = np.random.default_rng(seed)
    perm = rng.permutation(256); perm = np.concatenate([perm, perm])
    vals = rng.random(256)
    xi = np.floor(x).astype(int); yi = np.floor(y).astype(int); zi = np.floor(z).astype(int)
    xf = _fade(x - xi); yf = _fade(y - yi); zf = _fade(z - zi)
    xi &= 255; yi &= 255; zi &= 255
    def h(i, j, k): return vals[perm[perm[perm[i] + j] + k]]
    def lerp(a, b, t): return a + (b - a) * t
    x0 = lerp(h(xi, yi, zi), h(xi + 1, yi, zi), xf); x1 = lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf)
    x2 = lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf); x3 = lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf)
    return lerp(lerp(x0, x1, yf), lerp(x2, x3, yf), zf)

def fbm3(x, y, z, octaves=4, seed=0):
    acc = 0; amp = 1; tot = 0; f = 1
    for o in range(octaves):
        acc = acc + amp * noise3(x * f, y * f, z * f, seed + o * 7)
        tot += amp; amp *= 0.5; f *= 2
    return acc / tot

# ───── 그림판 (float RGBA, 미리 곱한 알파) ─────
def blank(w, h): return np.zeros((h, w, 4), np.float32)

def over(dst, src):
    """src 를 dst 위에 (둘 다 미리 곱한 알파 float)"""
    a = src[..., 3:4]
    dst[...] = src + dst * (1 - a)
    return dst

def add(dst, src, k=1.0):
    dst[..., :3] += src[..., :3] * k
    dst[..., 3] = np.clip(dst[..., 3] + src[..., 3] * k, 0, 1)
    return dst

def blur(img, r):
    if r <= 0: return img.copy()
    k = int(r * 3) | 1
    return cv2.GaussianBlur(img, (k, k), r)

def glow(img, r, k=1.0, thresh=0.0):
    """밝은 곳을 번지게 한 빛 (더하기 용)"""
    src = img.copy()
    if thresh > 0:
        lum = src[..., :3].max(axis=2, keepdims=True)
        src[..., :3] *= np.clip((lum - thresh) / (1 - thresh + 1e-6), 0, 1)
    g = blur(src, r) * k
    return g

def tonemap(img, k=1.0):
    """빛을 더해 1 을 넘은 곳을 부드럽게 눌러 하얗게 (불 같은 빛)"""
    out = img.copy()
    out[..., :3] = 1 - np.exp(-out[..., :3] * k)
    return out

# ───── cairo 로 그리기 ─────
class Pen:
    def __init__(self, w, h, scale=1.0):
        self.w, self.h = w, h
        self.surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h)
        self.g = cairo.Context(self.surf)
        self.g.scale(scale, scale)
        self.g.set_antialias(cairo.ANTIALIAS_BEST)
    def array(self):
        """cairo 의 BGRA(미리 곱함) → float RGBA (미리 곱함)"""
        self.surf.flush()
        buf = np.ndarray((self.h, self.w, 4), np.uint8, self.surf.get_data(), strides=(self.surf.get_stride(), 4, 1)).copy()
        a = buf[..., [2, 1, 0, 3]].astype(np.float32) / 255
        return a

def lin(g, x0, y0, x1, y1, stops):
    p = cairo.LinearGradient(x0, y0, x1, y1)
    for o, c in stops: p.add_color_stop_rgba(o, *(hexrgb(c) if isinstance(c, str) else c))
    return p

def rad(g, cx, cy, r0, r1, stops, fx=None, fy=None):
    p = cairo.RadialGradient(fx if fx is not None else cx, fy if fy is not None else cy, r0, cx, cy, r1)
    for o, c in stops: p.add_color_stop_rgba(o, *(hexrgb(c) if isinstance(c, str) else c))
    return p

def bez(p0, p1, p2, p3, n=40):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3

def normals(pts):
    d = np.gradient(pts, axis=0)
    d /= (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)
    return np.stack([-d[:, 1], d[:, 0]], 1)

def ribbon(pts, widths):
    """중심선 pts 를 따라 폭 widths 인 띠의 윤곽 (닫힌 다각형)"""
    n = normals(pts); w = np.asarray(widths)[:, None]
    left = pts + n * w / 2; right = pts - n * w / 2
    return np.concatenate([left, right[::-1]], 0)

def poly(g, pts):
    g.move_to(*pts[0])
    for p in pts[1:]: g.line_to(*p)
    g.close_path()

def smooth_poly(g, pts):
    """점들을 부드러운 곡선으로 잇는다 (Catmull-Rom)"""
    n = len(pts)
    g.move_to(*pts[0])
    for i in range(n):
        p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = p1 + (p2 - p0) / 6; c2 = p2 - (p3 - p1) / 6
        g.curve_to(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1])
    g.close_path()

# ───── 저장 ─────
def to8(img):
    """미리 곱한 float RGBA → 곧은 알파 uint8 RGBA"""
    a = np.clip(img[..., 3:4], 0, 1)
    rgb = np.where(a > 1e-4, img[..., :3] / np.maximum(a, 1e-4), 0)
    return (np.clip(np.concatenate([rgb, a], 2), 0, 1) * 255 + 0.5).astype(np.uint8)

def save(img, rel, size=None, q=82, alpha=True, lossless=False):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.fromarray(to8(img), 'RGBA')
    if size: im = im.resize(size, Image.LANCZOS)
    if not alpha: im = im.convert('RGB')
    im.save(path, 'WEBP', quality=q, method=6, lossless=lossless, alpha_quality=90)
    return path, os.path.getsize(path)

def sheet(frames, cols):
    """같은 크기 그림 여러 장 → 한 장 (cols 칸씩)"""
    h, w = frames[0].shape[:2]; rows = (len(frames) + cols - 1) // cols
    out = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols)
        out[r * h:(r + 1) * h, c * w:(c + 1) * w] = f
    return out

def preview(img, path, bg=(30, 30, 34)):
    """확인용: 배경 위에 얹어 png 로"""
    u = to8(img).astype(np.float32) / 255
    b = np.zeros_like(u[..., :3]); b[...] = np.array(bg) / 255
    rgb = u[..., :3] * u[..., 3:4] + b * (1 - u[..., 3:4])
    Image.fromarray((rgb * 255).astype(np.uint8)).save(path)
