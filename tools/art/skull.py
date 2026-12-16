# 수정 해골 세트 그림: 면을 깎은 투명 크리스털 해골 (분홍·보라·파랑, 무지갯빛 테, 면을 따라 반짝임)
#  · skull.webp: 해골만 (투명 바탕) — 이길 때 크게 나타났다가 면을 따라 부서진다 (면 목록은 skull_tris.json → kits/skull.js)
#  · back.webp: 카드 뒷면 (짙은 보랏빛 바탕 + 해골 + 은빛 테)
import sys, math, json
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

rng = np.random.default_rng(12)
def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# 해골 윤곽 (해골 좌표: 가로 0~100, 세로 0~120, 가운데 50)
HALF = [(50, 4), (62, 5.5), (73, 10), (81, 18), (86, 29), (88, 41), (87, 52), (84, 60), (81, 66), (79, 72), (76, 79), (71, 83), (68, 90),
        (66, 99), (62, 107), (57, 111), (50, 112)]
def outline():
    right = HALF; left = [(100 - x, y) for x, y in reversed(HALF[1:-1])]
    return right + [(50, 112)] + left[:]
EYE = [(31, 52), (37, 46.5), (45, 48), (47.5, 56), (44, 63.5), (36, 64), (31.5, 59)]
NOSE = [(50, 66), (54, 77), (50, 80.5), (46, 77)]
TEETH_Y = (88, 100)

def inside(poly, pts):
    c = np.array(poly, np.float32).reshape(-1, 1, 2)
    return np.array([cv2.pointPolygonTest(c, (float(x), float(y)), False) >= 0 for x, y in pts])

def facets():
    ol = outline()
    pts = []
    # 윤곽 · 눈 · 코 가장자리 점
    for poly, step in ((ol, 1), (EYE, 1), ([(100 - x, y) for x, y in EYE], 1), (NOSE, 1)):
        for i in range(len(poly)):
            a = np.array(poly[i]); b = np.array(poly[(i + 1) % len(poly)])
            for t in np.linspace(0, 1, 2, endpoint=False): pts.append(tuple(a + (b - a) * t))
    # 속 점 (가운데 결이 보이게 좌우 대칭으로 조금 흔든다)
    while len(pts) < 150:
        x, y = rng.uniform(14, 86), rng.uniform(6, 110)
        if inside(ol, [(x, y)])[0]:
            pts.append((x, y)); pts.append((100 - x + rng.uniform(-2, 2), y + rng.uniform(-2, 2)))
    sub = cv2.Subdiv2D((0, 0, 101, 121))
    for p in pts: sub.insert((float(min(100.5, max(0.1, p[0]))), float(min(120.5, max(0.1, p[1])))))
    tris = []
    for t in sub.getTriangleList():
        tri = [(t[0], t[1]), (t[2], t[3]), (t[4], t[5])]
        c = (sum(p[0] for p in tri) / 3, sum(p[1] for p in tri) / 3)
        if inside(ol, [c])[0]: tris.append(tri)
    return tris

