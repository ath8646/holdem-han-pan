# 체리 세트 그림 (자수정 90, 2단계): 빨강·하양 체크 천 위 병뚜껑 배지에 반짝이는 체리 한 쌍, 탄산 거품.
#  · back.webp: 체크 천(천 결) + 병뚜껑 배지 + 체리 한 쌍 + 테
#  · cherry.webp: 체리 한 쌍 (투명, 효과 · 테두리용)
#  · one.webp: 체리 한 알 (투명, 굴러가는 효과용)
#  · ring.webp: 캐릭터 테두리 — 빨강·하양 사탕 줄무늬 고리
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep, emboss

RED = np.array([0.88, 0.13, 0.23])

def berry(g, x, y, r):
    """윤기 나는 체리 한 알 (cairo 그라데이션)"""
    gr = cairo.RadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05)
    gr.add_color_stop_rgba(0, 1, 0.55, 0.6, 1); gr.add_color_stop_rgba(0.25, 0.95, 0.12, 0.2, 1); gr.add_color_stop_rgba(0.75, 0.62, 0.02, 0.1, 1); gr.add_color_stop_rgba(1, 0.32, 0.0, 0.05, 1)
    g.new_path(); g.move_to(x, y - r * 0.82); g.curve_to(x + r * 0.35, y - r * 1.05, x + r * 1.05, y - r * 0.8, x + r * 1.0, y); g.curve_to(x + r * 0.95, y + r * 0.85, x - r * 0.95, y + r * 0.85, x - r * 1.0, y); g.curve_to(x - r * 1.05, y - r * 0.8, x - r * 0.35, y - r * 1.05, x, y - r * 0.82); g.close_path()
    g.set_source(gr); g.fill()
    # 반사광
    g.save(); g.translate(x - r * 0.38, y - r * 0.38); g.rotate(-0.6); g.scale(1, 0.55)
    hg = cairo.RadialGradient(0, 0, 0, 0, 0, r * 0.34); hg.add_color_stop_rgba(0, 1, 1, 1, 0.95); hg.add_color_stop_rgba(1, 1, 1, 1, 0)
    g.arc(0, 0, r * 0.34, 0, 2 * math.pi); g.set_source(hg); g.fill(); g.restore()
    g.new_path(); g.arc(x + r * 0.45, y + r * 0.35, r * 0.08, 0, 2 * math.pi); g.set_source_rgba(1, 0.8, 0.8, 0.6); g.fill()
    g.new_path(); g.arc(x, y - r * 0.74, r * 0.1, 0, 2 * math.pi); g.set_source_rgba(0.3, 0.02, 0.04, 0.9); g.fill()

