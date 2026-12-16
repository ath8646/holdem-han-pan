# 불사조 세트 그림 (첫 판): 지금은 접을 때 타들어 가는 낱장(burn.webp · burnedge.webp)만 이 파일로 만든다 → python3 phoenix.py burn
# 뒷면 · 날개/몸 · 캐릭터 테두리 · 불길 띠는 phoenix5.py (사용자가 고른 5안). 여기의 back/layers/avatar 는 쓰지 않는다.
import sys, math
import numpy as np
from lib import *

K = 12  # 1200×1680 으로 그린다
W, H = 100 * K, 140 * K

def P(x, y): return np.array([x * K, y * K], float)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ───── 불꽃 깃털: 밑동에서 끝(T)으로 휘며 가늘어지고, 가장자리가 불꽃처럼 일렁인다 ─────
def flame_shape(B, T, Wd, bend=0.0, curl=0.0, wave=0.18, wig=0.25, seed=0, n=72, peak=0.28):
    r = np.random.default_rng(seed)
    t = np.linspace(0, 1, n)
    d = T - B; L = np.linalg.norm(d); a0 = math.atan2(d[1], d[0])
    # 휘는 정도를 따라 방향을 돌리며 이어 붙이고, 끝이 T 에 닿게 맞춘다
    a = a0 + bend * (t - 0.5) + curl * sstep(0.6, 1, t)
    step = np.stack([np.cos(a), np.sin(a)], 1)
    pts = np.concatenate([[[0, 0]], np.cumsum(step[:-1], 0)], 0)
    end = pts[-1]
    rot = math.atan2(d[1], d[0]) - math.atan2(end[1], end[0]); sc = L / (np.linalg.norm(end) + 1e-9)
    c, s = math.cos(rot), math.sin(rot)
    pts = (pts @ np.array([[c, s], [-s, c]])) * sc + B
    nrm = normals(pts)
    ph = r.uniform(0, 6.28, 4)
    pts = pts + nrm * (np.sin(2 * np.pi * 1.4 * t + ph[0]) * Wd * wig * t)[:, None]
    base = np.where(t < peak, (t / peak) ** 0.55, (1 - (t - peak) / (1 - peak)) ** 1.25)
    w = Wd * (0.25 + 0.75 * base)
    wl = w * (1 + wave * np.sin(2 * np.pi * 3.1 * t + ph[1]) * t) / 2
    wr = w * (1 + wave * np.sin(2 * np.pi * 2.7 * t + ph[2]) * t) / 2
    left = pts + nrm * wl[:, None]; right = pts - nrm * wr[:, None]
    return pts, np.concatenate([left, right[::-1]], 0), w

def paint_flame(g, B, T, Wd, cols, bend=0.0, curl=0.0, seed=0, wave=0.18, wig=0.25, edge='#2A0402', ealpha=0.7, glowA=0.32, rachis=True, barbs=True):
    pts, ol, w = flame_shape(B, T, Wd, bend, curl, wave, wig, seed)
    tip, base = pts[-1], pts[0]
    # 바깥 불빛 (넓고 옅게)
    _, olg, _ = flame_shape(B, T, Wd * 1.9, bend, curl, wave * 1.3, wig, seed + 1)
    smooth_poly(g, olg[::3]); g.set_source(lin(g, *base, *tip, [(0, hexrgb(cols[1], glowA)), (1, hexrgb(cols[2], 0))])); g.fill()
    # 어두운 가장자리 → 몸
    smooth_poly(g, ol[::2]); g.set_source_rgba(*hexrgb(edge, ealpha)); g.set_line_width(0.22 * K); g.stroke()
    smooth_poly(g, ol[::2]); g.set_source(lin(g, *base, *tip, [(0, cols[0]), (0.35, cols[1]), (0.8, cols[2]), (1, hexrgb(cols[2], 0.0))])); g.fill()
    if barbs:  # 깃가지 결
        nrm = normals(pts)
        for i in range(5, int(len(pts) * 0.8), 3):
            for sg in (1, -1):
                p0 = pts[i]; dv = pts[min(len(pts) - 1, i + 6)] - p0; dv /= (np.linalg.norm(dv) + 1e-9)
                q = p0 + nrm[i] * sg * w[i] * 0.46 + dv * w[i] * 0.7
                g.move_to(*p0); g.line_to(*q)
        g.set_source_rgba(*hexrgb(cols[3], 0.22)); g.set_line_width(0.08 * K); g.stroke()
    if rachis:  # 가운데 빛줄기
        m = int(len(pts) * 0.78)
        g.move_to(*pts[0])
        for p in pts[1:m]: g.line_to(*p)
        g.set_source(lin(g, *base, *pts[m], [(0, hexrgb(cols[3], 0.95)), (1, hexrgb(cols[3], 0))])); g.set_line_width(0.15 * K); g.stroke()
    return pts

