# 번개 세트 그림 (자수정 200, 3단계): 먹구름 속에서 번개가 친다.
#  · back.webp: 먹구름 (안쪽에서 번쩍인 자국) + 가운데 금빛 번개 문장 + 테
#  · fork.webp: 갈라지는 번개 한 줄기 (투명) — CSS 가 가끔 번쩍 켠다
#  · ring.webp: 캐릭터 테두리 — 먹구름 고리 + 작은 번개
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep, emboss

YEL = np.array([1.0, 0.85, 0.24]); NAVY = np.array([0.07, 0.09, 0.17])

def clouds(H, W, K, seed=3):
    n = fbm((H, W), 4, 6, seed); m = fbm((H, W), 9, 4, seed + 1)
    puff = smoothstep(0.35, 0.8, n)
    col = NAVY * (0.7 + 0.6 * puff[..., None]) + np.array([0.18, 0.2, 0.32]) * (puff * m)[..., None] * 0.9
    rim = np.clip(n - 0.62, 0, 1) * 2.2  # 구름 가장자리 은빛
    col = col + np.array([0.5, 0.55, 0.7]) * rim[..., None] * 0.35
    return col

def bolt_path(x0, y0, x1, y1, rough, depth, rng):
    """중간점 흔들기로 갈라지는 번개 점들"""
    pts = [(x0, y0), (x1, y1)]
    for d in range(depth):
        out = [pts[0]]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            mx, my = (ax + bx) / 2, (ay + by) / 2; L = math.hypot(bx - ax, by - ay); nx, ny = -(by - ay) / (L + 1e-6), (bx - ax) / (L + 1e-6)
            off = rng.normal(0, rough * L)
            out += [(mx + nx * off, my + ny * off), (bx, by)]
        pts = out
    return pts

def draw_bolt(g, pts, K, w):
    g.move_to(pts[0][0] * K, pts[0][1] * K)
    for x, y in pts[1:]: g.line_to(x * K, y * K)
    g.set_line_width(w * K); g.set_line_join(cairo.LINE_JOIN_ROUND); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()

