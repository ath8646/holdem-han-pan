# 불사조 뒷면 5안
#  · 4안의 "진짜 불 질감" 칠하기는 그대로 쓰고, 모양을 새로 짠다
#  · 모든 모양이 카드 테두리 안 (BOX) 에 들어온다: 깃 끝은 정해 둔 바깥선(ENV) 위에 놓인다
#  · 머리는 매(독수리) 옆모습: 길고 납작한 머리, 갈고리 부리, 눈썹 능선 아래 날카로운 눈.
#    볏은 위로 세우지 않고 뒤로 길게 흩날린다. 목은 길고 가늘게 휘어 오른다
# 쓰는 법: python3 phoenix5.py [shape|back] [K]
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

MODE = sys.argv[1] if len(sys.argv) > 1 else 'back'
K = int(sys.argv[2]) if len(sys.argv) > 2 else 12
W, H = 100 * K, 140 * K
BOX = (9.0, 8.5, 91.0, 121.0)          # 모양이 들어올 상자 (금테 안쪽 + 불꽃이 핥을 여유)
def P(x, y): return np.array([x * K, y * K], float)
def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ───── 깃 하나 ─────
FEATHERS = []   # (중심선 px, 폭 px)
def feather(g, root, tip, w, bow=0.0, curl=0.0, n=56, rec=True, sharp=2.2, seam_from=0.04):
    """뿌리에서 끝까지 몸통은 거의 고르게, 끝은 뾰족한 깃. bow: 가운데가 휘는 정도, curl: 끝이 말리는 정도"""
    root = np.asarray(root, float); tip = np.asarray(tip, float)
    d = tip - root; L = np.linalg.norm(d); u = d / L; nr = np.array([-u[1], u[0]])
    t = np.linspace(0, 1, n)
    off = bow * L * 4 * t * (1 - t) + curl * L * 6.75 * t * t * (1 - t)
    pts = (root[None] + d[None] * t[:, None] + nr[None] * off[:, None]) * K
    wd = w * K * (1 - t ** sharp) ** 0.75 * (0.8 + 0.2 * np.clip(t / 0.15, 0, 1))
    smooth_poly(g, ribbon(pts, np.maximum(wd, 0.4))[::2]); g.fill()
    if rec: FEATHERS.append((pts, wd, seam_from))
    return pts

def tongue(g, B, a_deg, L, w, curl=0.0, s=0.0, n=60, rec=True):
    """끝이 날카로운 불꽃 혀 (볏·갈기). curl: 끝으로 갈수록 휘는 각(도)"""
    t = np.linspace(0, 1, n)
    a = math.radians(a_deg) + math.radians(curl) * t ** 1.6 + s * np.sin(t * math.pi)
    step = np.stack([np.cos(a), np.sin(a)], 1) * (L * K / (n - 1))
    B = np.asarray(B, float) * K
    pts = np.concatenate([[B], B + np.cumsum(step[:-1], 0)], 0)
    wd = w * K * np.where(t < 0.2, 0.7 + 0.3 * t / 0.2, (1 - (t - 0.2) / 0.8) ** 1.15)
    smooth_poly(g, ribbon(pts, np.maximum(wd, 0.4))[::2]); g.fill()
    if rec: FEATHERS.append((pts, wd, 0.04))
    return pts

def catmull(pts, n_per=24):
    pts = np.asarray(pts, float); out = []
    ext = np.concatenate([[2 * pts[0] - pts[1]], pts, [2 * pts[-1] - pts[-2]]])
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for t in np.linspace(0, 1, n_per, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-1]); return np.array(out)

