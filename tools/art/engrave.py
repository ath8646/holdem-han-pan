# 판화 세트 그림 (자수정 450, 4단계): 검은 바탕에 은빛 기요셰(돌림 무늬) 선을 새긴 카드 + 붉은 인장.
#  · back.webp: 검은 바탕 + 은빛 기요셰 장미 무늬 · 물결 테 · 모서리 작은 장미
#  · lines.webp: 새긴 선 자리 (흰색 = 선). CSS 가 이 선을 따라 빛이 돌게 한다
#  · seal.webp: 붉은 인장 (이길 때 쿵 찍힌다, 투명)
#  · ring.webp: 캐릭터 테두리 — 은빛 기요셰 고리 + 작은 인장
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep

def troch(R, r, d, n=1400, turns=None):
    """돌림 곡선(하이포트로코이드) 점들"""
    k = (R - r) / r
    T = turns if turns else 2 * math.pi * r / math.gcd(int(R), int(r))
    t = np.linspace(0, T, n)
    return np.stack([(R - r) * np.cos(t) + d * np.cos(k * t), (R - r) * np.sin(t) - d * np.sin(k * t)], 1)

def stroke_pts(g, pts, K, ox, oy, sc, w, rot=0.0, close=True):
    c, s = math.cos(rot), math.sin(rot)
    q = np.stack([pts[:, 0] * c - pts[:, 1] * s, pts[:, 0] * s + pts[:, 1] * c], 1) * sc
    g.move_to((ox + q[0, 0]) * K, (oy + q[0, 1]) * K)
    for p in q[1:]: g.line_to((ox + p[0]) * K, (oy + p[1]) * K)
    if close: g.close_path()
    g.set_line_width(w * K); g.stroke()

def rosette(g, K, x, y, scale, w, copies=6, R=96, r=36, d=52):
    base = troch(R, r, d)
    m = np.abs(base).max()
    for i in range(copies):
        stroke_pts(g, base, K, x, y, scale / m, w, rot=i * (2 * math.pi / (R / math.gcd(R, r))) / copies)

def lines_mask(K, W, H):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    # 가운데 큰 장미: 세 겹 (바깥 · 가운데 · 안)
    rosette(g, K, 50, 70, 31, 0.22, copies=8, R=120, r=45, d=70)
    rosette(g, K, 50, 70, 20, 0.2, copies=6, R=96, r=36, d=52)
    rosette(g, K, 50, 70, 10.5, 0.2, copies=5, R=60, r=22, d=30)
    for rr_ in (33.5, 35.5):
        g.new_path(); g.arc(50 * K, 70 * K, rr_ * K, 0, 2 * math.pi); g.set_line_width(0.25 * K); g.stroke()
    # 테: 가는 물결 띠 (세 가닥이 꼬인다)
    def wave_band(x0, y0, x1, y1, n, amp, ph):
        L = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L, (y1 - y0) / L; nx, ny = -uy, ux
        t = np.linspace(0, L, max(60, int(L * 6)))
        off = amp * np.sin(t / L * n * 2 * math.pi + ph)
        pts = np.stack([x0 + ux * t + nx * off, y0 + uy * t + ny * off], 1)
        g.move_to(pts[0, 0] * K, pts[0, 1] * K)
        for p in pts[1:]: g.line_to(p[0] * K, p[1] * K)
        g.set_line_width(0.2 * K); g.stroke()
    for ph in (0, 2.1, 4.2):
        wave_band(11, 8.5, 89, 8.5, 22, 1.4, ph); wave_band(11, 131.5, 89, 131.5, 22, 1.4, ph)
        wave_band(8.5, 11, 8.5, 129, 32, 1.4, ph); wave_band(91.5, 11, 91.5, 129, 32, 1.4, ph)
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(4.4, 7, 0.9); rr(11.6, 4, 0.3)
    # 모서리 작은 장미
    for (x, y) in [(18.5, 19), (81.5, 19), (18.5, 121), (81.5, 121)]:
        rosette(g, K, x, y, 5.4, 0.16, copies=1, R=80, r=30, d=24)
        g.new_path(); g.arc(x * K, y * K, 6.3 * K, 0, 2 * math.pi); g.set_line_width(0.2 * K); g.stroke()
    # 위 · 아래 가운데 작은 물결 고리
    for y in (22, 118):  # 가로로 누운 물결 매듭
        t = np.linspace(0, 2 * math.pi, 300)
        for ph in (0, math.pi / 3, 2 * math.pi / 3):
            xs = 50 + 13 * np.sin(t); ys = y + 2.6 * np.sin(2 * t + ph)
            g.move_to(xs[0] * K, ys[0] * K)
            for a_, b_ in zip(xs[1:], ys[1:]): g.line_to(a_ * K, b_ * K)
            g.close_path(); g.set_line_width(0.2 * K); g.stroke()
    return pen.array()[..., 3]

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    r = np.hypot((u - 50) / 60, (v - 70) / 80)
    img[..., :3] = np.array([0.06, 0.06, 0.075]) * (1.25 - 0.55 * smoothstep(0.1, 1.1, r))[..., None] + (fbm((H, W), 40, 3, 2)[..., None] - 0.5) * 0.012
    m = lines_mask(K, W, H)
    # 은빛: 위가 밝고 아래로 갈수록 살짝 어두운 결 + 선 둘레의 아주 옅은 빛
    silver = np.array([0.86, 0.88, 0.92]) * (0.82 + 0.18 * (1 - v / 140))[..., None] * (0.9 + 0.1 * np.cos(u / 3.2 + v / 5.0))[..., None]
    halo = cv2.GaussianBlur(m, (0, 0), K * 0.6) * 0.18
    img[..., :3] = img[..., :3] + np.array([0.7, 0.75, 0.85]) * halo[..., None]
    img[..., :3] = img[..., :3] * (1 - m[..., None]) + silver * m[..., None]
    # 가운데 작은 붉은 점 (인장 빛)
    sp = Pen(W, H); g = sp.g
    gr = cairo.RadialGradient(50 * K, 70 * K, 0, 50 * K, 70 * K, 2.6 * K); gr.add_color_stop_rgba(0, 0.85, 0.15, 0.2, 1); gr.add_color_stop_rgba(0.8, 0.6, 0.05, 0.12, 1); gr.add_color_stop_rgba(1, 0.4, 0.02, 0.08, 1)
    g.arc(50 * K, 70 * K, 2.6 * K, 0, 2 * math.pi); g.set_source(gr); g.fill()
    over(img, sp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'engrave/back.webp', size=(px, int(px * 1.4)), q=90, alpha=False)
    mm = np.dstack([np.ones((H, W, 3), np.float32) * m[..., None], m]).astype(np.float32)
    save(mm, 'engrave/lines.webp', size=(px, int(px * 1.4)), q=82)
    preview(img, '/tmp/art/en_back.png')
    return p