# 색: 밑동(뜨거움) → 가운데 → 끝(식음) · 깃대 빛
DEEP = ('#FF8A26', '#E3361A', '#6E0C06', '#FFD9A0')
WARM = ('#FFB238', '#FF6A1E', '#A81E0A', '#FFEBB8')
GOLD = ('#FFF3C8', '#FFC43A', '#FF7A1A', '#FFFFFF')

def mirror(p): return np.array([W - p[0], p[1]])


# ───── 빛으로 칠하기: 깃털 하나를 가는 불빛 실 여러 가닥으로 그린다 (더하기로 겹쳐 가운데가 하얗게 달아오른다) ─────
def filaments(g, B, T, Wd, cols, n=22, bend=0.0, curl=0.0, seed=0, wave=0.2, wig=0.3, lw=(0.10, 0.30), alpha=0.32, fray=(0.8, 1.0), start=(0.0, 0.12), body=0.0, shade=0.0):
    r = np.random.default_rng(seed)
    pts, ol, w = flame_shape(B, T, Wd, bend, curl, wave, wig, seed)
    nrm = normals(pts); m = len(pts)
    if shade: SHADE.append((pts, w, shade))
    if body > 0:
        smooth_poly(g, ol[::2]); g.set_source(lin(g, *pts[0], *pts[-1], [(0, hexrgb(cols[0], body)), (0.45, hexrgb(cols[1], body * 0.8)), (1, hexrgb(cols[2], 0))])); g.fill()
    t = np.linspace(0, 1, m)
    for j in range(n):
        o = (j / max(1, n - 1) - 0.5) * 0.95 + r.normal(0, 0.05)
        ph = r.uniform(0, 6.28); fq = r.uniform(1.5, 3.5)
        off = o * w * (1 + 0.18 * np.sin(2 * np.pi * fq * t + ph))
        path = pts + nrm * off[:, None]
        i0 = int(r.uniform(*start) * m); i1 = max(i0 + 4, int(r.uniform(*fray) * (1 - 0.35 * abs(o)) * m))
        seg = path[i0:i1]
        if len(seg) < 3: continue
        g.move_to(*seg[0])
        for q in seg[1:]: g.line_to(*q)
        hot = 1 - abs(o) * 1.6  # 가운데 가닥일수록 뜨겁다
        c0 = cols[0] if hot > 0.4 else cols[1]
        g.set_source(lin(g, *seg[0], *seg[-1], [(0, hexrgb(c0, alpha)), (0.5, hexrgb(cols[1], alpha * 0.85)), (1, hexrgb(cols[2], 0))]))
        g.set_line_width(r.uniform(*lw) * K)
        g.stroke()
    return pts, w

SHADE = []  # (pts, w) 깃털마다 기록 → 그림자 결
def shade_mask():
    pen = Pen(W, H); g = pen.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
    for pts, w, k in SHADE:
        nrm = normals(pts); m = len(pts)
        for sg in (1, -1):
            e = pts + nrm * (sg * w * 0.5)[:, None]
            g.move_to(*e[int(m * 0.12)])
            for q in e[int(m * 0.12) + 1:int(m * 0.85)]: g.line_to(*q)
            g.set_source_rgba(1, 1, 1, k); g.set_line_width(0.5 * K); g.stroke()
    return blur(pen.array(), 0.35 * K)[..., 3]

def addpen():
    pen = Pen(W, H); pen.g.set_operator(cairo.OPERATOR_ADD); pen.g.set_line_cap(cairo.LINE_CAP_ROUND); return pen

def wing_layer(side=1):
    """side=1 왼쪽 날개 (오른쪽은 좌우를 뒤집어 그린다). 더하기로 그린 빛 그림"""
    pen = addpen(); g = pen.g
    M = (lambda p: p) if side == 1 else mirror
    sb = 1 if side == 1 else -1
    root = bez(P(46, 53), P(41.5, 47), P(37, 43), P(31.5, 40), 64)
    layers = [
        (bez(P(47.5, 7.5), P(27, 0.5), P(4, 11), P(3, 58), 64), 16, 6.4, DEEP, 0.6, 0.7, 24, 0.22, 0.16),
        (bez(P(46, 19), P(30, 13), P(12, 24), P(11.5, 57), 64), 13, 5.8, WARM, 0.5, 0.55, 14, 0.13, 0.3),
        (bez(P(45, 33), P(37, 28.5), P(26, 33), P(25, 51), 64), 10, 5.0, GOLD, 0.25, 0.15, 10, 0.12, 0.34),
    ]
    for li, (env, n, wd, cols, bend, curl, nf, al, bdy) in enumerate(layers):
        for i in range(n):
            u = i / (n - 1)
            B = root[int(u * 63 * (0.8 if li == 2 else 1))] + np.array([0.5 * K * li, 0.7 * K * li])
            T = env[int(u * 63)]
            filaments(g, M(B), M(T), wd * K * (1.05 - 0.2 * u), cols, n=nf, bend=sb * (-bend * (0.3 + 0.7 * u)), curl=sb * (curl * (0.4 + 0.6 * u)), seed=li * 50 + i * 3 + (0 if side == 1 else 7), alpha=al, body=bdy, shade=(0.45, 0.85, 1.0)[li])
    return pen.array()