def resample(curve, n):
    seg = np.linalg.norm(np.diff(curve, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); s /= s[-1]
    q = np.linspace(0, 1, n)
    return np.stack([np.interp(q, s, curve[:, 0]), np.interp(q, s, curve[:, 1])], 1)

# ───── 날개 (왼날개를 짓고 오른날개는 거울) ─────
LEAD = [(45.6, 50.5), (42.6, 41.0), (36.4, 30.0), (28.0, 19.6), (21.0, 13.4), (15.6, 9.6)]          # 앞가장자리 (어깨 → 날개 끝)
ENV = [(15.6, 9.6), (11.4, 15.6), (9.6, 23.4), (9.4, 32.0), (10.4, 40.6), (12.8, 48.6), (16.6, 55.4),   # 깃 끝이 놓이는 바깥선
       (21.8, 60.8), (28.2, 64.8), (35.0, 67.2), (41.6, 68.2)]
ROOT = [(23.6, 18.6), (26.2, 22.2), (28.6, 25.6), (32.4, 31.4), (36.4, 37.6), (40.0, 44.0), (43.2, 50.6), (45.2, 56.0)]  # 깃 뿌리 (손 → 팔 → 어깨)
COV_LOW = [(15.6, 9.6), (18.0, 15.2), (22.4, 21.4), (26.6, 27.4), (31.0, 33.8), (35.8, 40.6), (40.2, 47.6), (43.6, 54.4), (45.8, 59.0)]  # 덮깃 아래 경계
NF = 17

def wing_feathers():
    env = resample(catmull(ENV), 400); root = resample(catmull(ROOT), 400)
    out = []
    for i in range(NF):
        u = i / (NF - 1)
        tip = env[int(round(u * 399))]
        s = 0.34 * (u / 0.42) if u < 0.42 else 0.34 + 0.66 * ((u - 0.42) / 0.58) ** 0.95
        r = root[int(round(min(1, s) * 399))]
        prim = u < 0.42
        w = (5.6 + 1.2 * u / 0.42) if prim else (7.4 - 1.2 * (u - 0.42) / 0.58)
        out.append((r, tip, w, prim))
    return out

def mirror_pts(pts): q = pts.copy(); q[:, 0] = W - q[:, 0]; return q

def coverts_poly():
    lead = catmull(LEAD)                                # 어깨 → 끝
    low = catmull(COV_LOW)                              # 끝 → 어깨 아래
    return np.concatenate([lead, low[1:]], 0)

# ───── 머리 (부리 쪽을 +u, 머리 아래쪽을 +v 로 두는 머리 좌표. 원점 = 눈) ─────
EYE = np.array([42.6, 26.0]); TILT = 13; HS = 0.95
HD = np.array([-math.cos(math.radians(TILT)), -math.sin(math.radians(TILT))])
HN = np.array([-HD[1], HD[0]])
if HN[1] < 0: HN = -HN
def HP(u, v): return EYE + (HD * u + HN * v) * HS
def head_matrix(g):
    g.set_matrix(cairo.Matrix(HD[0] * HS * K, HD[1] * HS * K, HN[0] * HS * K, HN[1] * HS * K, EYE[0] * K, EYE[1] * K))

def path_skull(g):
    """이마 → 눈썹 능선 → 정수리 → 뒤로 가늘어지며 목으로, 멱 → 턱. 머리는 목보다 확실히 크다"""
    g.move_to(2.25, -1.95)
    g.curve_to(1.7, -2.2, 1.05, -2.42, 0.35, -2.5)       # 이마 → 눈썹 능선 (살짝 솟음)
    g.curve_to(-0.6, -2.6, -1.6, -2.66, -2.6, -2.55)     # 정수리
    g.curve_to(-3.6, -2.4, -4.6, -2.05, -5.6, -1.75)     # 뒤통수 → 목덜미 (가늘어짐)
    g.curve_to(-6.2, -1.3, -6.3, 1.6, -5.6, 2.4)         # 목 띠 안쪽으로 닫는다
    g.curve_to(-4.6, 2.85, -3.4, 3.25, -2.2, 3.45)       # 멱
    g.curve_to(-0.8, 3.6, 0.3, 3.35, 0.8, 3.18)          # 턱
    g.curve_to(1.3, 3.04, 1.6, 2.94, 1.75, 2.86)
    g.curve_to(1.72, 1.5, 1.8, -0.4, 2.25, -1.95)        # 부리 뿌리
    g.close_path()

BEAK_K = 0.88                      # 부리 길이 (뿌리 u=2.0 기준으로 줄임)
def beak_tx(g):
    g.translate(2.0, 0); g.scale(BEAK_K, 1); g.translate(-2.0, 0)

def path_beak_up(g):
    g.move_to(2.25, -1.95)
    g.curve_to(4.3, -1.85, 6.7, -1.3, 7.85, -0.05)       # 윗부리 등
    g.curve_to(8.7, 0.9, 8.6, 2.3, 7.9, 3.25)            # 갈고리 앞 → 끝 (뾰족)
    g.curve_to(7.82, 2.62, 7.5, 2.22, 6.95, 2.08)        # 갈고리 안쪽
    g.curve_to(5.6, 1.75, 3.9, 1.42, 2.0, 1.42)          # 부리 날 → 입꼬리
    g.curve_to(1.8, 0.5, 1.85, -0.95, 2.25, -1.95)       # 부리 뿌리
    g.close_path()

def path_beak_low(g):
    g.move_to(1.95, 1.5)
    g.curve_to(3.8, 1.52, 5.6, 1.86, 6.9, 2.26)
    g.curve_to(6.7, 2.56, 6.1, 2.68, 5.2, 2.7)
    g.curve_to(4.0, 2.76, 2.7, 2.8, 1.8, 2.72)
    g.curve_to(1.55, 2.3, 1.62, 1.82, 1.95, 1.5)
    g.close_path()

def path_eye(g):
    g.move_to(1.02, 0.3)
    g.curve_to(0.55, -0.46, -0.55, -0.64, -1.08, -0.12)
    g.curve_to(-0.52, 0.44, 0.44, 0.64, 1.02, 0.3)
    g.close_path()

NECK_END = HP(-5.3, 0.38)                     # 목 띠 끝 (머리 축과 같은 방향으로 들어온다)
NECK_W = [(0.0, 9.8), (0.3, 6.6), (0.7, 5.2), (1.0, 4.6)]
def neck_curve():
    p2 = NECK_END - HD * 7.5                      # 머리 뒤쪽, 머리 축 위 → 목이 머리로 곧게 이어진다
    return bez(P(50.4, 57.0), P(53.6, 46.0), p2 * K, NECK_END * K, 80)
def neck_width(t): return np.interp(t, [q[0] for q in NECK_W], [q[1] for q in NECK_W])

# ───── 모양 가면 ─────
def shapes():
    FEATHERS.clear()
    def pen():
        p = Pen(W, H); p.g.set_source_rgba(1, 1, 1, 1); return p
    wings = pen(); g = wings.g
    left = wing_feathers()
    for side in (1, -1):
        for (r, tip, w, prim) in left:
            if side == 1:
                feather(g, r, tip, w, bow=-0.06 if prim else -0.08, curl=-0.05)
            else:
                feather(g, (100 - r[0], r[1]), (100 - tip[0], tip[1]), w, bow=0.06 if prim else 0.08, curl=0.05)
    cov = pen(); g2 = cov.g
    cp = coverts_poly() * K
    for side in (1, -1):
        pts = cp if side == 1 else mirror_pts(cp)
        smooth_poly(g2, pts[::3]); g2.fill()
    body = pen(); g = body.g
    smooth_poly(g, np.array([P(x, y) for x, y in [(50, 47.0), (54.6, 48.6), (57.6, 52.6), (58.4, 58.2), (57.0, 64.4), (54.0, 70.2), (50, 74.6),
                                                  (46.0, 70.2), (43.0, 64.4), (41.6, 58.2), (42.4, 52.6), (45.4, 48.6)]])); g.fill()
    tail = pen(); g = tail.g
    # 꼬리깃: 가운데는 곧게, 바깥으로 갈수록 휘어 나가며 끝이 바깥으로 말린다
    for r, tip, w, bow, curl in [((50.0, 70.0), (50.0, 117.0), 7.6, 0.0, 0.0),
                                 ((48.6, 70.0), (40.6, 114.0), 7.0, -0.05, -0.07), ((47.4, 69.4), (31.0, 108.6), 6.6, -0.07, -0.09),
                                 ((46.4, 68.4), (21.6, 98.4), 6.0, -0.08, -0.1), ((45.8, 67.0), (15.4, 84.0), 5.0, -0.08, -0.14)]:
        feather(g, r, tip, w, bow=bow, curl=curl, sharp=1.5, seam_from=0.3)
        if r[0] != 50.0:
            feather(g, (100 - r[0], r[1]), (100 - tip[0], tip[1]), w, bow=-bow, curl=-curl, sharp=1.5, seam_from=0.3)
    neck = pen(); g = neck.g
    nc = neck_curve(); t = np.linspace(0, 1, len(nc))
    smooth_poly(g, ribbon(nc, K * neck_width(t))[::2]); g.fill()
    # 갈기: 목덜미에서 목 뒤(바깥)를 따라 아래로 흐르는 가는 불꽃깃 (목이 막대처럼 보이지 않게)
    nn = normals(nc); tg = np.gradient(nc, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    for k, tt in enumerate([0.97, 0.88, 0.79, 0.70, 0.61, 0.52]):
        i = int(tt * (len(nc) - 1)); out_ = nn[i] if nn[i][0] > 0 else -nn[i]
        B = (nc[i] + out_ * K * (neck_width(tt) * 0.12)) / K
        dirv = -tg[i] * 0.9 + out_ * 0.42
        ang = math.degrees(math.atan2(dirv[1], dirv[0]))
        tongue(g, B, ang, 8.5 - 0.5 * k, 2.7 - 0.12 * k, curl=-24, s=0.1, rec=False)
    # 멱 쪽 짧은 깃 (목 앞)
    for k, tt in enumerate([0.9, 0.78, 0.66]):
        i = int(tt * (len(nc) - 1)); in_ = nn[i] if nn[i][0] < 0 else -nn[i]
        B = (nc[i] + in_ * K * (neck_width(tt) * 0.2)) / K
        dirv = -tg[i] * 0.85 + in_ * 0.5
        tongue(g, B, math.degrees(math.atan2(dirv[1], dirv[0])), 6.0, 2.2, curl=12, s=0.06, rec=False)
    head = pen(); g = head.g
    head_matrix(g); path_skull(g); g.fill()
    g.save(); beak_tx(g); path_beak_up(g); g.fill(); path_beak_low(g); g.fill(); g.restore()
    crest = pen(); g = crest.g
    # 볏: 뒤통수에서 뒤(오른쪽)로 길게 흩날리고 끝은 위로 살짝 말린다
    # 정수리 선을 따라 뿌리를 늘어놓고 거의 나란히 뒤로 흘린다 (바람에 날리는 갈기처럼)
    for (u, v), a, L, w, c in [((-1.6, -2.45), -20, 12.0, 1.7, -24), ((-2.9, -2.35), -12, 16.0, 2.0, -28),
                               ((-4.2, -2.05), -5, 18.0, 2.2, -30), ((-5.4, -1.7), 3, 14.0, 1.9, -26)]:
        tongue(g, HP(u, v), a, L, w, curl=c, s=0.10, rec=False)
    M = {k: v.array()[..., 3] for k, v in dict(wings=wings, cov=cov, body=body, tail=tail, neck=neck, head=head, crest=crest).items()}
    return M

def check_box(M):
    u = np.clip(sum(M.values()), 0, 1)
    ys, xs = np.nonzero(u > 0.5)
    return xs.min() / K, ys.min() / K, xs.max() / K, ys.max() / K

if MODE == 'shape':
    M = shapes()
    print('bbox', [round(v, 1) for v in check_box(M)], 'BOX', BOX)
    img = np.zeros((H, W, 4), np.float32); img[..., :3] = 0.13; img[..., 3] = 1
    for k, col in [('wings', (0.95, 0.5, 0.1)), ('cov', (1.0, 0.65, 0.2)), ('tail', (1.0, 0.35, 0.1)), ('body', (1.0, 0.8, 0.3)),
                   ('neck', (1.0, 0.72, 0.25)), ('head', (1.0, 0.92, 0.6)), ('crest', (1.0, 0.85, 0.4))]:
        m = M[k][..., None]; img[..., :3] = img[..., :3] * (1 - m) + np.array(col) * m
    # 깃 경계선
    lp = Pen(W, H); g = lp.g
    for pts, wd, _ in FEATHERS:
        e = ribbon(pts, wd); smooth_poly(g, e[::2]); g.set_source_rgba(0.3, 0.05, 0, 0.7); g.set_line_width(0.15 * K); g.stroke()
    over(img, lp.array())
    hp = Pen(W, H); g = hp.g; head_matrix(g)
    g.save(); beak_tx(g); path_beak_up(g); g.set_source_rgba(1, 1, 1, 1); g.fill(); path_beak_low(g); g.set_source_rgba(0.95, 0.85, 0.6, 1); g.fill(); g.restore()
    path_eye(g); g.set_source_rgba(0.1, 0.02, 0, 1); g.fill()
    over(img, hp.array())
    x0, y0, x1, y1 = [v * K for v in BOX]
    cv2.rectangle(img, (int(x0), int(y0)), (int(x1), int(y1)), (0.3, 0.6, 1.0, 1), 2)
    fr = 4.5 * K
    cv2.rectangle(img, (int(fr), int(fr)), (int(W - fr), int(H - fr)), (0.9, 0.75, 0.3, 1), 2)
    preview(img, '/tmp/art/phx5_shape.png')

# ═════ 불 질감으로 칠하기 (4안 방식) ═════
def sdf(m):
    b = (m > 0.5).astype(np.uint8)
    din = cv2.distanceTransform(b, cv2.DIST_L2, 5); dout = cv2.distanceTransform(1 - b, cv2.DIST_L2, 5)
    return (din - dout) / K

def stretched(cells, octaves, seed, stretch=3.0):
    """위로 길쭉한 잡음 (불꽃이 위로 핥아 오르게)"""
    h = int(H / stretch)
    n = fbm((h, W // 2), cells=cells, octaves=octaves, seed=seed)
    return cv2.resize(n.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)

def warp(n, w, amp_px):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return cv2.remap(n.astype(np.float32), xx + (w - 0.5) * amp_px, yy - np.abs(w - 0.5) * amp_px * 0.6, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

def fglow(img, r, k=1.0, thresh=0.0):
    """넓은 빛 번짐은 1/4 크기에서 (빠르게)"""
    src = img.copy()
    if thresh > 0:
        lum = src[..., :3].max(axis=2, keepdims=True)
        src[..., :3] *= np.clip((lum - thresh) / (1 - thresh + 1e-6), 0, 1)
    small = cv2.resize(src, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    rr = max(1.0, r / 4); kk = int(rr * 3) | 1
    small = cv2.GaussianBlur(small, (kk, kk), rr)
    return cv2.resize(small, (W, H), interpolation=cv2.INTER_LINEAR) * k

RAMP = [(0.0, (0.06, 0.0, 0.0)), (0.14, (0.42, 0.03, 0.02)), (0.32, (0.80, 0.11, 0.03)), (0.52, (1.0, 0.40, 0.06)),
        (0.72, (1.0, 0.72, 0.22)), (0.88, (1.0, 0.92, 0.58)), (1.0, (1.0, 1.0, 0.94))]
def colorize(heat, k_alpha=2.6, a0=0.0):
    c = np.zeros((H, W, 4), np.float32)
    for ch in range(3): c[..., ch] = np.interp(heat, [q[0] for q in RAMP], [q[1][ch] for q in RAMP])
    a = np.clip((heat - a0) * k_alpha, 0, 1)
    c[..., :3] *= a[..., None]; c[..., 3] = a
    return c

def seams_and_quills():
    """깃 사이 이음매(어둡게) · 깃대(밝게) · 덮깃 비늘 줄 · 가슴 깃 비늘"""
    sp = Pen(W, H); g = sp.g; g.set_line_cap(cairo.LINE_CAP_ROUND); g.set_line_join(1)
    qp = Pen(W, H); q = qp.g; q.set_line_cap(cairo.LINE_CAP_ROUND)
    for pts, wd, sf in FEATHERS:
        n = len(pts); nrm = normals(pts); i0 = max(2, int(n * sf))
        for sg in (1, -1):
            e = pts + nrm * (sg * wd / 2)[:, None]
            g.move_to(*e[i0])
            for p_ in e[i0 + 1:int(n * 0.94)]: g.line_to(*p_)
        g.set_source_rgba(1, 1, 1, 1); g.set_line_width(0.45 * K); g.stroke()
        q.move_to(*pts[i0 - 2])
        for p_ in pts[i0 - 1:int(n * 0.86)]: q.line_to(*p_)
        q.set_source_rgba(1, 1, 1, 1); q.set_line_width(0.3 * K); q.stroke()
    # 덮깃: 앞가장자리와 나란한 반달 줄 (세 줄)
    lead = resample(catmull(LEAD), 200); low = resample(catmull(COV_LOW)[::-1], 200)   # 둘 다 어깨 → 끝
    for side in (1, -1):
        for row, f in enumerate((0.28, 0.55, 0.82)):
            line = lead * (1 - f) + low * f
            idx = np.linspace(12, 190, 15 - row * 2).astype(int)
            for j in range(len(idx) - 1):
                a0, a1 = line[idx[j]] * K, line[idx[j + 1]] * K
                if side < 0: a0 = np.array([W - a0[0], a0[1]]); a1 = np.array([W - a1[0], a1[1]])
                nn = np.array([-(a1 - a0)[1], (a1 - a0)[0]]); nn /= np.linalg.norm(nn) + 1e-9
                c = np.array([W / 2, H * 0.05])  # 비늘은 몸 바깥·아래쪽으로 불룩
                if np.dot(nn, (a0 + a1) / 2 - c) < 0: nn = -nn
                if nn[1] < -0.3: nn = -nn
                g.move_to(*a0); g.curve_to(*(a0 + nn * 1.5 * K), *(a1 + nn * 1.5 * K), *a1)
        g.set_source_rgba(1, 1, 1, 0.85); g.set_line_width(0.38 * K); g.stroke()
    # 가슴: 작은 비늘 줄
    for r, y in enumerate([51.0, 54.4, 57.8, 61.2, 64.6, 68.0]):
        half = np.interp(y, [47, 52, 58, 64, 70, 74], [3.5, 7.0, 8.2, 7.2, 4.2, 1.0]) - 0.8
        nx = max(2, int(half * 2 / 2.9))
        xs = np.linspace(50 - half, 50 + half, nx + 1) + (0.0 if r % 2 == 0 else 0.0)
        for j in range(nx):
            a0, a1 = P(xs[j], y), P(xs[j + 1], y)
            g.move_to(*a0); g.curve_to(*(a0 + np.array([0, 1.6 * K])), *(a1 + np.array([0, 1.6 * K])), *a1)
        g.set_source_rgba(1, 1, 1, 0.7); g.set_line_width(0.32 * K); g.stroke()
    return blur(sp.array(), 0.3 * K)[..., 3], blur(qp.array(), 0.22 * K)[..., 3]

def neck_strands():
    pen = Pen(W, H); g = pen.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
    nc = neck_curve(); nn = normals(nc); t = np.linspace(0, 1, len(nc))
    for f in (-0.32, -0.1, 0.12, 0.34):
        off = nc + nn * (f * K * neck_width(t))[:, None]
        g.move_to(*off[4])
        for p_ in off[5:-3]: g.line_to(*p_)
        g.set_source_rgba(1, 1, 1, 1); g.set_line_width(0.28 * K); g.stroke()
    return blur(pen.array(), 0.25 * K)[..., 3]

def wing_light():
    """덮깃 아래 그늘 띠 (깃이 겹친 깊이) 와 날개 앞가장자리 테두리 빛"""
    sh = Pen(W, H); g = sh.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
    rim = Pen(W, H); r = rim.g; r.set_line_cap(cairo.LINE_CAP_ROUND)
    low = catmull(COV_LOW)[6:-4]; lead = catmull(LEAD)[4:-6]
    for side in (1, -1):
        for crv, pen_, w_ in ((low, g, 1.6), (lead, r, 0.7)):
            c = crv * K
            if side < 0: c = mirror_pts(c)
            nn = normals(c)
            # 그늘은 덮깃 바깥(아래)쪽으로 조금 밀고, 테두리 빛은 안쪽으로 조금
            ctr = np.array([W / 2, 0.45 * H])
            sgn = np.sign(np.sum((c - ctr) * nn, axis=1))[:, None]
            off = c + nn * sgn * (1.0 * K if pen_ is g else -0.5 * K)
            pen_.move_to(*off[0])
            for p_ in off[1:]: pen_.line_to(*p_)
            pen_.set_source_rgba(1, 1, 1, 1); pen_.set_line_width(w_ * K); pen_.stroke()
    return blur(sh.array(), 1.0 * K)[..., 3], blur(rim.array(), 0.35 * K)[..., 3]

_BREAST = {}
def breast_scales_mask(M):
    """가슴 비늘 줄만 따로 (몸 위에서는 이것만 남긴다)"""
    if 'm' not in _BREAST:
        pen = Pen(W, H); g = pen.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
        for r, y in enumerate([51.0, 54.4, 57.8, 61.2, 64.6, 68.0]):
            half = np.interp(y, [47, 52, 58, 64, 70, 74], [3.5, 7.0, 8.2, 7.2, 4.2, 1.0]) - 0.8
            nx = max(2, int(half * 2 / 2.9))
            xs = np.linspace(50 - half, 50 + half, nx + 1)
            for j in range(nx):
                a0, a1 = P(xs[j], y), P(xs[j + 1], y)
                g.move_to(*a0); g.curve_to(*(a0 + np.array([0, 1.6 * K])), *(a1 + np.array([0, 1.6 * K])), *a1)
            g.set_source_rgba(1, 1, 1, 0.7); g.set_line_width(0.32 * K); g.stroke()
        _BREAST['m'] = blur(pen.array(), 0.3 * K)[..., 3] * M['body']
    return _BREAST['m']

def head_local_v():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dx = xx / K - EYE[0]; dy = yy / K - EYE[1]
    return (dx * HD[0] + dy * HD[1]) / HS, (dx * HN[0] + dy * HN[1]) / HS

def fire_heat(M, seed=1):
    union = np.clip(M['wings'] + M['cov'] + M['body'] + M['tail'] + M['neck'] + M['head'] + M['crest'], 0, 1)
    d = sdf(union)
    calm = np.clip(M['head'] + M['crest'], 0, 1)
    dcalm = cv2.distanceTransform((calm < 0.5).astype(np.uint8), cv2.DIST_L2, 5) / K
    amp = 0.25 + 2.85 * smoothstep(0.0, 8.0, dcalm)
    amp = np.minimum(amp, 1.0 + 2.1 * (1 - 0.6 * blur(M['neck'], 1.0 * K)))   # 목은 덜 일렁이게
    amp = amp * (1 - 0.3 * blur(M['tail'], 1.5 * K))                             # 꼬리깃은 모양이 또렷하게
    amp = amp * np.exp(np.minimum(d, 0) / 2.6)                                  # 모양에서 멀어질수록 잦아든다
    n1 = stretched(14, 5, seed, 3.0); wv = stretched(5, 3, seed + 20, 2.0)
    n1 = warp(n1, wv, 3.2 * K)
    n2 = fbm((H // 2, W // 2), cells=46, octaves=3, seed=seed + 7)
    n2 = cv2.resize(n2.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
    nz = amp * (n1 - 0.5) * 2.2 + 0.5 * (amp / 3.1) * (n2 - 0.5)
    nz = np.where(d > 0, np.maximum(nz, -(0.3 + 0.4 * d)), nz)
    s = d + nz
    edge = smoothstep(-1.1, 0.7, s)
    depth = np.clip(d / 5.0, 0, 1)
    heat = edge * (0.38 + 0.47 * depth ** 0.8)
    n3 = warp(stretched(22, 4, seed + 40, 2.6), wv, 2.0 * K)
    heat += (n3 - 0.5) * 0.3 * edge * (1 - 0.7 * calm)
    seam, quill = seams_and_quills()
    bodyk = blur(M['body'], 0.8 * K)
    feat_only = np.clip(1 - 1.15 * bodyk, 0, 1)
    heat *= (1 - 0.42 * seam * (d > 0.3) * feat_only)
    heat *= (1 - 0.5 * breast_scales_mask(M))
    quill = quill * feat_only
    # 몸·목 둘레 그늘: 날개 뿌리·꼬리 뿌리가 몸 뒤로 들어간 것처럼 (몸이 날개와 따로 보이게)
    bn = np.clip(M['body'] + M['neck'], 0, 1)
    ring = np.clip(blur(cv2.dilate((bn > 0.5).astype(np.float32), np.ones((int(1.6 * K), int(1.6 * K)), np.uint8)), 0.9 * K) - bn, 0, 1)
    ring *= 1 - np.clip(blur(M['head'] + M['crest'], 1.2 * K) * 2.5, 0, 1)
    heat *= 1 - 0.32 * ring
    heat += 0.1 * quill * edge
    wsh, wrim = wing_light()
    heat *= 1 - 0.22 * wsh
    heat += 0.14 * wrim * edge
    streak = stretched(60, 2, seed + 30, 1.0)
    heat += 0.08 * (streak - 0.5) * (d > 0)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rr = np.hypot(xx / K - 50, (yy / K - 56) * 0.9)
    keep = blur(np.clip(M['head'] + M['crest'] + M['neck'], 0, 1), 2.0 * K)
    heat *= 1 - 0.3 * smoothstep(14, 46, rr) * (1 - keep)
    core = np.exp(-(((xx / K - 50) / 7.0) ** 2 + ((yy / K - 57) / 8.5) ** 2))
    heat += 0.07 * core * edge
    # 머리·볏: 밝게, 정수리 쪽이 더 밝고 멱 쪽은 조금 어둡게 (입체)
    hu, hv = head_local_v()
    shade = np.clip(1 - (hv + 2.5) / 6.5, 0, 1)
    face = np.exp(-(((hu - 0.8) / 3.4) ** 2 + ((hv + 0.2) / 2.6) ** 2))      # 눈·부리 뿌리 둘레가 가장 뜨겁다
    hm = blur(M['head'], 0.35 * K)
    heat += hm * (0.02 + 0.22 * shade + 0.2 * face) - hm * 0.1 * (1 - shade)
    heat += 0.14 * blur(M['crest'], 0.2 * K)
    # 목: 결을 따라 밝은 줄 (불깃 가닥)
    heat += 0.1 * neck_strands() * edge
    return np.clip(heat, 0, 1), d, union

def explosion_heat(seed=3):
    """아래 가운데에서 터져 오르는 큰 불길"""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ex = (xx / K - 50) / 44; ey = (yy / K - 136) / 15
    base = 1 - np.sqrt(ex ** 2 + np.clip(ey, -10, 0) ** 2 + np.clip(ey, 0, 10) ** 2 * 0.2)
    n1 = stretched(16, 5, seed, 3.2); wv = stretched(6, 3, seed + 9, 2.0)
    n1 = warp(n1, wv, 4.0 * K)
    heat = base * 1.25 + (n1 - 0.5) * 1.4
    heat = np.clip(heat * 1.1, 0, 1) ** 1.25
    heat += 0.35 * np.exp(-(((xx / K - 50) / 20) ** 2 + ((yy / K - 137) / 6) ** 2))
    return np.clip(heat, 0, 1)

def background():
    pen = Pen(W, H); g = pen.g
    g.rectangle(0, 0, W, H); g.set_source(rad(g, 50 * K, 66 * K, 4 * K, 98 * K, [(0, '#6E0E07'), (0.45, '#3E0705'), (1, '#120101')])); g.fill()
    bg = pen.array()
    sm = fbm((H // 4, W // 4), cells=4, octaves=5, seed=41)
    sm = cv2.resize(sm.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
    bg[..., :3] *= (0.72 + 0.5 * sm[..., None])
    return bg

def embers(rng, n=110, avoid=None):
    pen = Pen(W, H); g = pen.g
    for i in range(n):
        x = rng.uniform(6, 94); y = rng.uniform(6, 126); sz = rng.uniform(0.16, 0.5)
        if np.hypot(x - HP(0.5, 0.4)[0], y - HP(0.5, 0.4)[1]) < 9: continue
        if avoid is not None and avoid[min(H - 1, int(y * K)), min(W - 1, int(x * K))] > 0.5: continue
        col = '#FFE07A' if rng.random() < 0.45 else '#FF8A2A'
        g.arc(x * K, y * K, sz * K * 2, 0, 2 * math.pi); g.set_source(rad(g, x * K, y * K, 0, sz * K * 2, [(0, hexrgb('#FFF6D0', 1)), (0.3, hexrgb(col, 0.8)), (1, hexrgb(col, 0))])); g.fill()
    return pen.array()

def head_detail():
    """머리 위에 또렷하게: 금빛 부리 · 빛나는 눈 · 눈썹 능선 그늘 · 눈 뒤 줄 · 머리깃 결 (검정 대신 짙은 붉은색)"""
    DK = (0.36, 0.04, 0.01)          # 그늘 색
    pen = Pen(W, H); g = pen.g; head_matrix(g)
    g.set_line_cap(cairo.LINE_CAP_ROUND)
    # 머리깃 결 (밝은 선, 뒤로 흐름)
    for a, c1, c2, b, al in [((1.2, -2.1), (-1.0, -2.6), (-3.4, -2.4), (-5.8, -1.8), 0.22),
                             ((-1.6, 1.0), (-3.0, 1.15), (-4.6, 1.45), (-6.0, 1.8), 0.16),
                             ((-0.2, 2.3), (-2.0, 2.65), (-3.8, 2.75), (-5.6, 2.6), 0.14)]:
        g.move_to(*a); g.curve_to(*c1, *c2, *b); g.set_source_rgba(1, 0.97, 0.84, al); g.set_line_width(0.3); g.stroke()
    # 눈 아래 살짝 꺼진 볼 (입체)
    g.move_to(1.0, 0.62); g.curve_to(0.4, 0.95, -0.6, 0.95, -1.4, 0.55)
    g.set_source_rgba(*DK, 0.22); g.set_line_width(0.3); g.stroke()
    # 윗부리: 금빛, 끝으로 갈수록 짙은 주황
    g.save(); beak_tx(g)
    path_beak_up(g)
    g.set_source(lin(g, 2.2, -1.2, 8.2, 2.6, [(0, '#FFE390'), (0.4, '#FFB83E'), (0.75, '#F78A22'), (1, '#D9540C')])); g.fill_preserve()
    g.save(); g.clip()
    # 둥근 입체: 등은 밝고 옆면 아래(부리 날 쪽)는 짙은 주황
    g.rectangle(1, -3, 9, 7); g.set_source(lin(g, 0, -0.6, 0, 1.7, [(0, (1, 0.95, 0.75, 0.35)), (0.35, (1, 0.8, 0.4, 0)), (1, (0.7, 0.16, 0.02, 0.7))])); g.fill()
    g.restore()
    # 아랫부리 (조금 더 짙게)
    path_beak_low(g); g.set_source(lin(g, 2, 1.6, 6.8, 2.8, [(0, '#E8882E'), (1, '#A63C08')])); g.fill()
    # 입선 · 콧구멍 · 윗부리 등 빛
    g.move_to(0.8, 1.66); g.line_to(2.0, 1.42); g.curve_to(3.9, 1.42, 5.6, 1.75, 6.95, 2.08); g.curve_to(7.5, 2.22, 7.8, 2.6, 7.9, 3.1)
    g.set_source_rgba(*DK, 0.85); g.set_line_width(0.17); g.stroke()
    g.move_to(2.6, -1.6); g.curve_to(4.4, -1.58, 6.6, -1.05, 7.65, -0.02)
    g.set_source_rgba(1, 1, 0.92, 0.55); g.set_line_width(0.22); g.stroke()
    g.save(); g.translate(3.3, -0.92); g.rotate(math.radians(-10)); g.scale(0.4, 0.15); g.arc(0, 0, 1, 0, 2 * math.pi); g.restore()
    g.set_source_rgba(*DK, 0.75); g.fill()
    g.restore()
    # 눈: 짙은 붉은 눈구멍 안에 흰빛 금색 눈동자
    path_eye(g); g.set_source_rgba(*DK, 1); g.fill()
    g.save(); path_eye(g); g.clip()
    g.arc(0.02, 0.04, 0.52, 0, 2 * math.pi); g.set_source(rad(g, 0.02, 0.04, 0, 0.52, [(0, '#FFFFF4'), (0.5, '#FFE890'), (1, '#FFA21E')])); g.fill()
    g.arc(0.12, 0.06, 0.17, 0, 2 * math.pi); g.set_source_rgba(0.2, 0.01, 0.0, 1); g.fill()
    g.restore()
    # 눈썹 능선: 눈 위를 덮는 그늘 (앞쪽이 낮아 날카롭게) + 능선 위 밝은 선
    g.move_to(1.85, -0.62); g.curve_to(1.1, -0.98, 0.2, -1.1, -0.8, -1.06); g.curve_to(-1.4, -1.02, -1.8, -0.9, -1.95, -0.7)
    g.curve_to(-1.5, -0.5, -1.15, -0.38, -0.85, -0.3); g.curve_to(-0.3, -0.2, 0.55, -0.08, 1.3, 0.12); g.close_path()
    g.set_source_rgba(0.52, 0.07, 0.02, 0.8); g.fill()
    g.move_to(2.2, -1.0); g.curve_to(1.3, -1.38, 0.0, -1.55, -2.1, -1.3)
    g.set_source_rgba(1, 0.98, 0.88, 0.85); g.set_line_width(0.2); g.stroke()
    return pen.array()

def card_back():
    rng = np.random.default_rng(4)
    M = shapes()
    heat, d, union = fire_heat(M)
    ex = explosion_heat()
    heat_all = np.maximum(heat, ex)
    fire = colorize(heat_all)
    over(fire, head_detail())                       # 머리 세부도 불과 함께 번지게
    img = background()
    add(img, fglow(fire, 4.2 * K, 0.55))
    add(img, fglow(fire, 1.3 * K, 0.35, thresh=0.5))
    over(img, fire)
    add(img, embers(rng, avoid=cv2.dilate((union > 0.5).astype(np.uint8), np.ones((int(1.5 * K), int(1.5 * K)), np.uint8))))
    img[..., 3] = 1
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    return img

def frame_preview(img):
    """금테 + 아래 불길 낱장 한 칸을 얹어 게임에서 보일 모습 흉내"""
    out = img.copy()
    pen = Pen(W, H); g = pen.g
    def rr(inset, r):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = r * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    rr(4.5, 5); g.set_source_rgba(0.95, 0.74, 0.36, 1); g.set_line_width(1.1 * K); g.stroke()
    rr(6.6, 3.6); g.set_source_rgba(1, 0.9, 0.62, 0.7); g.set_line_width(0.3 * K); g.stroke()
    fl = np.asarray(Image.open(os.path.join(OUT, 'phoenix', 'flame.webp')).convert('RGBA')).astype(np.float32) / 255
    f0 = fl[:116, :240]; f0[..., :3] *= f0[..., 3:4]
    th = int(24 * K); tw = int(50 * K)
    f0 = cv2.resize(f0, (tw, th), interpolation=cv2.INTER_CUBIC)
    strip = np.zeros_like(out); strip[H - th:, :tw] = f0; strip[H - th:, tw:2 * tw] = f0[:, :W - tw]
    add(out, strip)
    out[..., :3] = np.clip(out[..., :3], 0, 1)
    over(out, pen.array())
    return out

if MODE == 'back':
    import time; t0 = time.time()
    img = card_back()
    print('render', round(time.time() - t0, 1), 's')
    preview(img, '/tmp/art/phx5_back.png')
    print(save(img, 'phoenix/back.webp', size=(450, 630), q=88, alpha=False))
    fp = frame_preview(img)
    preview(fp, '/tmp/art/phx5_card.png')

# ═════ 효과용 조각 (이길 때 날갯짓하며 솟는 불사조) · 플레이어 테두리 ═════
def part_fire(M, keep, head=False):
    """keep 에 든 부분만 불로 칠한다 (배경 없이, 빛 번짐 포함, 미리 곱한 RGBA).
    배경이 밝아도 지저분하지 않게, 식은 가장자리는 검붉게 남기지 않고 투명하게 사라진다"""
    M2 = {k: (M[k] if k in keep else np.zeros_like(M[k])) for k in M}
    heat, d, union = fire_heat(M2)
    fire = colorize(heat, k_alpha=3.4, a0=0.12)
    if head: over(fire, head_detail())
    out = np.zeros_like(fire)
    add(out, fglow(fire, 3.2 * K, 0.5))
    add(out, fglow(fire, 1.0 * K, 0.3, thresh=0.5))
    over(out, fire)
    out = np.clip(out, 0, 1)
    out[..., :3] = np.minimum(out[..., :3], out[..., 3:4])
    return out

def crop(img, box):
    x0, y0, x1, y1 = [int(round(v * K)) for v in box]
    return img[y0:y1, x0:x1]

WING_BOX = (5.0, 4.0, 50.0, 73.0)        # 왼날개 (카드 단위). 오른날개는 거울
BODY_BOX = (12.0, 6.0, 88.0, 126.0)      # 몸 · 목 · 머리 · 볏 · 꼬리
PIVOT = (45.6, 51.5)                      # 왼날개 어깨 (돌리는 기준점)

def effect_layers():
    M = shapes()
    xs = np.arange(W)[None, :] / K
    left = (xs < 50).astype(np.float32); right = 1 - left
    ML = dict(M); ML['wings'] = M['wings'] * left; ML['cov'] = M['cov'] * left
    wl = part_fire(ML, ('wings', 'cov'))
    MR = dict(M); MR['wings'] = M['wings'] * right; MR['cov'] = M['cov'] * right
    wr = part_fire(MR, ('wings', 'cov'))
    bd = part_fire(M, ('body', 'tail', 'neck', 'head', 'crest'), head=True)
    out = {}
    s = 0.5   # 저장 크기 = 카드 단위당 6px
    for name, img, box in (('wingL', wl, WING_BOX), ('wingR', wr, (100 - WING_BOX[2], WING_BOX[1], 100 - WING_BOX[0], WING_BOX[3])), ('body', bd, BODY_BOX)):
        c = crop(img, box)
        size = (int(c.shape[1] * s), int(c.shape[0] * s))
        out[name] = save(c, 'phoenix/' + name + '.webp', size=size, q=86)
        preview(c, '/tmp/art/phx5_' + name + '.png')
    # 기준점 (그림 안에서 0~1)
    px = (PIVOT[0] - WING_BOX[0]) / (WING_BOX[2] - WING_BOX[0]); py = (PIVOT[1] - WING_BOX[1]) / (WING_BOX[3] - WING_BOX[1])
    bx = (PIVOT[0] - BODY_BOX[0]) / (BODY_BOX[2] - BODY_BOX[0]); by = (PIVOT[1] - BODY_BOX[1]) / (BODY_BOX[3] - BODY_BOX[1])
    print('wing pivot', round(px, 4), round(py, 4), 'body pivot(L shoulder)', round(bx, 4), round(by, 4))
    print('wing box', WING_BOX, 'body box', BODY_BOX)
    return out

AV_C = (50.0, 50.5); AV_R = 43.5          # 테두리 그림: 이 정사각형 (카드 단위)
AV_HOLE = 0.25                             # 얼굴 구멍 반지름 (그림 너비 대비)
def avatar_art(px=360):
    M = shapes()
    img = part_fire(M, tuple(M.keys()), head=True)
    box = (AV_C[0] - AV_R, AV_C[1] - AV_R, AV_C[0] + AV_R, AV_C[1] + AV_R)
    c = crop(img, box).copy()
    n = c.shape[0]
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
    rr = np.hypot(xx - 0.5, yy - 0.5)
    hole = smoothstep(AV_HOLE - 0.006, AV_HOLE + 0.004, rr)             # 얼굴 자리는 비운다
    bottom = 1 - smoothstep(0.80, 0.99, yy)                               # 아래쪽(이름 자리)은 흐려진다
    c *= (hole * bottom)[..., None]
    p = save(c, 'phoenix/avatar.webp', size=(px, px), q=86)
    preview(c, '/tmp/art/phx5_avatar.png')
    return p

def ring_art(px=360):
    """불길 낱장(가로로 이어지는 불)을 둥글게 말아 얼굴 둘레의 불 고리로"""
    fl = np.asarray(Image.open(os.path.join(OUT, 'phoenix', 'flame.webp')).convert('RGBA')).astype(np.float32) / 255
    f0 = fl[:116, :240].copy(); f0[..., :3] *= f0[..., 3:4]
    strip = np.concatenate([f0, f0, f0, f0], 1)            # 네 번 돌아 한 바퀴
    sh, sw = strip.shape[:2]
    n = px * 2
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    dx = xx / n - 0.5; dy = yy / n - 0.5
    rr = np.hypot(dx, dy); th = (np.arctan2(dy, dx) + math.pi) / (2 * math.pi)
    r0, r1 = AV_HOLE - 0.012, AV_HOLE + 0.085                # 불 뿌리 → 끝
    mx = (th * sw).astype(np.float32) % sw
    my = ((1 - (rr - r0) / (r1 - r0)) * (sh - 1)).astype(np.float32)
    out = np.zeros((n, n, 4), np.float32)
    for ch in range(4):
        out[..., ch] = cv2.remap(np.ascontiguousarray(strip[..., ch]), mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    inside = smoothstep(r0 - 0.004, r0 + 0.01, rr)            # 구멍 안으로는 안 들어간다
    out *= inside[..., None]
    # 고리 바탕: 얼굴 가장자리를 두르는 뜨거운 띠
    band = np.exp(-((rr - (AV_HOLE + 0.004)) / 0.009) ** 2)
    col = np.array([1.0, 0.78, 0.34])
    out[..., :3] += band[..., None] * col * 0.75; out[..., 3] = np.maximum(out[..., 3], band * 0.75)
    out = np.clip(out, 0, 1); out[..., :3] = np.minimum(out[..., :3], out[..., 3:4])
    p = save(out, 'phoenix/ring.webp', size=(px, px), q=86)
    preview(out, '/tmp/art/phx5_ring.png')
    return p

if MODE == 'layers':
    print(effect_layers())
if MODE == 'avatar':
    print(avatar_art()); print(ring_art())

# ═════ 뒷면 아래 불길 낱장 (카드 너비 한 장으로: 가운데 이음매 없이) ═════
def strip_sheet(n=8, w=400, h=97):
    from phoenix import Lattice, fbm_l
    FLw = [Lattice(16 * 2 ** o, 1 * 2 ** o, 140 + o) for o in range(5)]
    WPw = [Lattice(6 * 2 ** o, 1 * 2 ** o, 180 + o) for o in range(3)]
    COLw = Lattice(13, 1, 199)
    def frame(W2, H2, ph):
        yy, xx = np.mgrid[0:H2, 0:W2].astype(np.float32)
        X = xx / W2 * FLw[0].cx; Y = yy / H2 * FLw[0].cy
        hgt = 1 - yy / H2
        t = ph * FLw[0].cy
        wp = fbm_l(WPw, X * 0.6, Y, t, [1, 1, 1])
        nz = fbm_l(FLw, X + (wp - 0.5) * 0.9, Y, t, [1, 1, 1, 1, 1])
        colh = COLw(xx / W2 * COLw.cx, 0 * yy)
        heat = nz * 1.35 - hgt * (1.6 - 0.8 * colh) + 0.3 * np.exp(-hgt * 7)
        heat = np.clip(heat * 1.3, 0, 1) ** 1.25
        stops = [(0.0, (0.1, 0.0, 0.0)), (0.2, (0.55, 0.04, 0.02)), (0.45, (0.95, 0.28, 0.05)), (0.72, (1.0, 0.62, 0.18)), (1.0, (1.0, 0.9, 0.6))]
        c = np.zeros((H2, W2, 4), np.float32)
        for ch in range(3): c[..., ch] = np.interp(heat, [s_[0] for s_ in stops], [s_[1][ch] for s_ in stops])
        a = np.clip(heat * 2.6, 0, 1)
        c[..., :3] *= a[..., None]; c[..., 3] = a
        return c
    frames = [cv2.resize(frame(w * 2, h * 2, i / n), (w, h), interpolation=cv2.INTER_AREA) for i in range(n)]
    sh = sheet(frames, n)          # 한 줄로 (위아래 칸이 번져 보이는 가는 선이 생기지 않게)
    p = save(sh, 'phoenix/strip.webp', q=84)
    preview(sh, '/tmp/art/phx5_strip.png')
    return p

if MODE == 'strip':
    print(strip_sheet())