def pair(g, cx, cy, s):
    """체리 한 쌍: 꼭지가 위에서 만나고 잎 한 장"""
    top = (cx + 2 * s, cy - 26 * s)
    for (bx, by) in ((cx - 9 * s, cy + 6 * s), (cx + 10 * s, cy + 9 * s)):
        g.new_path(); g.move_to(bx, by - 8 * s); g.curve_to(bx + (top[0] - bx) * 0.2, by - 18 * s, top[0] - (top[0] - bx) * 0.3, top[1] + 6 * s, top[0], top[1])
        g.set_source_rgba(0.24, 0.45, 0.16, 1); g.set_line_width(1.8 * s); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()
    # 잎
    g.save(); g.translate(top[0], top[1]); g.rotate(-0.35)
    g.move_to(0, 0); g.curve_to(5 * s, -6 * s, 15 * s, -6 * s, 20 * s, -1 * s); g.curve_to(14 * s, 4 * s, 5 * s, 4 * s, 0, 0); g.close_path()
    lg = cairo.LinearGradient(0, -5 * s, 0, 4 * s); lg.add_color_stop_rgba(0, 0.45, 0.78, 0.32, 1); lg.add_color_stop_rgba(1, 0.18, 0.5, 0.2, 1); g.set_source(lg); g.fill()
    g.move_to(1 * s, 0); g.line_to(18 * s, -1 * s); g.set_source_rgba(0.75, 0.95, 0.6, 0.6); g.set_line_width(0.5 * s); g.stroke(); g.restore()
    berry(g, cx - 9 * s, cy + 6 * s, 9.5 * s); berry(g, cx + 10 * s, cy + 9 * s, 9.5 * s)

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 체크 천: 가로 · 세로 띠가 겹친 곳이 진하다 + 천 결
    cell = 8.0
    bx = (np.floor(u / cell) % 2 == 0).astype(np.float32); by = (np.floor(v / cell) % 2 == 0).astype(np.float32)
    weave = 0.5 + 0.5 * np.sin(u * 7.5) * np.sin(v * 7.5)
    red = (bx + by) / 2 * 0.55
    base = np.array([0.99, 0.97, 0.96]) * (1 - red[..., None]) + RED * red[..., None]
    base = base * (0.94 + 0.06 * weave[..., None]) * (0.96 + 0.06 * fbm((H, W), 20, 3, 4)[..., None])
    r = np.hypot((u - 50) / 62, (v - 70) / 82)
    img[..., :3] = base * (1 - 0.18 * smoothstep(0.5, 1.15, r))[..., None]
    # 병뚜껑 배지 (톱니 가장자리) + 그림자
    bp = Pen(W, H); g = bp.g
    n = 24; R1, R2 = 26.5, 24.5
    for i in range(n * 2):
        a = i / (n * 2) * 2 * math.pi; rr = R1 if i % 2 == 0 else R2
        (g.move_to if i == 0 else g.line_to)((50 + math.cos(a) * rr) * K, (70 + math.sin(a) * rr) * K)
    g.close_path(); g.set_source_rgba(1, 1, 1, 1); g.fill()
    cap = bp.array()[..., 3]
    sh = cv2.GaussianBlur(cap, (0, 0), K * 1.2); M = np.float32([[1, 0, 0.6 * K], [0, 1, 1.4 * K]]); sh = cv2.warpAffine(sh, M, (W, H))
    img[..., :3] *= (1 - 0.35 * sh)[..., None]
    capc = emboss(cap, K * 1.2, base=(0.92, 0.12, 0.2), hi=(1.0, 0.8, 0.82), shade=(0.45, 0.02, 0.08))
    over(img, capc)
    ip = Pen(W, H); g = ip.g
    gr = cairo.RadialGradient(46 * K, 64 * K, 2 * K, 50 * K, 70 * K, 21 * K); gr.add_color_stop_rgba(0, 1, 1, 1, 1); gr.add_color_stop_rgba(1, 0.93, 0.9, 0.9, 1)
    g.arc(50 * K, 70 * K, 21 * K, 0, 2 * math.pi); g.set_source(gr); g.fill()
    g.arc(50 * K, 70 * K, 19.2 * K, 0, 2 * math.pi); g.set_source_rgba(0.88, 0.13, 0.23, 1); g.set_line_width(0.6 * K); g.set_dash([1.2 * K, 1.4 * K]); g.stroke(); g.set_dash([])
    pair(g, 50 * K, 72 * K, 0.98 * K)
    over(img, ip.array())
    # 탄산 거품 몇 알 (그림에 박힌 것)
    rng = np.random.default_rng(6); fp = Pen(W, H); g = fp.g
    for i in range(26):
        x, y = rng.uniform(10, 90), rng.uniform(10, 130)
        if math.hypot(x - 50, y - 70) < 30: continue
        rr = rng.uniform(0.6, 1.8) * K
        g.new_path(); g.arc(x * K, y * K, rr, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 0.22); g.fill_preserve(); g.set_source_rgba(1, 1, 1, 0.8); g.set_line_width(0.18 * K); g.stroke()
        g.new_path(); g.arc(x * K - rr * 0.35, y * K - rr * 0.35, rr * 0.25, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 0.9); g.fill()
    over(img, fp.array())
    # 테: 빨강 두 줄 + 하양 한 줄
    tp = Pen(W, H); g = tp.g
    def rr_(inset, rad, w, col):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_source_rgba(*col); g.set_line_width(w * K); g.stroke()
    rr_(4.6, 7, 2.6, (0.62, 0.06, 0.16, 1)); rr_(4.6, 7, 0.9, (1, 1, 1, 0.9)); rr_(8.2, 4.5, 0.7, (0.88, 0.13, 0.23, 1))
    over(img, tp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'cherry/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/ch2_back.png')
    return p

def cherry(S=160):
    W = S * 2; K = W / 60
    pen = Pen(W, W); g = pen.g; pair(g, W * 0.48, W * 0.6, K)
    img = pen.array()
    p = save(img, 'cherry/cherry.webp', size=(S, S), q=88)
    pen = Pen(W // 2, W // 2); g = pen.g; berry(g, W / 4, W / 4 + W * 0.02, W * 0.2)
    g.new_path(); g.move_to(W / 4, W / 4 - W * 0.14); g.curve_to(W / 4 + W * 0.02, W / 4 - W * 0.2, W / 4 + W * 0.06, W / 4 - W * 0.22, W / 4 + W * 0.09, W / 4 - W * 0.24); g.set_source_rgba(0.24, 0.45, 0.16, 1); g.set_line_width(W * 0.018); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()
    save(pen.array(), 'cherry/one.webp', size=(S // 2, S // 2), q=88)
    preview(img, '/tmp/art/ch2_cherry.png', bg=(30, 110, 70))
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W; th = np.arctan2(yy - c, xx - c)
    r0, r1 = 0.258, 0.35
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    stripe = (0.5 + 0.5 * np.sign(np.sin(th * 12 + (r - r0) * 60)))  # 비스듬한 줄무늬
    col = np.array([1, 1, 1]) * (1 - stripe[..., None]) + RED * stripe[..., None]
    t = np.clip((r - r0) / (r1 - r0), 0, 1)
    shade = 0.75 + 0.35 * np.sin(t * math.pi)  # 둥근 막대처럼
    col = col * shade[..., None] + np.clip(np.sin(t * math.pi) - 0.85, 0, 1)[..., None] * 2.5
    img = np.dstack([np.clip(col, 0, 1) * m[..., None], m]).astype(np.float32)
    p = save(img, 'cherry/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/ch2_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'cherry', 'ring']
    for w in what: print(globals()[w]())