def body_layer():
    """몸통 · 목 · 꼬리 (빛으로) + 머리 (또렷한 모양)"""
    pen = addpen(); g = pen.g
    # 꼬리: 몸 아래에서 S 자로 길게 흘러 불길로 들어간다
    tails = [(-1.0, 42, 7.0, DEEP), (1.0, 42, 7.0, DEEP), (-0.62, 50, 7.6, WARM), (0.62, 50, 7.6, WARM), (-0.27, 57, 8.0, WARM), (0.27, 57, 8.0, WARM), (0.0, 62, 8.6, GOLD)]
    for i, (s_, L, wd, cols) in enumerate(tails):
        B = P(50 + s_ * 4.6, 64 + abs(s_) * 1.5)
        T = P(50 + s_ * 44, 70 + L * (1 - 0.2 * abs(s_)))
        filaments(g, B, T, wd * K, cols, n=24, bend=-s_ * 1.3, curl=s_ * 1.8, seed=200 + i, wave=0.25, wig=0.4, alpha=0.2, fray=(0.62, 1.0), body=0.14)
    # 몸통과 목: 가슴에서 위(목→머리)와 아래(꼬리 밑동)로 흐르는 빛
    spine = np.concatenate([bez(P(50, 69), P(49.4, 63), P(48.6, 57), P(50.2, 51), 40), bez(P(50.2, 51), P(51.2, 44), P(52.6, 36), P(52.2, 29.5), 40)[1:]], 0)
    t = np.linspace(0, 1, len(spine))
    w = K * (np.interp(t, [0, 0.16, 0.42, 0.56, 0.76, 1], [8.5, 13.5, 15.6, 10.6, 7.2, 6.0]))
    nrm = normals(spine)
    smooth_poly(g, ribbon(spine, w)[::2]); g.set_source(lin(g, *spine[0], *spine[-1], [(0, hexrgb('#FF8A26', 0.14)), (0.45, hexrgb('#FFC24A', 0.2)), (1, hexrgb('#FFB23A', 0.2))])); g.fill()
    r = np.random.default_rng(42)
    for j in range(90):
        o = (j / 89 - 0.5) * 0.92
        ph = r.uniform(0, 6.28)
        path = spine + nrm * (o * w * (1 + 0.08 * np.sin(2 * np.pi * 2 * t + ph)))[:, None]
        i0 = int(r.uniform(0, 0.2) * len(path)); i1 = int(r.uniform(0.75, 1.0) * len(path))
        g.move_to(*path[i0])
        for q in path[i0 + 1:i1]: g.line_to(*q)
        hot = 1 - abs(o) * 2
        g.set_source(lin(g, *spine[0], *spine[-1], [(0, hexrgb('#FF8A26', 0.16)), (0.4, hexrgb('#FFE2A0' if hot > 0.3 else '#FFB23A', 0.22)), (1, hexrgb('#FFB23A', 0.2))]))
        g.set_line_width(r.uniform(0.12, 0.34) * K); g.stroke()
    # 가슴의 뜨거운 속
    g.arc(*P(49.6, 56), 11 * K, 0, 2 * math.pi)
    g.set_source(rad(g, 49.6 * K, 56 * K, 0, 11 * K, [(0, hexrgb('#FFF2D0', 0.55)), (0.4, hexrgb('#FFC24A', 0.25)), (1, hexrgb('#FF8A26', 0))])); g.fill()
    # 볏: 정수리에서 뒤로·위로 길게 휘날리는 불꽃
    for i, (T, wd, cu) in enumerate([((58.5, 8.0), 2.8, -1.0), ((64.0, 13.5), 2.8, -1.0), ((65.0, 21.0), 2.4, -0.8), ((61.0, 27.5), 1.9, -0.6)]):
        filaments(g, HP(-3.4, -2.3), P(*T), wd * K, ('#FFE9A8', '#FF9A2E', '#C02A0C', '#FFFFFF'), n=12, bend=-0.6, curl=cu * 1.3, seed=300 + i, wave=0.25, wig=0.4, alpha=0.2, body=0.08)
    return pen.array(), None

