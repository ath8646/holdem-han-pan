# 반딧불 세트 그림 (자수정 120, 2단계): 달빛 비치는 밤 숲, 풀숲 위로 반딧불이 깜빡인다.
#  · back.webp: 밤하늘 + 달무리 + 겹겹이 선 나무 그림자 + 풀숲 + 반딧불 몇 마리 + 테
#  · ring.webp: 캐릭터 테두리 — 밤빛 고리에 풀잎과 반딧불
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep

GLOW = np.array([0.78, 1.0, 0.45])

def trees(g, K, base_y, n, hmin, hmax, wmul, col, seed):
    rng = np.random.default_rng(seed)
    xs = np.linspace(-6, 106, n) + rng.uniform(-4, 4, n)
    g.set_source_rgba(*col)
    for x in xs:
        h = rng.uniform(hmin, hmax); w = h * wmul * rng.uniform(0.8, 1.2)
        # 뾰족한 침엽수: 층층이 넓어지는 삼각형
        layers = 4
        for i in range(layers):
            t0 = i / layers; t1 = (i + 1.3) / layers
            yt = base_y - h * (1 - t0); yb = base_y - h * (1 - min(1, t1))
            ww = w * (0.35 + 0.65 * min(1, t1))
            g.move_to(x * K, yt * K); g.line_to((x + ww / 2) * K, yb * K); g.line_to((x - ww / 2) * K, yb * K); g.close_path()
        g.fill()
        g.rectangle((x - 0.6) * K, (base_y - 2) * K, 1.2 * K, 4 * K); g.fill()
    g.rectangle(-5 * K, base_y * K, 120 * K, 60 * K); g.fill()

def fly(img, K, x, y, r, a=1.0):
    H, W = img.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d2 = ((xx / K - x) ** 2 + (yy / K - y) ** 2)
    img[..., :3] += GLOW * (np.exp(-d2 / (r * r * 0.18)) * 1.2 + np.exp(-d2 / (r * r * 2.6)) * 0.35)[..., None] * a

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 밤하늘: 위가 짙은 남색, 아래로 청록빛 + 달무리
    t = np.clip(v / 140, 0, 1)
    sky = np.array([0.03, 0.05, 0.12]) * (1 - t[..., None]) + np.array([0.05, 0.16, 0.18]) * t[..., None]
    moon = np.exp(-((np.hypot(u - 70, v - 26)) / 6) ** 4); halo = np.exp(-np.hypot(u - 70, v - 26) / 16)
    sky = sky + np.array([0.9, 0.95, 0.8]) * moon[..., None] * 0.85 + np.array([0.25, 0.32, 0.3]) * halo[..., None] * 0.6
    rng = np.random.default_rng(3)
    for i in range(60):
        sx, sy = rng.uniform(4, 96), rng.uniform(4, 60); e = np.exp(-(((u - sx) ** 2 + (v - sy) ** 2) / (0.1 ** 2 + rng.uniform(0, 0.04))))
        sky = sky + e[..., None] * 0.7
    img[..., :3] = sky
    # 나무 그림자 세 겹 (멀수록 옅고 푸르다)
    for (base, hmin, hmax, wm, col, seed, n) in [(96, 30, 46, 0.42, (0.06, 0.14, 0.16, 1), 1, 9), (108, 34, 56, 0.4, (0.03, 0.08, 0.09, 1), 2, 8), (122, 40, 70, 0.42, (0.01, 0.03, 0.04, 1), 3, 6)]:
        tp = Pen(W, H); trees(tp.g, K, base, n, hmin, hmax, wm, col, seed)
        over(img, tp.array())
    # 풀숲 (아래)
    gp = Pen(W, H); g = gp.g; rng = np.random.default_rng(8)
    for i in range(160):
        x = rng.uniform(0, 100); h = rng.uniform(5, 14); lean = rng.uniform(-3, 3)
        g.move_to((x - 0.6) * K, 136 * K); g.curve_to((x + lean * 0.3) * K, (136 - h * 0.5) * K, (x + lean) * K, (136 - h * 0.8) * K, (x + lean * 1.4) * K, (136 - h) * K); g.line_to((x + 0.6) * K, 136 * K); g.close_path()
        c = rng.uniform(0.02, 0.07); g.set_source_rgba(c * 0.6, c * 1.6, c * 1.4, 1); g.fill()
    over(img, gp.array())
    # 반딧불 (그림에 박힌 것)
    for (x, y, r, a) in [(28, 100, 2.4, 1), (44, 92, 1.8, 0.8), (66, 104, 2.2, 1), (80, 88, 1.5, 0.7), (18, 82, 1.4, 0.6), (56, 76, 1.6, 0.7), (36, 118, 1.8, 0.9), (74, 120, 1.4, 0.7)]:
        fly(img, K, x, y, r, a)
    # 테: 가는 청록빛 테 + 모서리 잎
    tp = Pen(W, H); g = tp.g
    def rr(inset, rad, w, col):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_source_rgba(*col); g.set_line_width(w * K); g.stroke()
    rr(4.6, 7, 1.2, (0.49, 1.0, 0.83, 0.75)); rr(7.6, 4.5, 0.4, (0.49, 1.0, 0.83, 0.35))
    fr = tp.array(); add(img, blur(fr, K * 0.9), 0.7); over(img, fr)
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'firefly/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/ff_back.png')
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W; th = np.arctan2(yy - c, xx - c)
    r0, r1 = 0.258, 0.35
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    t = np.clip((r - r0) / (r1 - r0), 0, 1)
    col = np.array([0.04, 0.1, 0.14]) * (1 - t[..., None]) + np.array([0.06, 0.2, 0.2]) * t[..., None]
    img = np.dstack([col * m[..., None], m]).astype(np.float32)
    gp = Pen(W, W); g = gp.g; rng = np.random.default_rng(5)
    for i in range(70):  # 고리 바깥쪽으로 돋은 풀잎
        a = rng.uniform(0, 2 * math.pi); L = rng.uniform(0.03, 0.06) * W; lean = rng.uniform(-0.3, 0.3)
        x0, y0 = c + math.cos(a) * r1 * W * 0.97, c + math.sin(a) * r1 * W * 0.97
        x1, y1 = c + math.cos(a + lean * 0.1) * (r1 * W + L), c + math.sin(a + lean * 0.1) * (r1 * W + L)
        nx, ny = -math.sin(a) * 0.006 * W, math.cos(a) * 0.006 * W
        g.move_to(x0 - nx, y0 - ny); g.line_to(x1, y1); g.line_to(x0 + nx, y0 + ny); g.close_path(); g.set_source_rgba(0.1, 0.35, 0.25, 1); g.fill()
    over(img, gp.array())
    for (a, rr) in [(0.4, 0.3), (2.0, 0.32), (3.7, 0.29), (5.1, 0.31)]:
        fly(img, K, (c + math.cos(a) * rr * W) / K, (c + math.sin(a) * rr * W) / K, 2.4, 1)
    img[..., 3] = np.clip(np.maximum(img[..., 3], np.clip(img[..., :3].max(-1) * 0.9, 0, 1)), 0, 1)
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'firefly/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/ff_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'ring']
    for w in what: print(globals()[w]())