def seal_img(S, seed=3):
    """붉은 인장: 두 겹 고리 + 돌림 무늬 + 가운데 매듭. 잉크가 고르지 않게 묻은 결"""
    pen = Pen(S, S); g = pen.g; g.set_source_rgba(1, 1, 1, 1); c = S / 2; K = S / 100
    g.arc(c, c, 46 * K, 0, 2 * math.pi); g.set_line_width(4.2 * K); g.stroke()
    g.new_path(); g.arc(c, c, 39 * K, 0, 2 * math.pi); g.set_line_width(1.4 * K); g.stroke()
    base = troch(96, 36, 52); m = np.abs(base).max()
    for i in range(5): stroke_pts(g, base, K, 50, 50, 30 / m, 1.0, rot=i * 0.25)
    # 가운데 매듭: 네 잎
    for i in range(4):
        g.save(); g.translate(c, c); g.rotate(i * math.pi / 2)
        g.move_to(0, 0); g.curve_to(-7 * K, -6 * K, -6 * K, -15 * K, 0, -16 * K); g.curve_to(6 * K, -15 * K, 7 * K, -6 * K, 0, 0); g.close_path(); g.fill(); g.restore()
    g.new_path(); g.arc(c, c, 4.5 * K, 0, 2 * math.pi); g.fill()
    m = pen.array()[..., 3]
    grain = fbm((S, S), 24, 4, seed); blot = fbm((S, S), 6, 3, seed + 1)
    ink = m * np.clip(0.55 + 0.7 * grain + 0.25 * (blot - 0.5), 0, 1)
    ink = np.where(grain < 0.32, ink * 0.25, ink)  # 잉크가 덜 묻은 자리
    col = np.array([0.72, 0.06, 0.14]) * (0.85 + 0.3 * blot[..., None])
    a = np.clip(ink, 0, 1)
    return np.dstack([np.clip(col, 0, 1) * a[..., None], a]).astype(np.float32)

def seal(S=256):
    img = seal_img(S * 2)
    p = save(img, 'engrave/seal.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/en_seal.png', bg=(245, 240, 230))
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W
    r0, r1 = 0.258, 0.352
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    img = np.dstack([np.array([0.07, 0.07, 0.085]) * m[..., None], m]).astype(np.float32)
    pen = Pen(W, W); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    for i in range(48):  # 고리를 따라 감긴 물결
        a0 = i / 48 * 2 * math.pi
        t = np.linspace(0, 2 * math.pi / 48 * 3, 40)
        rr_ = (r0 + r1) / 2 * W + np.sin(t * 48 / 3 * 1.0) * 0.03 * W
        g.move_to(c + math.cos(a0) * rr_[0], c + math.sin(a0) * rr_[0])
        for tt, rv in zip(t, rr_): g.line_to(c + math.cos(a0 + tt) * rv, c + math.sin(a0 + tt) * rv)
        g.set_line_width(0.0035 * W); g.stroke()
    for rv, w in ((r0 + 0.004, 0.006), (r1 - 0.004, 0.008)):
        g.new_path(); g.arc(c, c, rv * W, 0, 2 * math.pi); g.set_line_width(w * W); g.stroke()
    lm = pen.array()[..., 3] * m
    img[..., :3] = img[..., :3] * (1 - lm[..., None]) + np.array([0.88, 0.9, 0.94]) * lm[..., None]
    sl = seal_img(int(W * 0.2))
    sh, sw = sl.shape[:2]; x0 = int(c + math.cos(0.8) * 0.305 * W - sw / 2); y0 = int(c + math.sin(0.8) * 0.305 * W - sh / 2)
    layer = np.zeros_like(img); layer[y0:y0 + sh, x0:x0 + sw] = sl; over(img, layer)
    p = save(img, 'engrave/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/en_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'seal', 'ring']
    for w in what: print(globals()[w]())