# ───── 머리: 불꽃 모양의 날렵한 머리. 불 결로 채우고, 뒤쪽은 목의 불꽃 가닥으로 풀어진다 ─────
HC = np.array([46.0, 24.6]); HA = math.radians(-156); HS = 1.32   # 머리 가운데 · 부리가 보는 방향(왼쪽 조금 위) · 크기
HD = np.array([math.cos(HA), math.sin(HA)]); HN = np.array([HD[1], -HD[0]])   # HN: 머리의 '아래' 쪽
def HP(u, v): q = HC + (HD * u + HN * v) * HS; return P(q[0], q[1])
def head_path(g):
    pts = [(7.4, 0.55), (6.6, -0.15), (4.6, -0.85), (2.6, -1.75), (0.2, -2.45), (-2.4, -2.55), (-4.8, -1.9), (-7.2, -0.6),
           (-8.2, 1.4), (-6.6, 3.0), (-3.6, 3.1), (-0.6, 2.5), (2.2, 1.7), (4.6, 1.05), (6.4, 0.8)]
    smooth_poly(g, np.array([HP(u, v) for u, v in pts]))

def head_layer():
    """머리: 불 결(잡음)로 채운 날렵한 불꽃 머리 + 밝은 위 테 + 가는 불씨 눈"""
    pen = Pen(W, H); g = pen.g
    head_path(g); g.set_source_rgba(1, 1, 1, 1); g.fill()
    m = pen.array()[..., 3]
    inner = blur(m[..., None].repeat(4, 2), 0.9 * K)[..., 0]           # 가장자리 0.5 → 안쪽 1
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u_ = ((xx - HC[0] * K) * HD[0] + (yy - HC[1] * K) * HD[1]) / (K * HS)  # 부리 쪽 + / 뒤통수 쪽 -
    nz = fbm((H, W), cells=60, octaves=4, seed=8)
    heat = np.clip(inner ** 1.4 * 0.92 + (nz - 0.5) * 0.5 + np.clip(u_ / 8, -0.5, 0.4) * 0.22, 0, 1)
    stops = [(0.0, (0.55, 0.06, 0.02)), (0.35, (0.95, 0.32, 0.06)), (0.6, (1.0, 0.62, 0.18)), (0.82, (1.0, 0.86, 0.5)), (1.0, (1.0, 0.98, 0.9))]
    img = np.zeros((H, W, 4), np.float32)
    for ch in range(3): img[..., ch] = np.interp(heat, [q[0] for q in stops], [q[1][ch] for q in stops])
    # 뒤쪽(목으로 풀어지는 곳)은 점점 투명하게
    fade = np.clip((u_ + 8.4) / 4.0, 0, 1)
    ms = blur(m[..., None].repeat(4, 2), 0.22 * K)[..., 0]
    a_ = np.clip(np.maximum(m * 0.0, ms) * fade, 0, 1)
    img[..., :3] *= a_[..., None]; img[..., 3] = a_
    # 위쪽 빛 테 · 부리 끝 · 눈
    pen = Pen(W, H); g = pen.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
    tops = np.array([HP(u, v) for u, v in [(7.2, 0.4), (6.4, -0.25), (4.6, -0.95), (2.6, -1.85), (0.2, -2.5), (-2.4, -2.55), (-4.6, -1.9)]])
    g.move_to(*tops[0])
    for q in tops[1:]: g.line_to(*q)
    g.set_source(lin(g, *tops[0], *tops[-1], [(0, hexrgb('#FFFFFF', 0.95)), (0.6, hexrgb('#FFF0C0', 0.7)), (1, hexrgb('#FFD06A', 0))])); g.set_line_width(0.4 * K); g.stroke()
    # 부리 닫힌 선 (아주 가늘게)
    bl = np.array([HP(u, v) for u, v in [(6.6, 0.55), (5.2, 0.42), (3.6, 0.42)]])
    g.move_to(*bl[0]); g.line_to(*bl[1]); g.line_to(*bl[2]); g.set_source_rgba(*hexrgb('#8A2A08', 0.55)); g.set_line_width(0.12 * K); g.stroke()
    # 눈: 부리 쪽을 향한 가는 틈, 안에 불씨
    e = HC + (HD * 2.0 + HN * (-0.55)) * HS
    g.save(); g.translate(e[0] * K, e[1] * K); g.rotate(HA); g.scale(HS, HS)
    g.move_to(1.25 * K, 0.05 * K); g.curve_to(0.4 * K, -0.55 * K, -0.7 * K, -0.5 * K, -1.35 * K, -0.05 * K); g.curve_to(-0.6 * K, 0.42 * K, 0.4 * K, 0.4 * K, 1.25 * K, 0.05 * K); g.close_path()
    g.set_source_rgba(*hexrgb('#2A0402', 0.95)); g.fill()
    g.arc(0.1 * K, -0.02 * K, 0.3 * K, 0, 2 * math.pi); g.set_source(rad(g, 0.1 * K, 0, 0, 0.3 * K, [(0, '#FFFBEA'), (0.5, '#FFB23A'), (1, hexrgb('#FF6A1A', 0))])); g.fill()
    g.restore()
    over(img, pen.array())
    return img