PAL = [(1.0, 0.62, 0.86), (0.72, 0.5, 1.0), (0.45, 0.72, 1.0), (0.98, 0.78, 0.95), (0.6, 0.86, 1.0)]
def skull_img(S):
    """S: 해골 좌표 1 당 px. 돌려주는 값: RGBA (미리 곱함), 면 목록"""
    W, H = int(100 * S), int(120 * S)
    tris = facets()
    pen = Pen(W, H); g = pen.g
    eyes = [EYE, [(100 - x, y) for x, y in EYE]]
    for tri in tris:
        c = np.mean(np.array(tri), 0)
        dark = any(inside(e, [tuple(c)])[0] for e in eyes) or inside(NOSE, [tuple(c)])[0]
        col = PAL[rng.integers(len(PAL))]
        lit = 0.55 + 0.45 * rng.random() - 0.25 * (c[1] / 120) + 0.25 * (1 - abs(c[0] - 38) / 60)
        if dark: col = (0.18, 0.08, 0.32); lit = 0.6 + 0.3 * rng.random()
        g.move_to(tri[0][0] * S, tri[0][1] * S); g.line_to(tri[1][0] * S, tri[1][1] * S); g.line_to(tri[2][0] * S, tri[2][1] * S); g.close_path()
        p0 = np.array(tri[rng.integers(3)]) * S; p1 = c * S
        gr = cairo.LinearGradient(p0[0], p0[1], p1[0] + (p1[0] - p0[0]), p1[1] + (p1[1] - p0[1]))
        a0 = 0.92 if dark else 0.62 + 0.25 * rng.random()
        gr.add_color_stop_rgba(0, min(1, col[0] * lit + 0.25), min(1, col[1] * lit + 0.25), min(1, col[2] * lit + 0.25), a0)
        gr.add_color_stop_rgba(1, col[0] * lit * 0.7, col[1] * lit * 0.7, col[2] * lit * 0.75, a0 * 0.8)
        g.set_source(gr); g.fill_preserve()
        g.set_source_rgba(1, 1, 1, 0.42 if not dark else 0.18); g.set_line_width(S * 0.32); g.set_line_join(cairo.LINE_JOIN_ROUND); g.stroke()
    img = pen.array()
    # 이빨: 위아래 두 줄의 작은 면
    tp = Pen(W, H); g = tp.g
    for row, (y0, y1) in enumerate(((88, 95), (95.5, 101))):
        for i in range(7):
            x0 = 32 + i * 5.2 + (2.6 if row else 0) * 0
            if x0 + 4.6 > 69: continue
            g.rectangle((x0 + 0.4) * S, y0 * S, 4.4 * S, (y1 - y0) * S)
            gr = cairo.LinearGradient(0, y0 * S, 0, y1 * S); gr.add_color_stop_rgba(0, 1, 0.94, 1, 0.85); gr.add_color_stop_rgba(1, 0.75, 0.62, 1, 0.7)
            g.set_source(gr); g.fill_preserve(); g.set_source_rgba(0.3, 0.1, 0.5, 0.7); g.set_line_width(S * 0.3); g.stroke()
    over(img, tp.array())
    # 무지갯빛 테: 윤곽을 따라 색이 돈다
    ol = outline(); rp = Pen(W, H); g = rp.g; n = len(ol)
    for i in range(n):
        a = ol[i]; b = ol[(i + 1) % n]; h = i / n
        r_, g_, b_ = [0.5 + 0.5 * math.cos(2 * math.pi * (h + k)) for k in (0, 0.33, 0.66)]
        g.move_to(a[0] * S, a[1] * S); g.line_to(b[0] * S, b[1] * S)
        g.set_source_rgba(0.55 + 0.45 * r_, 0.55 + 0.45 * g_, 0.6 + 0.4 * b_, 1); g.set_line_width(S * 1.1); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()
    rim = rp.array()
    add(img, blur(rim, S * 1.6), 0.8); over(img, blur(rim, S * 0.25))
    # 눈 속 빛 (깊은 곳에서 은은하게)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / S
    for ex in (39, 61):
        e = np.exp(-(((xx - ex) / 4.5) ** 2 + ((yy - 55.5) / 5.2) ** 2))
        img[..., :3] += e[..., None] * np.array([0.65, 0.35, 1.0]) * 0.35
    # 반짝임: 면 꼭짓점 몇 군데에 네 갈래 별
    sp = Pen(W, H); g = sp.g
    for (x, y, r) in [(34, 22, 4.2), (63, 30, 3.0), (78, 47, 2.6), (24, 44, 2.4), (52, 13, 2.8), (70, 76, 2.2)]:
        for a, l in ((0, r), (math.pi / 2, r)):
            for sgn in (1, -1):
                g.move_to(x * S, y * S); g.line_to((x + math.cos(a) * l * sgn) * S, (y + math.sin(a) * l * sgn) * S)
        g.set_source_rgba(1, 1, 1, 0.95); g.set_line_width(S * 0.45); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()
        g.arc(x * S, y * S, S * 0.9, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 0.9); g.fill()
    add(img, blur(sp.array(), S * 0.8), 0.9); over(img, sp.array())
    img = np.clip(img, 0, 1); img[..., :3] = np.minimum(img[..., :3], np.maximum(img[..., 3:4], 1e-6))
    return img, tris