def fork_img(K, W, H, seed=7):
    rng = np.random.default_rng(seed)
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    main = bolt_path(62, 6, 38, 134, 0.18, 6, rng)
    draw_bolt(g, main, K, 1.1)
    for i in (12, 22, 34, 44):  # 가지
        x, y = main[i]; ang = rng.uniform(-1.2, 1.2) + (0.6 if i % 2 else -0.6)
        L = rng.uniform(14, 26); br = bolt_path(x, y, x + math.sin(ang) * L, y + math.cos(ang) * L * 0.8, 0.22, 4, rng)
        draw_bolt(g, br, K, 0.55)
    core = pen.array()[..., 3]
    glow1 = cv2.GaussianBlur(core, (0, 0), K * 1.2); glow2 = cv2.GaussianBlur(core, (0, 0), K * 4)
    col = np.dstack([np.ones_like(core)] * 3) * core[..., None] + np.array([1.0, 0.92, 0.55]) * glow1[..., None] * 1.4 + np.array([0.6, 0.7, 1.0]) * glow2[..., None] * 1.1
    a = np.clip(np.maximum(core, np.maximum(glow1 * 1.3, glow2 * 0.9)), 0, 1)
    col = np.clip(col, 0, 1)
    return np.dstack([np.minimum(col, a[..., None]), a]).astype(np.float32)

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    img[..., :3] = clouds(H, W, K)
    # 구름 속 번쩍인 자국 (가운데 위)
    lit = np.exp(-(((u - 56) / 26) ** 2 + ((v - 40) / 20) ** 2)) * fbm((H, W), 6, 3, 9)
    img[..., :3] += np.array([0.55, 0.6, 0.85]) * lit[..., None] * 0.45
    # 멀리 친 가는 번개 둘
    fp = Pen(W, H); g = fp.g; g.set_source_rgba(1, 1, 1, 1); rng = np.random.default_rng(2)
    for (x0, y0, x1, y1) in [(18, 12, 26, 56), (86, 70, 78, 118)]:
        draw_bolt(g, bolt_path(x0, y0, x1, y1, 0.2, 5, rng), K, 0.35)
    far = fp.array()[..., 3]
    img[..., :3] += np.array([0.8, 0.85, 1.0]) * (far + cv2.GaussianBlur(far, (0, 0), K * 1.5) * 0.8)[..., None] * 0.55
    # 가운데 문장: 둥근 판 + 금빛 번개
    mp = Pen(W, H); g = mp.g; g.set_source_rgba(1, 1, 1, 1)
    g.arc(50 * K, 70 * K, 21 * K, 0, 2 * math.pi); g.set_line_width(1.8 * K); g.stroke()
    g.new_path(); g.arc(50 * K, 70 * K, 17.6 * K, 0, 2 * math.pi); g.set_line_width(0.5 * K); g.stroke()
    bolt = [(55, 50), (41, 72), (50, 72), (44, 91), (60, 66), (51, 66), (58, 50)]
    g.new_path(); g.move_to(bolt[0][0] * K, bolt[0][1] * K)
    for x, y in bolt[1:]: g.line_to(x * K, y * K)
    g.close_path(); g.fill()
    m = mp.array()[..., 3]
    disc = np.exp(-((np.hypot(u - 50, v - 70)) / 19) ** 6)[..., None]
    img[..., :3] = img[..., :3] * (1 - 0.55 * disc)
    glo = cv2.GaussianBlur(m, (0, 0), K * 2.2)
    img[..., :3] += YEL * glo[..., None] * 0.7
    gold = emboss(m, K, base=(1.0, 0.82, 0.24), hi=(1.0, 1.0, 0.85), shade=(0.55, 0.38, 0.05))
    over(img, gold)
    # 테
    tp = Pen(W, H); g = tp.g; g.set_source_rgba(1, 1, 1, 1)
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(4.4, 7, 1.4); rr(7.4, 4.5, 0.4)
    tm = tp.array()[..., 3]
    over(img, emboss(tm, K, base=(1.0, 0.82, 0.24), hi=(1.0, 1.0, 0.85), shade=(0.55, 0.38, 0.05)))
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'bolt/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    f = fork_img(K, W, H)
    save(f, 'bolt/fork.webp', size=(px, int(px * 1.4)), q=84)
    preview(img, '/tmp/art/bo_back.png'); preview(f, '/tmp/art/bo_fork.png', bg=(20, 24, 40))
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W
    r0, r1 = 0.258, 0.352
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    col = clouds(W, W, K, seed=5)
    img = np.dstack([col * m[..., None], m]).astype(np.float32)
    tp = Pen(W, W); g = tp.g; g.set_source_rgba(1, 1, 1, 1)
    for rv, w in ((r0 + 0.004, 0.008), (r1 - 0.004, 0.01)):
        g.new_path(); g.arc(c, c, rv * W, 0, 2 * math.pi); g.set_line_width(w * W); g.stroke()
    over(img, emboss(tp.array()[..., 3], K, base=(1.0, 0.82, 0.24), hi=(1.0, 1.0, 0.85), shade=(0.55, 0.38, 0.05)))
    # 고리를 따라 가는 번개 셋
    fp = Pen(W, W); g = fp.g; g.set_source_rgba(1, 1, 1, 1); rng = np.random.default_rng(4)
    for a0 in (0.3, 2.4, 4.5):
        pts = [(c / K + math.cos(a0 + t) * 30.5, c / K + math.sin(a0 + t) * 30.5) for t in np.linspace(0, 0.9, 2)]
        draw_bolt(g, bolt_path(pts[0][0], pts[0][1], pts[1][0], pts[1][1], 0.25, 4, rng), K, 0.5)
    fm = fp.array()[..., 3]
    add(img, np.dstack([np.array([1.0, 0.95, 0.7]) * (fm + cv2.GaussianBlur(fm, (0, 0), K))[..., None], fm]).astype(np.float32), 0.9)
    img[..., 3] = np.clip(np.maximum(img[..., 3], fm), 0, 1)
    p = save(img, 'bolt/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/bo_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'ring']
    for w in what: print(globals()[w]())