def head_shadow():
    """머리 둘레를 살짝 어둡게 (뒤의 불꽃과 머리가 갈려 보이게)"""
    pen = Pen(W, H); g = pen.g
    head_path(g); g.set_source_rgba(1, 1, 1, 1); g.fill()
    return blur(pen.array(), 1.0 * K)[..., 3] * 0.8

def head_strands():
    """머리 뒤쪽에서 목·볏으로 풀어지는 불꽃 가닥 (더하기)"""
    pen = addpen(); g = pen.g
    rr = np.random.default_rng(12)
    for j in range(36):
        u0 = rr.uniform(-6.5, -2.0); v0 = rr.uniform(-2.2, 2.6)
        a0 = HP(u0, v0)
        T = HP(u0 - rr.uniform(3, 7), v0 + rr.uniform(-3.5, 1.0) - 1.2)
        pts = bez(a0, a0 + (T - a0) * 0.35 + np.array([0, -0.6 * K]), T + np.array([0.4 * K, 0.6 * K]), T, 20)
        g.move_to(*pts[0])
        for q in pts[1:]: g.line_to(*q)
        g.set_source(lin(g, *pts[0], *pts[-1], [(0, hexrgb('#FFD06A', 0.35)), (1, hexrgb('#FF6A1A', 0))])); g.set_line_width(rr.uniform(0.08, 0.22) * K); g.stroke()
    return pen.array()

def bottom_fire(seed=0, z=0.0, h=40, width=None):
    """아래쪽 불길: 위로 길게 늘린 잡음을 휘게 해서 불꽃 혀가 핥아 오르게 한다"""
    Wd = width or W
    hh = int(h * K)
    yy, xx = np.mgrid[0:hh, 0:Wd].astype(np.float32)
    u = xx / Wd * 7.0; v = yy / hh * 2.2
    warp = fbm3(u * 0.7 + 3, v * 0.9 + z * 1.6, z * 0.5, octaves=3, seed=seed + 3)
    n = fbm3(u * 1.0 + (warp - 0.5) * 1.6, v * 0.85 + z * 2.4, z * 0.8, octaves=5, seed=seed + 9)
    hgt = 1 - yy / hh  # 아래 0 → 위 1
    heat = n * 1.35 - hgt * 1.25 + 0.15
    heat = np.clip(heat * 1.4, 0, 1) ** 1.5
    c = np.zeros((hh, Wd, 4), np.float32)
    stops = [(0.0, (0.15, 0.0, 0.0)), (0.25, (0.62, 0.05, 0.02)), (0.5, (0.98, 0.32, 0.05)), (0.75, (1.0, 0.68, 0.2)), (1.0, (1.0, 0.95, 0.75))]
    for ch in range(3): c[..., ch] = np.interp(heat, [q[0] for q in stops], [q[1][ch] for q in stops])
    a = np.clip(heat * 2.2, 0, 1)
    c[..., :3] *= a[..., None]; c[..., 3] = a
    return c

def background():
    pen = Pen(W, H); g = pen.g
    g.rectangle(0, 0, W, H); g.set_source(lin(g, 0, 0, 0, H, [(0, '#1C0403'), (0.5, '#3A0806'), (1, '#1A0303')])); g.fill()
    g.rectangle(0, 0, W, H); g.set_source(rad(g, 50 * K, 46 * K, 0, 56 * K, [(0, hexrgb('#FFC46A', 0.7)), (0.22, hexrgb('#FF7A2A', 0.45)), (0.55, hexrgb('#A81E0A', 0.2)), (1, hexrgb('#A81E0A', 0))])); g.fill()
    g.rectangle(0, 0, W, H); g.set_source(rad(g, 50 * K, 70 * K, 40 * K, 95 * K, [(0, hexrgb('#000000', 0)), (1, hexrgb('#000000', 0.55))])); g.fill()
    bg = pen.array()
    sm = fbm((H, W), cells=3, octaves=5, seed=11)
    bg[..., :3] *= (0.8 + 0.4 * sm[..., None])
    return bg

def embers(n=80, seed=3, area=(6, 4, 94, 136)):
    pen = Pen(W, H); g = pen.g
    r = np.random.default_rng(seed)
    for i in range(n):
        x = r.uniform(area[0], area[2]); y = area[1] + (area[3] - area[1]) * r.random() ** 0.7
        sz = r.uniform(0.15, 0.5); col = '#FFC24A' if r.random() < 0.45 else '#FF6A1A'
        g.arc(x * K, y * K, sz * K * 2.0, 0, 2 * math.pi); g.set_source(rad(g, x * K, y * K, 0, sz * K * 2.0, [(0, hexrgb('#FFF3C8', 1)), (0.22, hexrgb(col, 0.85)), (1, hexrgb(col, 0))])); g.fill()
    return pen.array()