# ───── 예전(2026-12-15 전) 다면체 해골 ─────
# 사용자(2026-12-16): "수정 해골 그림은 예전이 나은데 효과나 소리는 지금이 나아. 수정 해골 모양 그림만 바꿔줘"
# 예전 shop-look.js 의 SKULL_FACETS 를 그대로 옮겨, 큰 그림에서도 깨끗하게 칠한다 (설계 좌표 100×100, 해골은 x 22~78 · y 14~84).
SKC = {'P1': '#FFB3E2', 'P2': '#FF6EC7', 'V1': '#D2B0FF', 'V2': '#A66BFF', 'V3': '#7A45E0', 'B1': '#A6E2FF', 'B2': '#5EC8FF', 'B3': '#3A8BFF', 'L': '#F6EEFF'}
OLD_FACETS = [
  [(50, 14), (34, 18), (38, 30), 'P1'], [(50, 14), (38, 30), (50, 40), 'V1'], [(50, 14), (50, 40), (62, 30), 'P2'], [(50, 14), (62, 30), (66, 18), 'B1'],
  [(34, 18), (24, 30), (38, 30), 'V2'], [(66, 18), (62, 30), (76, 30), 'V3'], [(24, 30), (22, 46), (30, 48), 'B2'], [(24, 30), (30, 48), (38, 30), 'P2'],
  [(38, 30), (30, 48), (50, 40), 'L'], [(62, 30), (50, 40), (70, 48), 'P1'], [(62, 30), (70, 48), (76, 30), 'P2'], [(76, 30), (70, 48), (78, 46), 'B2'],
  [(22, 46), (26, 60), (30, 48), 'V2'], [(78, 46), (70, 48), (74, 60), 'V2'], [(30, 48), (26, 60), (32, 66), 'B3'], [(70, 48), (74, 60), (68, 66), 'B3'],
  [(30, 48), (50, 40), (50, 58), 'V1'], [(70, 48), (50, 40), (50, 58), 'B1'], [(30, 48), (50, 58), (32, 66), 'P1'], [(70, 48), (50, 58), (68, 66), 'V1'],
  [(32, 66), (50, 58), (42, 70), 'V2'], [(68, 66), (50, 58), (58, 70), 'P2'], [(42, 70), (50, 58), (58, 70), 'L'],
  [(32, 66), (34, 78), (42, 70), 'P2'], [(68, 66), (58, 70), (66, 78), 'B2'], [(42, 70), (34, 78), (42, 84), 'V3'], [(58, 70), (66, 78), (58, 84), 'V3'],
  [(42, 70), (42, 84), (58, 84), 'V1'], [(42, 70), (58, 84), (58, 70), 'P1'],
]
OLD_OUT = [(50, 14), (34, 18), (24, 30), (22, 46), (26, 60), (32, 66), (34, 78), (42, 84), (58, 84), (66, 78), (68, 66), (74, 60), (78, 46), (76, 30), (66, 18)]
OLD_EYES = [[(31, 50), (38, 46), (45, 50), (45, 58), (38, 62), (31, 58)], [(69, 50), (62, 46), (55, 50), (55, 58), (62, 62), (69, 58)]]
OLD_BOX = (14, 6, 72, 86.4)  # 그림 틀: x 14~86, y 6~92.4 (가로:세로 = 1:1.2, 해골 가운데가 틀 가운데)
INK = hexrgb('#140B2E')

