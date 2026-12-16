# 1단계 세트 그림 (종이학 30 · 눈꽃 60): 움직이지 않는 새 뒷면 그림.
#  · crane/back.webp: 붉은 한지(섬유 결 + 접힌 자국) 위에 흰 종이학 한 마리
#  · frost/back.webp: 성에 낀 푸른 유리(가장자리에서 자란 깃털 성에) + 가운데 큰 눈 결정
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep

def crane(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 한지: 붉은 바탕 + 섬유 결(가늘고 긴 잡음) + 얼룩
    fib = cv2.GaussianBlur(np.random.default_rng(1).random((H, W)).astype(np.float32), (0, 0), sigmaX=K * 2.2, sigmaY=K * 0.18)
    fib = (fib - fib.mean()) / (fib.std() + 1e-6)
    blot = fbm((H, W), 4, 4, 2)
    base = np.array([0.78, 0.2, 0.16]) * (0.92 + 0.1 * blot[..., None]) + fib[..., None] * 0.006 + (fbm((H, W), 60, 2, 9)[..., None] - 0.5) * 0.05
    # 접힌 자국: 대각선 · 가로 · 세로 (밝은 쪽 · 어두운 쪽)
    for (a, b, c0, s) in [(1, -100 / 140, 0, 1), (1, 100 / 140, -100, -1), (1, 0, -50, 1), (0, 1, -70, -1)]:
        d = (a * u + b * v + c0) / math.hypot(a, b)
        base = base + (np.exp(-(d / 0.35) ** 2) * 0.05 * s)[..., None] + (np.where(d > 0, 0.012, -0.012) * s)[..., None] * 0
    r = np.hypot((u - 50) / 62, (v - 70) / 82)
    img[..., :3] = base * (1.05 - 0.18 * smoothstep(0.4, 1.1, r))[..., None]
    # 종이학 (가운데): 면마다 다른 흰빛 + 접힌 선
    cp = Pen(W, H); g = cp.g
    faces = [
        ([(50, 66), (16, 38), (42, 76)], (1.0, 0.99, 0.96)), ([(50, 66), (42, 76), (32, 60)], (0.9, 0.87, 0.82)),
        ([(50, 66), (84, 34), (58, 76)], (0.93, 0.9, 0.84)), ([(50, 66), (58, 76), (68, 58)], (0.82, 0.78, 0.72)),
        ([(42, 76), (50, 66), (58, 76), (50, 92)], (0.97, 0.95, 0.9)), ([(42, 76), (50, 92), (46, 82)], (0.86, 0.83, 0.78)),
        ([(43, 78), (22, 58), (40, 82)], (0.95, 0.93, 0.88)), ([(22, 58), (15, 63), (24, 62)], (0.88, 0.85, 0.8)),
        ([(57, 78), (82, 60), (60, 82)], (0.9, 0.87, 0.82)),
    ]
    for pts, col in faces:
        g.move_to(pts[0][0] * K, pts[0][1] * K)
        for x, y in pts[1:]: g.line_to(x * K, y * K)
        g.close_path(); g.set_source_rgba(*col, 1); g.fill_preserve(); g.set_source_rgba(0.55, 0.48, 0.42, 0.55); g.set_line_width(0.28 * K); g.set_line_join(cairo.LINE_JOIN_ROUND); g.stroke()
    cm = cp.array()
    sh = cv2.GaussianBlur(cm[..., 3], (0, 0), K * 1.4); M = np.float32([[1, 0, 1.2 * K], [0, 1, 2.2 * K]]); sh = cv2.warpAffine(sh, M, (W, H))
    img[..., :3] *= (1 - 0.4 * sh)[..., None]
    over(img, cm)
    # 테: 흰 실선 + 금빛 낙관(오른쪽 아래)
    tp = Pen(W, H); g = tp.g
    def rr(inset, rad, w, col):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_source_rgba(*col); g.set_line_width(w * K); g.stroke()
    rr(6, 6, 0.9, (1, 0.97, 0.92, 0.85)); rr(8.4, 4.4, 0.35, (1, 0.97, 0.92, 0.55))
    g.new_path(); g.rectangle(80 * K, 120 * K, 8 * K, 8 * K); g.set_source_rgba(0.98, 0.93, 0.85, 0.9); g.set_line_width(0.6 * K); g.stroke()
    g.move_to(82 * K, 122.5 * K); g.line_to(86 * K, 122.5 * K); g.move_to(84 * K, 121.5 * K); g.line_to(84 * K, 126.5 * K); g.move_to(82 * K, 125.5 * K); g.line_to(86 * K, 125.5 * K); g.stroke()
    over(img, tp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'crane/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/cr_back.png')
    return p

def frost(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    t = np.clip((u * 0.4 + v * 0.6) / 120, 0, 1)
    base = np.array([0.1, 0.37, 0.59]) * (1 - t[..., None]) + np.array([0.33, 0.7, 0.88]) * t[..., None]
    base = base + (fbm((H, W), 6, 4, 3)[..., None] - 0.5) * 0.06
    img[..., :3] = base
    # 깃털 성에: 가장자리에서 안으로 자라는 가지
    rng = np.random.default_rng(4); fp = Pen(W, H); g = fp.g
    def branch(x, y, ang, L, w, depth):
        if depth == 0 or L < 0.8: return
        x2, y2 = x + math.cos(ang) * L, y + math.sin(ang) * L
        g.move_to(x * K, y * K); g.line_to(x2 * K, y2 * K); g.set_line_width(w * K); g.set_source_rgba(1, 1, 1, 0.5 + 0.1 * depth); g.stroke()
        n = 3
        for i in range(1, n + 1):
            f = i / (n + 1); bx, by = x + math.cos(ang) * L * f, y + math.sin(ang) * L * f
            for s in (-1, 1): branch(bx, by, ang + s * rng.uniform(0.7, 1.05), L * 0.38 * (1 - f * 0.5), w * 0.6, depth - 1)
        branch(x2, y2, ang + rng.uniform(-0.3, 0.3), L * 0.6, w * 0.8, depth - 1)
    for i in range(26):
        side = i % 4
        if side == 0: x, y, ang = rng.uniform(5, 95), 4.5, math.pi / 2
        elif side == 1: x, y, ang = rng.uniform(5, 95), 135.5, -math.pi / 2
        elif side == 2: x, y, ang = 4.5, rng.uniform(5, 135), 0
        else: x, y, ang = 95.5, rng.uniform(5, 135), math.pi
        branch(x, y, ang + rng.uniform(-0.5, 0.5), rng.uniform(8, 16), 0.35, 4)
    fr = fp.array()
    add(img, blur(fr, K * 0.6), 0.5); over(img, fr)
    # 가운데 큰 눈 결정 (여섯 갈래, 가지 끝이 갈라진다) + 빛
    sp = Pen(W, H); g = sp.g; g.set_source_rgba(1, 1, 1, 1); g.set_line_cap(cairo.LINE_CAP_ROUND)
    cx, cy = 50, 70
    for i in range(6):
        a = i * math.pi / 3 - math.pi / 2; ca, sa = math.cos(a), math.sin(a)
        def P(d, o): return ((cx + ca * d - sa * o) * K, (cy + sa * d + ca * o) * K)
        g.move_to(*P(0, 0)); g.line_to(*P(30, 0)); g.set_line_width(1.6 * K); g.stroke()
        for d, L in ((10, 8), (17, 7), (23, 5)):
            for s in (-1, 1): g.move_to(*P(d, 0)); g.line_to(*P(d + L * 0.7, s * L)); g.set_line_width(1.0 * K); g.stroke()
        g.move_to(*P(30, 0)); g.line_to(*P(32.5, -1.8)); g.line_to(*P(35, 0)); g.line_to(*P(32.5, 1.8)); g.close_path(); g.fill()
    g.new_path()
    for i in range(6):
        a = i * math.pi / 3 - math.pi / 2 + math.pi / 6; x, y = (cx + math.cos(a) * 6.5) * K, (cy + math.sin(a) * 6.5) * K
        (g.move_to if i == 0 else g.line_to)(x, y)
    g.close_path(); g.set_line_width(0.8 * K); g.stroke()
    sm = sp.array()
    add(img, blur(sm, K * 1.6), 0.9); add(img, blur(sm, K * 4), 0.5); over(img, sm)
    # 반짝임 몇 개
    gp = Pen(W, H); g = gp.g
    for (x, y, L) in [(30, 40, 3), (70, 98, 2.6), (78, 34, 2.2), (22, 104, 2)]:
        for a in (0, math.pi / 2):
            g.move_to((x - math.cos(a) * L) * K, (y - math.sin(a) * L) * K); g.line_to((x + math.cos(a) * L) * K, (y + math.sin(a) * L) * K)
        g.set_source_rgba(1, 1, 1, 0.9); g.set_line_width(0.4 * K); g.stroke()
    over(img, gp.array())
    tp = Pen(W, H); g = tp.g
    x0, y0, x1, y1 = 5.5 * K, 5.5 * K, W - 5.5 * K, H - 5.5 * K; rk = 7 * K
    g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi); g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    g.set_source_rgba(1, 1, 1, 0.6); g.set_line_width(1.2 * K); g.stroke()
    over(img, tp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'frost/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/fr_back.png')
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['crane', 'frost']
    for w in what: print(globals()[w]())