def compose_bird():
    SHADE.clear()
    wl = wing_layer(1); wr = wing_layer(-1); fil, _ = body_layer()
    light = blank(W, H)
    for L in (wl, wr, fil): add(light, L)
    sh = np.clip(shade_mask(), 0, 1)
    light[..., :3] *= (1 - 0.6 * sh[..., None])
    hs = head_shadow()
    light[..., :3] *= (1 - 0.55 * hs[..., None])
    return light, head_layer(), wl, wr, fil

def burn(light, k=1.15):
    out = light.copy()
    out[..., :3] = 1 - np.exp(-light[..., :3] * k)
    out[..., 3] = np.clip(out[..., :3].max(axis=2), 0, 1)
    return out

def card_back():
    light, head, wl, wr, fil = compose_bird()
    lit = burn(light)
    img = background()
    fire = bottom_fire(seed=5, z=0.3)
    full = blank(W, H); full[H - fire.shape[0]:] = fire
    add(img, glow(full, 30, 0.5))
    add(img, glow(lit, 60, 0.6))
    add(img, lit)
    add(img, glow(lit, 10, 0.45))
    add(img, glow(head, 22, 0.55))
    over(img, head)
    add(img, burn(head_strands(), 1.2))
    add(img, embers())
    img[..., 3] = 1
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    return img

# ───── 낱장 불길 (뒷면 아래에서 계속 움직인다): 세로로 이어지는 잡음을 한 바퀴 올려서 처음과 끝이 맞는다 ─────
def wrap_noise(h, w, cx, cy, seed, offy):
    """가로 cx 칸 · 세로 cy 칸에서 세로로 이어지는(주기 cy) 값 잡음, offy 칸만큼 올려서"""
    r = np.random.default_rng(seed); G = r.random((cy, cx + 1)); G[:, cx] = G[:, 0]
    ys = (np.arange(h) / h * cy * 0.999 + offy) % cy; xs = np.arange(w) / w * cx
    yi = ys.astype(int); xi = xs.astype(int); yf = (ys - yi)[:, None]; xf = (xs - xi)[None, :]
    yf = yf * yf * (3 - 2 * yf); xf = xf * xf * (3 - 2 * xf)
    y1 = (yi + 1) % cy
    a = G[yi][:, xi]; b = G[yi][:, xi + 1]; c = G[y1][:, xi]; d = G[y1][:, xi + 1]
    return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf

class Lattice:
    """가로·세로 모두 이어지는 값 잡음 격자 (cx × cy 칸). 아무 실수 좌표에서나 읽는다."""
    def __init__(self, cx, cy, seed):
        self.cx, self.cy = cx, cy
        self.G = np.random.default_rng(seed).random((cy, cx))
    def __call__(self, X, Y):
        X = np.mod(X, self.cx); Y = np.mod(Y, self.cy)
        xi = X.astype(int); yi = Y.astype(int); xf = X - xi; yf = Y - yi
        xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf)
        x1 = (xi + 1) % self.cx; y1 = (yi + 1) % self.cy; G = self.G
        return (G[yi, xi] * (1 - xf) + G[yi, x1] * xf) * (1 - yf) + (G[y1, xi] * (1 - xf) + G[y1, x1] * xf) * yf

FL = [Lattice(8 * 2 ** o, 1 * 2 ** o, 40 + o) for o in range(5)]   # 불 잡음 (세로로 길쭉하게: 세로 칸이 적다)
WP = [Lattice(3 * 2 ** o, 1 * 2 ** o, 80 + o) for o in range(3)]   # 휘게 하는 잡음
COL = Lattice(7, 1, 99)                                             # 기둥마다 높이가 다르게

def fbm_l(Ls, X, Y, t, speeds):
    acc = 0; amp = 1; tot = 0
    for L, sp in zip(Ls, speeds):
        f = L.cx / Ls[0].cx
        acc = acc + amp * L(X * f, (Y + t * sp) * f); tot += amp; amp *= 0.5
    return acc / tot