def old_skull_img(S, halo=True):
    """예전 다면체 해골. S: 설계 좌표 1 당 px. 돌려주는 값: RGBA(미리 곱함), 크기 = OLD_BOX × S"""
    bx, by, bw, bh = OLD_BOX
    W, H = int(round(bw * S)), int(round(bh * S))
    P = lambda p: ((p[0] - bx) * S, (p[1] - by) * S)
    def path(g, pts):
        g.new_path(); g.move_to(*P(pts[0]))
        for q in pts[1:]: g.line_to(*P(q))
        g.close_path()
    pen = Pen(W, H); g = pen.g
    for a, b, c, k in OLD_FACETS:
        path(g, [a, b, c]); g.set_source_rgba(*hexrgb(SKC[k])); g.fill_preserve()
        g.set_source_rgba(*hexrgb(SKC[k])); g.set_line_width(S * 0.25); g.stroke()  # 이음매 틈이 보이지 않게
    img = pen.array()
    # 다듬기: 위왼쪽은 밝게, 아래오른쪽은 조금 어둡게 (면 빛깔은 그대로 두고 덩어리감만 준다)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / S + bx; v = yy / S + by
    light = np.clip(((50 - u) * 0.6 + (49 - v)) / 60, -1, 1)
    a3 = img[..., 3:4]
    img[..., :3] = img[..., :3] + (a3 - img[..., :3]) * np.clip(light, 0, 1)[..., None] * 0.22 - img[..., :3] * np.clip(-light, 0, 1)[..., None] * 0.16
    # 면 테두리(흰 실선) · 바깥 윤곽
    ln = Pen(W, H); g = ln.g; g.set_line_join(cairo.LINE_JOIN_ROUND)
    for a, b, c, k in OLD_FACETS:
        path(g, [a, b, c]); g.set_source_rgba(1, 1, 1, 0.45); g.set_line_width(S * 0.5); g.stroke()
    path(g, OLD_OUT); g.set_source_rgba(1, 1, 1, 0.85); g.set_line_width(S * 1.1); g.stroke()
    over(img, ln.array())
    # 눈 · 코 · 이 (짙은 보라)
    dk = Pen(W, H); g = dk.g
    for e in OLD_EYES: path(g, e); g.set_source_rgba(*INK); g.fill()
    path(g, [(50, 60), (46.5, 68), (53.5, 68)]); g.set_source_rgba(*INK); g.fill()
    g.set_line_cap(cairo.LINE_CAP_ROUND); g.set_source_rgba(*INK)
    for x, y1 in ((45.5, 82), (50, 82.6), (54.5, 82)):
        g.new_path(); g.move_to(*P((x, 74))); g.line_to(*P((x, y1))); g.set_line_width(S * 1.1); g.stroke()
    g.new_path(); g.move_to(*P((42.5, 78))); g.line_to(*P((57.5, 78))); g.set_line_width(S * 0.8); g.stroke()
    over(img, dk.array())
    # 눈 속 빛 (분홍 · 하늘)
    ey = Pen(W, H); g = ey.g
    for (x, y), c in (((40.5, 52), SKC['P1']), ((59.5, 52), SKC['B1'])):
        g.new_path(); g.arc(*P((x, y)), S * 1.6, 0, 2 * math.pi); g.set_source_rgba(*hexrgb(c)); g.fill()
    e = ey.array(); add(img, blur(e, S * 1.6), 0.8); over(img, e)
    if halo:  # 둘레의 보랏빛 (예전 drop-shadow 와 같은 빛)
        h = blur(img, S * 2.6); h[..., :3] = np.array(hexrgb('#A66BFF')[:3], np.float32) * h[..., 3:4]
        h[..., 3] *= 0.75; h[..., :3] *= 0.75
        base = h; over(base, img); img = base
    img = np.clip(img, 0, 1); img[..., :3] = np.minimum(img[..., :3], np.maximum(img[..., 3:4], 1e-6))
    return img

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    r = np.hypot((u - 50) / 60, (v - 66) / 70)
    base = np.array([0.16, 0.06, 0.26]) * (1 - 0.6 * smoothstep(0.2, 1.1, r))[..., None] + np.array([0.04, 0.02, 0.08])
    img[..., :3] = base
    # 바탕의 큰 면 (흐릿한 수정 결)
    fp = Pen(W, H); g = fp.g
    for i in range(26):
        cx, cy = rng.uniform(0, 100), rng.uniform(0, 140)
        pts = [(cx + rng.uniform(-22, 22), cy + rng.uniform(-22, 22)) for _ in range(3)]
        g.move_to(pts[0][0] * K, pts[0][1] * K)
        for p in pts[1:]: g.line_to(p[0] * K, p[1] * K)
        g.close_path(); c = PAL[rng.integers(len(PAL))]; g.set_source_rgba(*c, rng.uniform(0.03, 0.07)); g.fill()
    over(img, fp.array())
    # 빛살 (해골 뒤로 은은하게)
    a = np.arctan2(v - 60, u - 50); rays = (0.5 + 0.5 * np.cos(a * 14)) ** 6 * np.exp(-np.hypot(u - 50, v - 60) / 38)
    img[..., :3] += rays[..., None] * np.array([0.55, 0.35, 0.8]) * 0.35
    # 해골 (가운데): 예전 다면체 해골 (설계 좌표 1 = 카드 0.74). kits/skull.js 의 눈빛(.ske)·반짝임(.skt) 자리도 이 배치를 따른다
    S = K * 0.74
    sk = old_skull_img(S, halo=False)
    sh, sw = sk.shape[:2]
    x0 = int(50 * K - sw / 2); y0 = int(64 * K - sh / 2)
    layer = np.zeros_like(img); layer[y0:y0 + sh, x0:x0 + sw] = sk
    glowl = blur(layer, K * 3.5); add(img, glowl, 0.55)
    over(img, layer)
    # 별가루
    for i in range(70):
        x, y = rng.uniform(6, 94), rng.uniform(6, 134); s = rng.uniform(0.15, 0.45)
        e = np.exp(-(((u - x) ** 2 + (v - y) ** 2) / (s * s)))
        img[..., :3] += e[..., None] * np.array(PAL[i % len(PAL)]) * 0.8
    # 은빛 테 · 모서리 수정
    tp = Pen(W, H); g = tp.g
    def rr(inset, rad):
        x0_, y0_, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0_ + rk, y0_ + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0_ + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0_ + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    rr(4.4, 5.5); gr = cairo.LinearGradient(0, 0, W, H)
    for o, c in [(0, '#FFE1F4'), (0.25, '#C9A8FF'), (0.5, '#A6E4FF'), (0.75, '#E8C8FF'), (1, '#FFD6EE')]: gr.add_color_stop_rgba(o, *hexrgb(c))
    g.set_source(gr); g.set_line_width(K * 1.6); g.stroke()
    rr(7.2, 3.6); g.set_source_rgba(1, 1, 1, 0.35); g.set_line_width(K * 0.3); g.stroke()
    for (x, y) in [(10, 10), (90, 10), (10, 130), (90, 130)]:
        g.move_to(x * K, (y - 3.4) * K); g.line_to((x + 2.4) * K, y * K); g.line_to(x * K, (y + 3.4) * K); g.line_to((x - 2.4) * K, y * K); g.close_path()
        gr = cairo.LinearGradient((x - 2) * K, (y - 3) * K, (x + 2) * K, (y + 3) * K); gr.add_color_stop_rgba(0, 1, 0.9, 1, 1); gr.add_color_stop_rgba(1, 0.55, 0.45, 1, 1)
        g.set_source(gr); g.fill()
    over(img, tp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'skull/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/skull_back.png')
    return p