def flame_frame(w, h, ph, seed=4):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    X = xx / w * FL[0].cx; Y = yy / h * FL[0].cy
    hgt = 1 - yy / h                       # 아래 0 → 위 1
    t = ph * FL[0].cy                      # 한 바퀴에 한 주기만큼 올라간다 (처음과 끝이 맞는다)
    wp = fbm_l(WP, X * 0.6, Y, t, [1, 1, 1])
    n = fbm_l(FL, X + (wp - 0.5) * 0.9, Y, t, [1, 1, 1, 1, 1])
    colh = COL(xx / w * COL.cx, 0 * yy)
    heat = n * 1.35 - hgt * (1.6 - 0.8 * colh) + 0.3 * np.exp(-hgt * 7)
    heat = np.clip(heat * 1.3, 0, 1) ** 1.25
    stops = [(0.0, (0.1, 0.0, 0.0)), (0.2, (0.55, 0.04, 0.02)), (0.45, (0.95, 0.28, 0.05)), (0.72, (1.0, 0.62, 0.18)), (1.0, (1.0, 0.9, 0.6))]
    c = np.zeros((h, w, 4), np.float32)
    for ch in range(3): c[..., ch] = np.interp(heat, [s_[0] for s_ in stops], [s_[1][ch] for s_ in stops])
    a = np.clip(heat * 2.6, 0, 1)
    c[..., :3] *= a[..., None]; c[..., 3] = a
    return c

def flame_sheet(n=8, w=240, h=116):
    frames = [flame_frame(w * 2, h * 2, i / n) for i in range(n)]
    frames = [cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA) for f in frames]
    return sheet(frames, 4)

# ───── 타들어 가는 가면 낱장: 왼쪽 아래 모서리에서 불이 붙어 오른쪽 위로 번진다 ─────
def burn_sheets(n=16, w=150, h=210):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    diag = (xx / w * 0.8 + (1 - yy / h) * 1.0) / 1.8
    nz = fbm((h, w), cells=4, octaves=5, seed=21)
    T = 0.66 * diag + 0.34 * nz
    T = (T - T.min()) / (T.max() - T.min())
    masks, edges = [], []
    for i in range(n):
        u = -0.06 + 1.14 * i / (n - 1)   # 불이 지나간 곳: T < u
        d = (T - u) / 0.035              # 0 근처가 불의 앞
        vis = np.clip(d + 0.5, 0, 1)     # 남은 종이
        m = np.zeros((h, w, 4), np.float32); m[..., :3] = vis[..., None]; m[..., 3] = vis
        # 불의 앞: 밝은 띠(불꽃) + 그 안쪽의 그을음(어둡게)
        glowb = np.exp(-((T - u) / 0.034) ** 2) * (T > u - 0.05)
        char = np.clip(1 - (T - u) / 0.12, 0, 1) * (T > u)
        e = np.zeros((h, w, 4), np.float32)
        col = np.array([1.0, 0.62, 0.16])
        a = np.clip(glowb * 1.2 + char * 0.55, 0, 1)
        rgb = col[None, None, :] * glowb[..., None] * 1.1 + np.array([0.12, 0.03, 0.01])[None, None, :] * (char * (1 - glowb))[..., None]
        e[..., :3] = np.clip(rgb, 0, 1) * 1.0; e[..., 3] = a
        e[..., :3] = e[..., :3]  # 미리 곱한 값
        masks.append(m); edges.append(e)
    return sheet(masks, 4), sheet(edges, 4)

# ───── 이기기 효과용: 날개 둘과 몸(머리·꼬리)을 따로. 어깨가 기준점이다 ─────
def effect_layers():
    SHADE.clear()
    wl = wing_layer(1); wr = wing_layer(-1); fil, _ = body_layer()
    sh = np.clip(shade_mask(), 0, 1)
    head = head_layer()
    out = {}
    for name, L, box in (('wingL', wl, (0, 0, 50, 62)), ('wingR', wr, (50, 0, 100, 62))):
        lit = burn(L * (1 - 0.6 * sh)[..., None].astype(np.float32))
        img = lit.copy(); add(img, glow(lit, 14, 0.5))
        x0, y0, x1, y1 = [v * K for v in box]
        out[name] = img[int(y0):int(y1), int(x0):int(x1)]
    fl = fil.copy(); fl[..., :3] *= (1 - 0.55 * head_shadow()[..., None])
    lit = burn(fl); img = lit.copy(); add(img, glow(lit, 14, 0.5)); add(img, glow(head, 22, 0.55)); over(img, head); add(img, burn(head_strands(), 1.2))
    out['body'] = img[0:int(124 * K), int(26 * K):int(74 * K)]
    return out

# ───── 캐릭터 테두리: 가운데는 비우고(캐릭터 얼굴), 둘레 불 고리 + 양옆으로 솟은 불꽃 날개 + 위의 볏 ─────
def avatar_art(S=600):
    c = S / 2; R = S * 0.27  # 얼굴 반지름 (테두리 상자의 가운데)
    pen = Pen(S, S); g = pen.g; g.set_operator(cairo.OPERATOR_ADD); g.set_line_cap(cairo.LINE_CAP_ROUND)
    rr = np.random.default_rng(9)
    def wing(sign):
        for i in range(13):
            u = i / 12
            a0 = math.radians(180 + 40 - u * 75) if sign < 0 else math.radians(-40 + u * 75)
            B = np.array([c + math.cos(a0) * R * 1.02, c + math.sin(a0) * R * 1.02])
            ang = a0 + sign * (-0.9 + 0.4 * u)
            L = S * (0.24 + 0.12 * math.sin(math.pi * u))
            T = B + np.array([math.cos(ang), math.sin(ang)]) * L + np.array([0, -S * 0.08 * (1 - u)])
            filaments(g, B, T, S * 0.05, (DEEP, WARM, GOLD)[i % 3], n=12, bend=sign * 0.6, curl=sign * 0.9, seed=500 + i + (0 if sign < 0 else 40), alpha=0.34, body=0.12)
    wing(-1); wing(1)
    for i, (dx, L, wd) in enumerate([(-0.07, 0.2, 0.05), (0.0, 0.26, 0.06), (0.07, 0.2, 0.05)]):
        B = np.array([c + dx * S, c - R * 1.05]); T = np.array([c + dx * S * 2.2, c - R * 1.05 - L * S])
        filaments(g, B, T, wd * S, GOLD, n=12, bend=-dx * 6, curl=dx * 8, seed=600 + i, alpha=0.38, body=0.14)
    light = pen.array()
    img = burn(light, 1.3); add(img, glow(img, S * 0.02, 0.6))
    # 가운데 구멍
    yy, xx = np.mgrid[0:S, 0:S]
    hole = np.clip((np.hypot(xx - c, yy - c) - R * 1.0) / (S * 0.006), 0, 1)
    img *= hole[..., None]
    return img

def avatar_ring(S=300):
    """테두리의 불 고리 (돌려서 쓴다): 둘레를 따라 바깥으로 핥는 불꽃"""
    c = S / 2; R = S * 0.36
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    d = np.hypot(xx - c, yy - c); th = np.arctan2(yy - c, xx - c)
    n = np.zeros_like(d)
    for o, (k, a) in enumerate([(9, 1), (18, 0.5), (36, 0.25)]):
        n += a * (0.5 + 0.5 * np.sin(th * k + o * 1.7 + np.sin(th * 3 + o) * 1.5))
    n /= 1.75
    out_ = (d - R) / (S * 0.12)  # 0 = 고리, 1 = 바깥 끝
    heat = np.clip(1 - np.abs(out_ - 0.05) * 3.2 + (n - 0.5) * 1.3 * (out_ > 0), 0, 1) * (d > R * 0.96)
    heat = heat ** 1.3
    stops = [(0.0, (0.2, 0.0, 0.0)), (0.3, (0.75, 0.08, 0.02)), (0.6, (1.0, 0.45, 0.08)), (0.85, (1.0, 0.78, 0.3)), (1.0, (1.0, 0.95, 0.8))]
    img = np.zeros((S, S, 4), np.float32)
    for ch in range(3): img[..., ch] = np.interp(heat, [s_[0] for s_ in stops], [s_[1][ch] for s_ in stops])
    a = np.clip(heat * 2, 0, 1); img[..., :3] *= a[..., None]; img[..., 3] = a
    return img

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'burn'  # 'all' 은 burn 만 (나머지는 phoenix5.py 가 만든 그림을 덮어쓰므로 이름을 꼭 줘야 한다)
    if what == 'old-back':
        img = card_back()
        preview(img, '/tmp/art/phx_back.png')
        print(save(img, 'phoenix/back.webp', size=(300, 420), q=86, alpha=False))
    if what == 'old-flame':
        sh_ = flame_sheet(); preview(sh_, '/tmp/art/phx_flame.png'); print(save(sh_, 'phoenix/flame.webp', q=80))
    if what in ('burn', 'all'):
        m, e = burn_sheets(); preview(e, '/tmp/art/phx_burnedge.png'); preview(m, '/tmp/art/phx_burn.png')
        print(save(m, 'phoenix/burn.webp', q=70)); print(save(e, 'phoenix/burnedge.webp', q=78))
    if what == 'old-fx':
        L = effect_layers()
        for k_, v in L.items():
            h, w = v.shape[:2]; preview(v, '/tmp/art/phx_' + k_ + '.png')
            print(save(v, 'phoenix/' + k_ + '.webp', size=(w // 3, h // 3), q=82))
    if what == 'old-avatar':
        a_ = avatar_art(); preview(a_, '/tmp/art/phx_avatar.png'); print(save(a_, 'phoenix/avatar.webp', size=(200, 200), q=84))
        r_ = avatar_ring(); preview(r_, '/tmp/art/phx_ring.png'); print(save(r_, 'phoenix/ring.webp', size=(150, 150), q=84))