def effect_skull(px=420):
    """이길 때 크게 나타나는 해골 (틀 가로:세로 = 1:1.2, 눈은 가운데에서 가로 ±1/6 · 세로 +0.056) — 예전 다면체 해골"""
    img = old_skull_img(2 * px / OLD_BOX[2])
    p = save(img, 'skull/skull.webp', size=(px, int(px * 1.2)), q=90)
    preview(img, '/tmp/art/skull_fx.png')
    return p

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('back', 'all'): print(back())
    if what in ('fx', 'all'): print(effect_skull())

def ring_art(S=360):
    """테두리: 면을 깎은 수정 고리 (가운데는 얼굴 자리)"""
    pen = Pen(S, S); g = pen.g; c = S / 2
    r0, r1 = S * 0.255, S * 0.36
    N = 28
    for i in range(N):
        a0 = i / N * 2 * math.pi; a1 = (i + 1) / N * 2 * math.pi; am = (a0 + a1) / 2
        rm = r0 + (r1 - r0) * rng.uniform(0.35, 0.65)
        P = lambda a, r: (c + math.cos(a) * r, c + math.sin(a) * r)
        for tri in ((P(a0, r0), P(a1, r0), P(am, rm)), (P(a0, r1), P(a1, r1), P(am, rm)), (P(a0, r0), P(am, rm), P(a0, r1)), (P(a1, r0), P(am, rm), P(a1, r1))):
            g.move_to(*tri[0]); g.line_to(*tri[1]); g.line_to(*tri[2]); g.close_path()
            col = PAL[rng.integers(len(PAL))]; lit = 0.6 + 0.45 * rng.random()
            g.set_source_rgba(min(1, col[0] * lit + 0.15), min(1, col[1] * lit + 0.15), min(1, col[2] * lit + 0.15), 0.9); g.fill_preserve()
            g.set_source_rgba(1, 1, 1, 0.5); g.set_line_width(S * 0.004); g.stroke()
    img = pen.array()
    rp = Pen(S, S); g = rp.g
    for rr in (r0, r1):
        for i in range(60):
            a0 = i / 60 * 2 * math.pi; a1 = (i + 1) / 60 * 2 * math.pi; h = i / 60
            r_, g_, b_ = [0.5 + 0.5 * math.cos(2 * math.pi * (h + k)) for k in (0, 0.33, 0.66)]
            g.arc(c, c, rr, a0, a1 + 0.01); g.set_source_rgba(0.6 + 0.4 * r_, 0.6 + 0.4 * g_, 0.65 + 0.35 * b_, 1); g.set_line_width(S * 0.007); g.stroke()
    rim = rp.array(); add(img, blur(rim, S * 0.01), 0.8); over(img, rim)
    img = np.clip(img, 0, 1); img[..., :3] = np.minimum(img[..., :3], np.maximum(img[..., 3:4], 1e-6))
    p = save(img, 'skull/ring.webp', q=88)
    preview(img, '/tmp/art/skull_ring.png', bg=(30, 110, 70))
    return p

if __name__ == '__main__' and (len(sys.argv) > 1 and sys.argv[1] in ('ring', 'all')):
    print(ring_art())
