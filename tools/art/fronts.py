# 카드 앞면 그림 (2026-12-16 친구 의견: "카드 스킨이 뒷면만 화려하다, 앞면도 개성 있게").
# 세트마다 바탕(face.webp, 300×420)을 칠한다. 숫자·무늬는 HTML 로 그 위에 얹으므로(kits/fronts.js),
# 숫자 자리(왼쪽 위)와 큰 무늬 자리(오른쪽 아래)는 차분하게 두고, 그림은 오른쪽 위 · 왼쪽 아래 · 테두리에 둔다.
# 값이 비쌀수록 더 공들인다 (1단계 종이학·눈꽃 → 6단계 블랙홀·불사조·리볼버·월광).
# 움직이는 장식(반딧불·톱니·은하 등)은 따로 작은 그림으로 만들고 CSS 로 움직인다.
#   python3 tools/art/fronts.py [세트 ...]      (없으면 전부)
import sys, math, os
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

PX = 300                       # 저장 크기 300×420 (카드 기준 100×140 의 3배)
K = 2 * PX / 100               # 그리는 배율: 카드 1 단위 = 6px (600×840 으로 그려 반으로 줄인다)
W, H = int(100 * K), int(140 * K)
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
U, V = XX / K, YY / K          # 카드 단위 좌표

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def solid(rgb):
    img = np.zeros((H, W, 4), np.float32); img[..., :3] = rgb; img[..., 3] = 1; return img

def col(h): return np.array(hexrgb(h)[:3], np.float32)

def rbox(u0, v0, u1, v1, r, soft=1.5):
    """둥근 사각형 안쪽 = 1 (부드러운 가장자리)"""
    cx, cy = (u0 + u1) / 2, (v0 + v1) / 2; hx, hy = (u1 - u0) / 2 - r, (v1 - v0) / 2 - r
    dx = np.maximum(np.abs(U - cx) - hx, 0); dy = np.maximum(np.abs(V - cy) - hy, 0)
    d = np.hypot(dx, dy) - r
    return 1 - smoothstep(-soft, soft, d)

# 숫자 자리와 큰 무늬 자리 (그림을 차분하게 두는 곳)
def zones(soft=4):
    return np.maximum(rbox(5, 1, 44, 86, 8, soft), rbox(39, 79, 95, 135, 10, soft))

def calm(img, base=None, k=0.7, soft=4, r=7):
    """숫자·무늬 자리의 바탕 무늬를 흐려(그 자리의 평균 색은 그대로) 글자가 또렷하게. base 를 주면 그 색으로 조금 더 당긴다."""
    m = zones(soft)[..., None] * k
    bl = cv2.GaussianBlur(img[..., :3], (0, 0), r * K)
    if base is not None: bl = bl * 0.8 + np.asarray(base, np.float32) * 0.2
    img[..., :3] = img[..., :3] * (1 - m) + bl * m
    return img

def frame(g, inset, rad, w, rgba, dash=None):
    x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
    g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
    g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    g.set_source_rgba(*rgba); g.set_line_width(w * K)
    if dash: g.set_dash([d * K for d in dash])
    g.stroke(); g.set_dash([])

def lum(rgb):
    c = np.where(rgb <= 0.03928, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]

def contrast(img, ink, red, name):
    """글자 자리 바탕과 숫자색(ink)·빨간 무늬색(red)의 명암비 (가장 나쁜 쪽 바탕 기준)"""
    z = np.maximum(rbox(9, 3, 44, 82, 4, 0.5), rbox(41, 81, 91, 131, 6, 0.5)) > 0.5  # 숫자 · 작은 무늬 · 큰 무늬가 실제로 놓이는 곳
    L = lum(np.clip(img[..., :3], 0, 1))[z]
    li, lr = lum(col(ink)), lum(col(red))
    out = []
    for c, need in ((li, 4.5), (lr, 3.0)):
        worst = np.percentile(L, 3) if c < np.median(L) else np.percentile(L, 97)  # 글자보다 어두운 바탕이면 가장 밝은 곳, 밝은 바탕이면 가장 어두운 곳
        if c < np.median(L): worst = np.percentile(L, 3)
        else: worst = np.percentile(L, 97)
        hi, lo = max(c, worst), min(c, worst)
        out.append(round((hi + 0.05) / (lo + 0.05), 2))
    print(f'  {name}: 명암비 숫자 {out[0]} (4.5 이상) · 빨강 {out[1]} (3 이상)')
    return out

def finish(img, name, ink, red, q=86, under=None):
    """under: 바탕이 비치는(투명한) 앞면이면 글자 자리 명암비를 잴 때 깔 색 (투명한 채로 저장한다)"""
    if under is None:
        img[..., :3] = np.clip(img[..., :3], 0, 1); img[..., 3] = 1
        contrast(img, ink, red, name)
    else:
        img[..., :3] = np.clip(img[..., :3], 0, img[..., 3:4]); img[..., 3] = np.clip(img[..., 3], 0, 1)
        chk = img.copy(); chk[..., :3] += np.asarray(under, np.float32) * (1 - img[..., 3:4]); chk[..., 3] = 1
        contrast(chk, ink, red, name)
    preview(img, f'/tmp/art/f_{name}.png')
    return save(img, f'{name}/face.webp', size=(PX, int(PX * 1.4)), q=q, alpha=under is not None)

def shadow_of(layer, dx, dy, r, k):
    a = cv2.GaussianBlur(layer[..., 3], (0, 0), r * K)
    M = np.float32([[1, 0, dx * K], [0, 1, dy * K]])
    return cv2.warpAffine(a, M, (W, H)) * k

def paper_fiber(seed, sx=2.2, sy=0.18):
    f = cv2.GaussianBlur(np.random.default_rng(seed).random((H, W)).astype(np.float32), (0, 0), sigmaX=K * sx, sigmaY=K * sy)
    return (f - f.mean()) / (f.std() + 1e-6)

# ═════════ 1단계 ═════════

def crane():
    """종이학 (30): 한지 바탕에 접었다 편 자국, 붉은 두 줄 테, 오른쪽 위 붉은 종이학, 왼쪽 아래 낙관"""
    base = col('#F8F1E1')
    fib = paper_fiber(11)
    blot = fbm((H, W), 4, 4, 12)
    img = solid(base)
    img[..., :3] = base * (0.975 + 0.05 * blot[..., None]) + fib[..., None] * 0.006 + (fbm((H, W), 70, 2, 13)[..., None] - 0.5) * 0.03
    # 접었다 편 자국 (학을 접을 때 생기는 대각선·십자 자국): 아주 옅게
    for (a, b, c0, s) in [(1, -100 / 140, 0, 1), (1, 100 / 140, -100, -1), (1, 0, -50, 1), (0, 1, -70, -1), (1, -1, -30, 1), (1, 1, -130, -1)]:
        d = (a * U + b * V + c0) / math.hypot(a, b)
        img[..., :3] += (np.exp(-(d / 0.3) ** 2) * 0.035 * s - np.exp(-((d - 0.6 * s) / 0.5) ** 2) * 0.012)[..., None]
    r = np.hypot((U - 50) / 64, (V - 70) / 86)
    img[..., :3] *= (1.03 - 0.1 * smoothstep(0.55, 1.15, r))[..., None]
    calm(img, base, 0.55)
    # 붉은 종이학 (오른쪽 위): 뒷면의 학을 작게, 붉은 종이로
    cp = Pen(W, H); g = cp.g
    s, ox, oy = 0.42, 74 - 50 * 0.42, 32 - 64 * 0.42
    reds = {1.0: '#E0473B', 0.97: '#D63F33', 0.95: '#CF3B30', 0.93: '#C8372D', 0.9: '#B83026', 0.88: '#AE2C23', 0.86: '#A4291F', 0.82: '#962419'}
    faces = [
        ([(50, 66), (16, 38), (42, 76)], 1.0), ([(50, 66), (42, 76), (32, 60)], 0.9),
        ([(50, 66), (84, 34), (58, 76)], 0.93), ([(50, 66), (58, 76), (68, 58)], 0.82),
        ([(42, 76), (50, 66), (58, 76), (50, 92)], 0.97), ([(42, 76), (50, 92), (46, 82)], 0.86),
        ([(43, 78), (22, 58), (40, 82)], 0.95), ([(22, 58), (15, 63), (24, 62)], 0.88),
        ([(57, 78), (82, 60), (60, 82)], 0.9),
    ]
    for pts, k in faces:
        g.move_to((ox + pts[0][0] * s) * K, (oy + pts[0][1] * s) * K)
        for x, y in pts[1:]: g.line_to((ox + x * s) * K, (oy + y * s) * K)
        g.close_path(); g.set_source_rgba(*hexrgb(reds[k])); g.fill_preserve()
        g.set_source_rgba(0.45, 0.1, 0.07, 0.5); g.set_line_width(0.16 * K); g.set_line_join(cairo.LINE_JOIN_ROUND); g.stroke()
    cm = cp.array()
    img[..., :3] *= (1 - shadow_of(cm, 0.8, 1.6, 1.2, 0.35))[..., None]
    over(img, cm)
    # 테: 붉은 두 줄 + 낙관 (왼쪽 아래: 붉은 네모 안에 흰 학 모양)
    tp = Pen(W, H); g = tp.g
    frame(g, 4.2, 6.5, 0.7, (0.78, 0.22, 0.18, 0.8)); frame(g, 6.2, 4.6, 0.3, (0.78, 0.22, 0.18, 0.45))
    over(img, tp.array())
    sp = Pen(W, H); g = sp.g
    x0, y0, sz = 10.5, 118.5, 12
    g.new_path(); g.rectangle(x0 * K, y0 * K, sz * K, sz * K); g.set_source_rgba(*hexrgb('#C8372D', 0.95)); g.fill()
    g.set_source_rgba(1, 0.97, 0.92, 1); g.set_line_width(0.95 * K); g.set_line_join(cairo.LINE_JOIN_ROUND); g.set_line_cap(cairo.LINE_CAP_ROUND)
    g.move_to((x0 + 2.4) * K, (y0 + 3.8) * K); g.line_to((x0 + 6) * K, (y0 + 8.6) * K); g.line_to((x0 + 9.6) * K, (y0 + 3.2) * K); g.stroke()
    g.move_to((x0 + 6) * K, (y0 + 8.6) * K); g.line_to((x0 + 6) * K, (y0 + 10) * K); g.stroke()
    st = sp.array()
    grain = (fbm((H, W), 90, 2, 21) > 0.36).astype(np.float32) * 0.85 + 0.15  # 도장 찍힌 결
    st *= grain[..., None]
    over(img, st)
    return finish(img, 'crane', '#2B2622', '#C8372D')

def fern(g, x, y, ang, L, w, depth, rng, col_rgba):
    """서리 가지 (가지가 갈라지며 가늘어진다)"""
    if depth == 0 or L < 0.8: return
    x2, y2 = x + math.cos(ang) * L, y + math.sin(ang) * L
    g.set_source_rgba(*col_rgba); g.set_line_width(max(0.12, w) * K); g.set_line_cap(cairo.LINE_CAP_ROUND)
    g.move_to(x * K, y * K); g.line_to(x2 * K, y2 * K); g.stroke()
    n = 3 + int(rng.integers(0, 2))
    for i in range(1, n + 1):
        t = i / (n + 1); px, py = x + (x2 - x) * t, y + (y2 - y) * t
        for sd in (-1, 1):
            fern(g, px, py, ang + sd * (0.9 + rng.uniform(-0.15, 0.15)), L * (0.42 - 0.12 * t) * rng.uniform(0.8, 1.1), w * 0.6, depth - 1, rng, col_rgba)
    fern(g, x2, y2, ang + rng.uniform(-0.2, 0.2), L * 0.55, w * 0.75, depth - 1, rng, col_rgba)

def snowflake(g, cx, cy, R, w, rgba):
    g.set_source_rgba(*rgba); g.set_line_cap(cairo.LINE_CAP_ROUND); g.set_line_join(cairo.LINE_JOIN_ROUND)
    for i in range(6):
        a = i * math.pi / 3 - math.pi / 2; ca, sa = math.cos(a), math.sin(a)
        def P(t, o): return ((cx + ca * t * R - sa * o * R) * K, (cy + sa * t * R + ca * o * R) * K)
        g.set_line_width(w * K); g.move_to(*P(0.12, 0)); g.line_to(*P(1.0, 0)); g.stroke()
        for t, l in ((0.42, 0.3), (0.68, 0.22)):
            g.set_line_width(w * 0.75 * K)
            for sd in (-1, 1): g.move_to(*P(t, 0)); g.line_to(*P(t + l * 0.62, sd * l * 0.78)); g.stroke()
        g.set_line_width(w * 0.6 * K); g.move_to(*P(0.9, -0.08)); g.line_to(*P(1.0, 0)); g.line_to(*P(0.9, 0.08)); g.stroke()
    g.set_line_width(w * 0.7 * K); g.new_path()
    for i in range(7):
        a = i * math.pi / 3 - math.pi / 2
        (g.move_to if i == 0 else g.line_to)((cx + math.cos(a) * R * 0.16) * K, (cy + math.sin(a) * R * 0.16) * K)
    g.stroke()

def frost():
    """눈꽃 (60): 서리 낀 얼음판, 모서리에서 자라는 서리 가지, 오른쪽 위 파란 눈꽃 결정"""
    t = np.clip((U * 0.6 + V * 0.8) / 150, 0, 1)
    img = solid(col('#FFFFFF'))
    img[..., :3] = col('#FBFEFF') * (1 - t[..., None]) + col('#CFEAF8') * t[..., None]
    cloud = fbm((H, W), 5, 5, 31)
    img[..., :3] += (cloud[..., None] - 0.5) * np.array([0.05, 0.04, 0.02])
    # 가는 긁힘 (얼음 표면)
    sp = Pen(W, H); g = sp.g; rng = np.random.default_rng(5)
    for _ in range(26):
        x, y = rng.uniform(0, 100), rng.uniform(0, 140); a = rng.uniform(-0.6, 0.6) + (math.pi / 4 if rng.random() < 0.5 else -math.pi / 4)
        L = rng.uniform(6, 22); g.set_source_rgba(1, 1, 1, rng.uniform(0.25, 0.55)); g.set_line_width(0.12 * K)
        g.move_to(x * K, y * K); g.line_to((x + math.cos(a) * L) * K, (y + math.sin(a) * L) * K); g.stroke()
    over(img, sp.array())
    calm(img, col('#F4FAFE'), 0.6)
    # 서리 가지: 네 모서리에서 (오른쪽 위·왼쪽 아래가 크다)
    fp = Pen(W, H); g = fp.g; rng = np.random.default_rng(7)
    for (x, y, a, L) in [(100, 0, math.pi * 0.78, 15), (97, 3, math.pi * 0.62, 10), (0, 140, -math.pi * 0.28, 15), (3, 137, -math.pi * 0.42, 10), (0, 0, math.pi * 0.25, 7), (100, 140, -math.pi * 0.75, 8)]:
        fern(g, x, y, a, L, 0.55, 4, rng, (1, 1, 1, 0.9))
    fr = fp.array()
    gl = glow(fr, 2.2 * K, 0.9)
    gl[..., :3] *= np.array([0.45, 0.75, 1.0]); img[..., :3] = img[..., :3] * (1 - gl[..., 3:4] * 0.35) + gl[..., :3] * 0.35
    edge = fr.copy(); edge[..., :3] = col('#7CC3E8') * edge[..., 3:4]
    over(img, shift(edge, 0.25, 0.3)); over(img, fr)
    # 오른쪽 위 눈꽃: 파란 빛 + 흰 결정
    sn = Pen(W, H); g = sn.g
    snowflake(g, 74, 30, 15, 1.5, (1, 1, 1, 1))
    flake = sn.array()
    hal = glow(flake, 3.2 * K, 1.4); hal[..., :3] = col('#3FA3D8') * hal[..., 3:4]
    img[..., :3] = img[..., :3] * (1 - hal[..., 3:4] * 0.75) + hal[..., :3] * 0.75
    sb = Pen(W, H); snowflake(sb.g, 74, 30, 15, 2.6, hexrgb('#2B86C4', 0.85)); over(img, sb.array())
    over(img, flake)
    tp = Pen(W, H); g = tp.g
    frame(g, 4.2, 6.5, 0.8, hexrgb('#8CC9E6', 0.95)); frame(g, 5.8, 5, 0.35, (1, 1, 1, 0.9))
    over(img, tp.array())
    return finish(img, 'frost', '#12355B', '#D3264F')

def shift(layer, dx, dy):
    M = np.float32([[1, 0, dx * K], [0, 1, dy * K]])
    return cv2.warpAffine(layer, M, (W, H))

# ═════════ 2단계 ═════════

def gingham(px_u=3.2):
    """빨강·하양 체크 (가로·세로 줄이 겹치는 곳이 진하다)"""
    a = ((np.floor(U / px_u) % 2) == 0).astype(np.float32); b = ((np.floor(V / px_u) % 2) == 0).astype(np.float32)
    k = a * 0.5 + b * 0.5
    red = col('#E0213A'); white = col('#FFF6F2')
    out = white * (1 - k[..., None] * 0.92) + red * (k[..., None] * 0.92)
    weave = (fbm((H, W), 120, 2, 41)[..., None] - 0.5) * 0.06
    return out + weave

def cherry_pair(g, cx, cy, s):
    """반짝이는 체리 두 알 + 꼭지 + 잎"""
    def berry(x, y, r):
        p = rad(g, x - r * 0.35, y - r * 0.4, r * 0.05, r * 1.15, [(0, '#FF6A6A'), (0.35, '#E01428'), (0.8, '#9A0716'), (1, '#6A0410')])
        g.new_path(); g.arc(x * K, y * K, r * K, 0, 2 * math.pi); g.set_source(p); g.fill()
        g.new_path(); g.save(); g.translate((x - r * 0.38) * K, (y - r * 0.42) * K); g.scale(r * 0.36 * K, r * 0.22 * K); g.arc(0, 0, 1, 0, 2 * math.pi); g.restore()
        g.set_source_rgba(1, 1, 1, 0.85); g.fill()
        g.new_path(); g.arc((x + r * 0.35) * K, (y + r * 0.42) * K, r * 0.12 * K, 0, 2 * math.pi); g.set_source_rgba(1, 0.75, 0.75, 0.5); g.fill()
    g.set_line_cap(cairo.LINE_CAP_ROUND)
    g.set_source_rgba(*hexrgb('#4A7A1E')); g.set_line_width(0.9 * s * K)
    g.move_to((cx - 5 * s) * K, (cy + 4 * s) * K); g.curve_to((cx - 4 * s) * K, (cy - 6 * s) * K, (cx + 1 * s) * K, (cy - 11 * s) * K, (cx + 3 * s) * K, (cy - 13 * s) * K); g.stroke()
    g.move_to((cx + 6 * s) * K, (cy + 5 * s) * K); g.curve_to((cx + 6 * s) * K, (cy - 3 * s) * K, (cx + 4 * s) * K, (cy - 9 * s) * K, (cx + 3 * s) * K, (cy - 13 * s) * K); g.stroke()
    lp = lin(g, (cx + 3 * s) * K, (cy - 13 * s) * K, (cx + 13 * s) * K, (cy - 17 * s) * K, [(0, '#6DBA2C'), (1, '#3E7A16')])
    g.new_path(); g.move_to((cx + 3 * s) * K, (cy - 13 * s) * K); g.curve_to((cx + 7 * s) * K, (cy - 21 * s) * K, (cx + 14 * s) * K, (cy - 19 * s) * K, (cx + 15 * s) * K, (cy - 15 * s) * K)
    g.curve_to((cx + 11 * s) * K, (cy - 11 * s) * K, (cx + 6 * s) * K, (cy - 11 * s) * K, (cx + 3 * s) * K, (cy - 13 * s) * K); g.set_source(lp); g.fill()
    g.set_source_rgba(0.85, 1, 0.7, 0.6); g.set_line_width(0.3 * s * K); g.move_to((cx + 4 * s) * K, (cy - 13.5 * s) * K); g.line_to((cx + 13.5 * s) * K, (cy - 15.5 * s) * K); g.stroke()
    berry(cx - 5 * s, cy + 6 * s, 6.2 * s); berry(cx + 6 * s, cy + 7 * s, 6.2 * s)

def cherry():
    """체리 (90): 크림색 가운데 + 빨강·하양 체크 테 + 흰 레이스 + 오른쪽 위 체리 두 알 + 왼쪽 아래 탄산 거품"""
    base = col('#FFF8F0')
    img = solid(base)
    img[..., :3] += (fbm((H, W), 6, 4, 51)[..., None] - 0.5) * 0.03
    band = 1 - rbox(7.5, 7.5, 92.5, 132.5, 5.5, 0.35)
    gh = gingham()
    img[..., :3] = img[..., :3] * (1 - band[..., None]) + gh * band[..., None]
    # 체크 테 안쪽: 물결 레이스(흰) + 빨간 실선
    lp = Pen(W, H); g = lp.g
    n = 46; pts = []
    x0, y0, x1, y1 = 7.5, 7.5, 92.5, 132.5
    per = 2 * (x1 - x0 + y1 - y0)
    for i in range(int(per / 2.6) + 1):
        d = i * 2.6
        if d < x1 - x0: x, y, nx, ny = x0 + d, y0, 0, 1
        elif d < (x1 - x0) + (y1 - y0): x, y, nx, ny = x1, y0 + d - (x1 - x0), -1, 0
        elif d < 2 * (x1 - x0) + (y1 - y0): x, y, nx, ny = x1 - (d - (x1 - x0) - (y1 - y0)), y1, 0, -1
        else: x, y, nx, ny = x0, y1 - (d - 2 * (x1 - x0) - (y1 - y0)), 1, 0
        g.new_path(); g.arc((x + nx * 0.6) * K, (y + ny * 0.6) * K, 1.25 * K, 0, 2 * math.pi); g.set_source_rgba(1, 0.99, 0.97, 1); g.fill()
    frame(g, 7.5, 5.5, 1.1, (1, 0.99, 0.97, 1))
    frame(g, 9.6, 4.2, 0.35, hexrgb('#E0213A', 0.75))
    lace = lp.array()
    img[..., :3] *= (1 - shadow_of(lace, 0.3, 0.6, 0.6, 0.25))[..., None]
    over(img, lace)
    calm(img, base, 0.6)
    # 체리 (오른쪽 위)
    cp = Pen(W, H); cherry_pair(cp.g, 73, 33, 1.05)
    ch = cp.array()
    img[..., :3] *= (1 - shadow_of(ch, 0.8, 1.4, 1.2, 0.3))[..., None]
    over(img, ch)
    # 탄산 거품 (왼쪽 아래)
    bp = Pen(W, H); g = bp.g; rng = np.random.default_rng(3)
    for (x, y, r) in [(17, 125, 2.6), (23, 118, 1.6), (14, 114, 1.2), (27, 126, 1.1), (20, 108, 0.9), (31, 119, 0.8)]:
        p = rad(g, (x - r * 0.3) * K, (y - r * 0.3) * K, 0, r * K, [(0, (1, 1, 1, 0.0)), (0.75, (1, 0.85, 0.85, 0.35)), (0.92, hexrgb('#E0213A', 0.55)), (1, (1, 1, 1, 0))])
        g.new_path(); g.arc(x * K, y * K, r * K, 0, 2 * math.pi); g.set_source(p); g.fill()
        g.new_path(); g.arc((x - r * 0.35) * K, (y - r * 0.38) * K, r * 0.28 * K, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 0.9); g.fill()
    over(img, bp.array())
    return finish(img, 'cherry', '#3A1F1B', '#D0142C')

def firefly():
    """반딧불 (120): 깊은 밤 숲. 오른쪽 위 달빛, 아래 숲 그림자와 풀잎, 반딧불 빛망울 (움직이는 반딧불은 CSS)"""
    t = np.clip(V / 140, 0, 1)
    img = solid(col('#07161A'))
    img[..., :3] = col('#0C2A2E') * (1 - t[..., None]) + col('#03100F') * t[..., None]
    moon = np.exp(-(((U - 96) / 26) ** 2 + ((V - 2) / 26) ** 2))
    img[..., :3] += moon[..., None] * col('#2E6B66') * 0.55
    img[..., :3] += (fbm((H, W), 4, 4, 61)[..., None] - 0.5) * 0.04
    # 안개 띠 (숲 위)
    mist = np.exp(-((V - 112) / 10) ** 2) * fbm((H, W), 3, 4, 62)
    img[..., :3] += mist[..., None] * col('#1E5A52') * 0.35
    # 숲 그림자 (아래): 뾰족한 나무들
    tp = Pen(W, H); g = tp.g; rng = np.random.default_rng(9)
    for layer, (y0, h0, a) in enumerate([(122, 22, 0.75), (130, 26, 1.0)]):
        x = -4
        while x < 104:
            hh = h0 * rng.uniform(0.6, 1.15); ww = hh * rng.uniform(0.32, 0.42)
            g.new_path(); g.move_to((x - ww / 2) * K, (y0 + 12) * K)
            steps = 5
            for i in range(steps):
                yy = y0 - hh * (i + 1) / steps; xx = ww / 2 * (1 - (i + 0.5) / steps)
                g.line_to((x - xx) * K, (yy + hh / steps * 0.6) * K); g.line_to((x - xx * 0.5) * K, (yy + hh / steps * 0.6) * K)
            g.line_to(x * K, (y0 - hh) * K)
            for i in reversed(range(steps)):
                yy = y0 - hh * (i + 1) / steps; xx = ww / 2 * (1 - (i + 0.5) / steps)
                g.line_to((x + xx * 0.5) * K, (yy + hh / steps * 0.6) * K); g.line_to((x + xx) * K, (yy + hh / steps * 0.6) * K)
            g.line_to((x + ww / 2) * K, (y0 + 12) * K); g.close_path()
            g.set_source_rgba(*(hexrgb('#061C17', a) if layer == 0 else hexrgb('#020B09', a))); g.fill()
            x += ww * rng.uniform(0.55, 0.85)
    trees = tp.array()
    over(img, trees)
    # 풀잎 (왼쪽 아래)
    gp = Pen(W, H); g = gp.g
    for i in range(14):
        x = 4 + i * 2.4 + rng.uniform(-0.8, 0.8); hh = rng.uniform(10, 22); bend = rng.uniform(-4, 4)
        g.move_to(x * K, 141 * K); g.curve_to(x * K, (141 - hh * 0.5) * K, (x + bend * 0.5) * K, (141 - hh * 0.8) * K, (x + bend) * K, (141 - hh) * K)
        g.set_source_rgba(*hexrgb('#0E3A2C', 0.95)); g.set_line_width(0.7 * K); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()
    over(img, gp.array())
    calm(img, col('#071A1B'), 0.55)
    # 반딧불 빛망울 (오른쪽 위 · 왼쪽 아래 · 테두리 근처)
    fp = Pen(W, H); g = fp.g
    for (x, y, r, a) in [(66, 16, 1.0, 1.0), (84, 24, 1.4, 1.0), (76, 44, 0.8, 0.8), (90, 52, 0.7, 0.7), (60, 30, 0.6, 0.6), (14, 96, 0.9, 0.9), (24, 104, 1.2, 1.0), (33, 96, 0.6, 0.7), (9, 112, 0.7, 0.8), (50, 108, 0.6, 0.6)]:
        p = rad(g, x * K, y * K, 0, r * 4 * K, [(0, (0.85, 1, 0.55, a)), (0.18, (0.55, 1, 0.6, a * 0.75)), (1, (0.3, 1, 0.7, 0))])
        g.new_path(); g.arc(x * K, y * K, r * 4 * K, 0, 2 * math.pi); g.set_source(p); g.fill()
    fl = fp.array()
    add(img, fl, 0.9)
    tp = Pen(W, H); g = tp.g
    frame(g, 4.2, 6.5, 0.6, hexrgb('#3FD6B0', 0.55)); frame(g, 5.8, 5, 0.3, hexrgb('#3FD6B0', 0.25))
    over(img, tp.array())
    return finish(img, 'firefly', '#A8FFE6', '#FF8FB0')


# ═════════ 3단계 ═════════

def bolt_path(g, x0, y0, x1, y1, rng, rough=2.2, depth=6):
    """중간점을 흔들어 만든 번개 줄기의 점들"""
    pts = [(x0, y0), (x1, y1)]
    for d in range(depth):
        nxt = [pts[0]]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            mx, my = (ax + bx) / 2, (ay + by) / 2; L = math.hypot(bx - ax, by - ay)
            nx, ny = -(by - ay) / (L + 1e-6), (bx - ax) / (L + 1e-6); o = rng.uniform(-1, 1) * L * 0.28 * (rough / 2.2)
            nxt += [(mx + nx * o, my + ny * o), (bx, by)]
        pts = nxt
    return pts

def stroke_pts(g, pts, w, rgba):
    g.set_source_rgba(*rgba); g.set_line_width(w * K); g.set_line_join(cairo.LINE_JOIN_ROUND); g.set_line_cap(cairo.LINE_CAP_ROUND)
    g.move_to(pts[0][0] * K, pts[0][1] * K)
    for x, y in pts[1:]: g.line_to(x * K, y * K)
    g.stroke()

def bolt(flash=False):
    """번개 (200): 먹구름 바탕, 구름 속 가는 번개, 오른쪽 위 금빛 번개 메달, 금빛 두 줄 테"""
    img = solid(col('#121A33'))
    c1 = fbm((H, W), 3, 6, 71); c2 = fbm((H, W), 7, 5, 72)
    cloud = smoothstep(0.35, 0.8, c1 * 0.7 + c2 * 0.3)
    light = np.exp(-(((U - 78) / 40) ** 2 + ((V - 26) / 40) ** 2))
    img[..., :3] = col('#0E1530') * (1 - cloud[..., None]) + col('#2C3A66') * cloud[..., None]
    img[..., :3] += light[..., None] * cloud[..., None] * col('#3A4E8A') * 0.6
    img[..., :3] *= (0.85 + 0.15 * (1 - smoothstep(0.6, 1.2, np.hypot((U - 50) / 60, (V - 70) / 80))))[..., None]
    calm(img, None, 0.5)
    # 구름 속 번개 (왼쪽 아래 · 오른쪽 가장자리)
    lp = Pen(W, H); g = lp.g; rng = np.random.default_rng(14)
    main = bolt_path(g, 30, 88, 12, 136, rng, 2.4)
    stroke_pts(g, main, 0.55, (0.85, 0.92, 1, 0.95))
    for i in (12, 26, 40):
        x, y = main[i]; br = bolt_path(g, x, y, x + rng.uniform(-14, 8), y + rng.uniform(6, 14), rng, 2.6, 4)
        stroke_pts(g, br, 0.3, (0.75, 0.85, 1, 0.8))
    side = bolt_path(g, 96, 62, 88, 92, rng, 2.4, 5)
    stroke_pts(g, side, 0.35, (0.8, 0.88, 1, 0.75))
    lt = lp.array()
    gl = glow(lt, 2.6 * K, 1.8); gl[..., :3] = col('#7A9BFF') * gl[..., 3:4]
    add(img, gl, 0.7); over(img, lt)
    # 금빛 메달 (오른쪽 위): 고리 두 줄 + 번개
    mp = Pen(W, H); g = mp.g
    cx, cy, R = 74, 30, 13
    gold = lambda: lin(g, (cx - R) * K, (cy - R) * K, (cx + R) * K, (cy + R) * K, [(0, '#FFF1B0'), (0.35, '#F5C542'), (0.7, '#C9941E'), (1, '#8A5A00')])
    g.new_path(); g.arc(cx * K, cy * K, R * K, 0, 2 * math.pi); g.set_source(gold()); g.set_line_width(1.6 * K); g.stroke()
    g.new_path(); g.arc(cx * K, cy * K, (R - 2.3) * K, 0, 2 * math.pi); g.set_source_rgba(*hexrgb('#F5C542', 0.6)); g.set_line_width(0.45 * K); g.stroke()
    bp = [(4.2, -10.5), (-6.5, 1.8), (-0.6, 1.8), (-3.4, 11), (7.2, -2.4), (1.2, -2.4), (5.6, -10.5)]
    g.new_path(); g.move_to((cx + bp[0][0]) * K, (cy + bp[0][1]) * K)
    for x, y in bp[1:]: g.line_to((cx + x) * K, (cy + y) * K)
    g.close_path(); g.set_source(gold()); g.fill_preserve(); g.set_source_rgba(*hexrgb('#5A3A00', 0.8)); g.set_line_width(0.3 * K); g.stroke()
    med = mp.array()
    hal = glow(med, 2.4 * K, 1.2); hal[..., :3] = col('#FFC23A') * hal[..., 3:4]
    add(img, hal, 0.55)
    img[..., :3] *= (1 - shadow_of(med, 0.5, 1.0, 0.8, 0.5))[..., None]
    over(img, med)
    tp = Pen(W, H); g = tp.g
    frame(g, 4.2, 6.5, 0.9, hexrgb('#E8B93A', 0.95)); frame(g, 6.3, 4.6, 0.35, hexrgb('#E8B93A', 0.55))
    over(img, tp.array())
    if flash:  # 번쩍이는 번개 (투명 바탕, CSS 가 잠깐씩 켠다)
        fl = blank(W, H); fp = Pen(W, H); g = fp.g
        stroke_pts(g, main, 1.0, (1, 1, 1, 1)); stroke_pts(g, side, 0.7, (1, 1, 1, 1))
        a = fp.array(); h1 = glow(a, 3.5 * K, 2.2); h1[..., :3] = col('#9DB8FF') * h1[..., 3:4]
        add(fl, h1, 1.0); over(fl, a)
        save(fl, 'bolt/fflash.webp', size=(PX, int(PX * 1.4)), q=80)
    return finish(img, 'bolt', '#F4F6FF', '#FF6A4A')

# ═════════ 6단계 ═════════

def moon_front():
    """월광 (1,200): 흰 진주 바탕, 은 두 줄 테, 오른쪽 위 잎 고리를 두른 둥근 창 속 초승달 밤하늘, 아래쪽 옅은 안개 (움직이는 안개 · 진주빛은 CSS).
    가장자리에는 테 말고 아무것도 두지 않는다 (작은 장식은 카드가 작게 보일 때 먼지처럼 보인다).
    2026-12-16 사용자: "월광은 카드 더 화려하게" → 창 둘레에 달빛 오라와 카드 안쪽으로 뻗는 은 빛살(테에 닿지 않게), 초승달 달무리, 창 속 반짝이는 별 셋"""
    import moon as M
    img = solid(col('#F4F3F7'))
    img[..., :3] = M.pearl(H, W, K, seed=5)
    # 아래 옅은 안개
    fog = np.exp(-((V - 140) / 20) ** 2) * (0.55 + 0.45 * fbm((H, W), 4, 4, 81))
    img[..., :3] = img[..., :3] * (1 - fog[..., None] * 0.5) + col('#BAC6E0') * fog[..., None] * 0.5
    calm(img, None, 0.6)
    cx, cy, R = 73, 29.5, 14.2
    d = np.hypot(U - cx, V - cy)
    # 달빛 오라: 창 둘레에 옅은 푸른 라일락 빛 (은 빛살이 돋보이게)
    aura = np.exp(-((d - 19) / 7) ** 2) * smoothstep(13.5, 19, d)
    img[..., :3] = img[..., :3] * (1 - aura[..., None] * 0.3) + np.array([0.80, 0.84, 0.95]) * aura[..., None] * 0.3
    # 둥근 창 (오른쪽 위): 밤하늘 + 달무리를 두른 초승달 + 별
    m = smoothstep(R + 0.25, R - 0.25, d)
    sky = col('#0A1230')[None, None] * (1 - smoothstep(0, R * 1.3, d))[..., None] + col('#22305C')[None, None] * smoothstep(0, R * 1.2, d)[..., None] * 0.6
    mx, my, mr = cx + 3.0, cy - 2.8, 5.8
    dm = np.hypot(U - mx, V - my)
    sky = sky + col('#6F86C8') * np.exp(-dm / 4.5)[..., None] * 0.45
    rng = np.random.default_rng(12)
    for i in range(22):
        a = rng.uniform(0, 2 * math.pi); rr_ = R * math.sqrt(rng.uniform(0.05, 0.9)); sx, sy = cx + math.cos(a) * rr_, cy + math.sin(a) * rr_
        if math.hypot(sx - mx, sy - my) < mr * 1.5: continue
        s = rng.uniform(0.1, 0.2); sky = sky + np.exp(-((U - sx) ** 2 + (V - sy) ** 2) / (s * s))[..., None] * np.array([0.9, 0.93, 1.0]) * rng.uniform(0.6, 1)
    full = smoothstep(mr + 0.15, mr - 0.15, dm); bite = smoothstep(mr * 0.86 + 0.15, mr * 0.86 - 0.15, np.hypot(U - (mx + 2.0), V - (my - 1.3)))
    cres = np.clip(full - bite, 0, 1)
    sky = sky + np.array([0.6, 0.7, 1.0]) * cv2.GaussianBlur(cres.astype(np.float32), (0, 0), K * 1.3)[..., None] * 0.55  # 달무리
    sky = sky * (1 - cres[..., None]) + col('#F2F4FC') * cres[..., None]
    img[..., :3] = img[..., :3] * (1 - m[..., None]) + sky * m[..., None]
    img[..., :3] *= (1 - 0.35 * smoothstep(R - 1.6, R, d) * m)[..., None]
    # 창 속 반짝이는 네 갈래 별 셋
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    for (sx, sy, L) in [(cx - 7.5, cy - 4.5, 2.0), (cx - 3.5, cy + 7.0, 1.4), (cx + 7.5, cy + 6.0, 1.2)]:
        q = M.star4(sx, sy, L, L * 0.13, minor=0.3) * K
        g.move_to(*q[0])
        for p in q[1:]: g.line_to(*p)
        g.close_path(); g.fill()
    st = pen.array(); gl = glow(st, 1.3 * K, 1.6); gl[..., :3] = np.array([0.7, 0.8, 1.0]) * gl[..., 3:4]
    gl[..., :3] *= m[..., None]; gl[..., 3] *= m
    add(img, gl, 0.8); add(img, st, 1.0)
    # 은 장식 마스크: 두 줄 테 + 창 둘레 고리와 잎 (2026-12-16 사용자: "카드 가에 있는 장식들이 너무 지저분해" → 모서리 넝쿨 · 늘어진 넝쿨을 뺐다)
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    frame(g, 3.8, 6, 0.9, (1, 1, 1, 1)); frame(g, 5.9, 4.4, 0.35, (1, 1, 1, 1))
    g.new_path(); g.arc(cx * K, cy * K, (R + 0.6) * K, 0, 2 * math.pi); g.set_line_width(1.6 * K); g.stroke()
    g.new_path(); g.arc(cx * K, cy * K, (R + 4.6) * K, 0, 2 * math.pi); g.set_line_width(0.45 * K); g.stroke()
    for i in range(16):  # 은 구슬
        a = (i + 0.5) / 16 * 2 * math.pi
        g.new_path(); g.arc((cx + math.cos(a) * (R + 4.6)) * K, (cy + math.sin(a) * (R + 4.6)) * K, 0.62 * K, 0, 2 * math.pi); g.fill()
    for i in range(30):
        a = i / 30 * 2 * math.pi; side = 1 if i % 2 else -1
        x, y = cx + math.cos(a) * (R + 2.6), cy + math.sin(a) * (R + 2.6)
        lf = M.leaf_poly(x, y, a + math.pi / 2 + side * 0.55, 2.3, 0.75) * K
        g.move_to(*lf[0])
        for q in lf[1:]: g.line_to(*q)
        g.close_path(); g.fill()
    mask = pen.array()[..., 3]
    # 은 빛살: 창 둘레에서 바깥으로, 테에 닿지 않게 줄이고 끝으로 갈수록 옅게
    rp = Pen(W, H); rg = rp.g; rg.set_source_rgba(1, 1, 1, 1)
    n, lens, r0 = 44, [7.6, 3.6, 5.6, 3.6], R + 5.5
    for i in range(n):
        a = (i + 0.5) / n * 2 * math.pi; ca, sa = math.cos(a), math.sin(a)
        room = min(t for t in ((91.5 - cx) / ca if ca > 1e-6 else (8.5 - cx) / ca if ca < -1e-6 else 1e9, (131.5 - cy) / sa if sa > 1e-6 else (8.5 - cy) / sa if sa < -1e-6 else 1e9) if t > 0)
        L = min(lens[i % 4], room - r0 - 1.2)
        if L < 1.4: continue
        rib = M.tapered(np.array([[cx + ca * (r0 + L * t), cy + sa * (r0 + L * t)] for t in np.linspace(0, 1, 20)]), 0.5, 0.04) * K
        rg.move_to(*rib[0])
        for q in rib[1:]: rg.line_to(*q)
        rg.close_path(); rg.fill()
    mask = np.maximum(mask, rp.array()[..., 3] * (0.85 - 0.55 * smoothstep(r0, r0 + 8, d)))
    sh = cv2.warpAffine(cv2.GaussianBlur(mask, (0, 0), K * 0.5), np.float32([[1, 0, 0.45 * K], [0, 1, 0.7 * K]]), (W, H))
    img[..., :3] *= (1 - 0.3 * sh)[..., None]
    over(img, M.emboss(mask, K))
    return finish(img, 'moon', '#1A2238', '#B0263F', q=88)


# ═════════ 공용: 그림 조각 붙이기 ═════════
from PIL import Image as _Im
def sprite(rel, size_u, rot=0.0, alpha=1.0, tint=None):
    """세트 그림 조각(투명 webp)을 카드 단위 크기로 읽어 미리 곱한 float RGBA 로"""
    im = _Im.open(os.path.join(OUT, rel)).convert('RGBA')
    w0, h0 = im.size; s = size_u * K / max(w0, h0)
    im = im.resize((max(1, int(w0 * s)), max(1, int(h0 * s))), _Im.LANCZOS)
    if rot: im = im.rotate(rot, resample=_Im.BICUBIC, expand=True)
    a = np.asarray(im).astype(np.float32) / 255
    if tint is not None: a[..., :3] = a[..., :3] * np.asarray(tint, np.float32)
    a[..., 3] *= alpha; a[..., :3] *= a[..., 3:4]
    return a

def put(img, spr, cx, cy, shadow=0.0):
    """그림 조각을 (cx, cy) 가운데에 놓는다"""
    h, w = spr.shape[:2]; x0, y0 = int(cx * K - w / 2), int(cy * K - h / 2)
    lay = blank(W, H)
    xs0, ys0 = max(0, -x0), max(0, -y0); xd0, yd0 = max(0, x0), max(0, y0)
    xs1, ys1 = min(w, W - x0), min(h, H - y0)
    if xs1 <= xs0 or ys1 <= ys0: return img
    lay[yd0:yd0 + (ys1 - ys0), xd0:xd0 + (xs1 - xs0)] = spr[ys0:ys1, xs0:xs1]
    if shadow: img[..., :3] *= (1 - shadow_of(lay, 0.7, 1.3, 1.1, shadow))[..., None]
    return over(img, lay)

def gold_grad(g, x0, y0, x1, y1):
    return lin(g, x0 * K, y0 * K, x1 * K, y1 * K, [(0, '#FFF1B0'), (0.3, '#F5C542'), (0.65, '#C9941E'), (1, '#8A5A00')])

def band(inset0, inset1, r0=7, r1=4):
    """테두리 띠 마스크 (바깥 inset0 ~ 안쪽 inset1)"""
    return rbox(inset0, inset0, 100 - inset0, 140 - inset0, r0, 0.3) * (1 - rbox(inset1, inset1, 100 - inset1, 140 - inset1, r1, 0.3))

def emboss_band(mask, base, hi, lo, k=1.0):
    """마스크 띠를 돋을새김 금속으로 (빛은 왼쪽 위)"""
    h = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), K * 0.45)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3)
    sh = np.clip(-(gx * -0.6 + gy * -0.8) * 1.4, -1, 1)[..., None]
    c = np.asarray(base, np.float32) + np.where(sh > 0, (np.asarray(hi, np.float32) - base) * sh, (base - np.asarray(lo, np.float32)) * sh) * k
    return c

# ═════════ 3단계: 톱니바퀴 ═════════

def gear_front():
    """톱니바퀴 (300): 바랜 설계도 종이, 놋쇠 테와 리벳, 오른쪽 위 도는 톱니(CSS)를 받치는 놋쇠 판, 왼쪽 아래 압력계"""
    base = col('#F1E4C7')
    img = solid(base)
    st = fbm((H, W), 5, 5, 91)
    img[..., :3] = base * (0.96 + 0.07 * st[..., None]) + paper_fiber(92)[..., None] * 0.005
    vig = np.hypot((U - 50) / 58, (V - 70) / 80)
    img[..., :3] = img[..., :3] * (1 - 0.22 * smoothstep(0.55, 1.15, vig))[..., None] + col('#7A4A1A') * (0.12 * smoothstep(0.6, 1.2, vig))[..., None]
    # 설계도 선 (옅게): 톱니 윤곽 · 동심원 · 기준선
    bp = Pen(W, H); g = bp.g; g.set_source_rgba(*hexrgb('#6B4A22', 0.16)); g.set_line_width(0.18 * K)
    for (cx, cy, r, n) in [(30, 104, 22, 18), (70, 70, 14, 12), (16, 40, 11, 10)]:
        pts = []
        for i in range(n * 4):
            a = i / (n * 4) * 2 * math.pi; rr_ = r if (i % 4) in (1, 2) else r * 0.86
            pts.append(((cx + math.cos(a) * rr_) * K, (cy + math.sin(a) * rr_) * K))
        g.move_to(*pts[0])
        for p_ in pts[1:]: g.line_to(*p_)
        g.close_path(); g.stroke()
        for rr_ in (r * 0.55, r * 0.2): g.new_path(); g.arc(cx * K, cy * K, rr_ * K, 0, 2 * math.pi); g.stroke()
    g.set_dash([1.2 * K, 0.8 * K]); g.move_to(0, 70 * K); g.line_to(W, 70 * K); g.move_to(50 * K, 0); g.line_to(50 * K, H); g.stroke(); g.set_dash([])
    over(img, bp.array())
    calm(img, None, 0.55)
    # 놋쇠 테 + 리벳
    bm = band(2.2, 6.2, 7.5, 4)
    brass = emboss_band(bm, col('#C99A3E'), col('#FFE7A8'), col('#5A3A10'))
    grain = (fbm((H, W), 40, 3, 93)[..., None] - 0.5) * 0.08
    img[..., :3] = img[..., :3] * (1 - bm[..., None]) + (brass + grain) * bm[..., None]
    img[..., :3] *= (1 - 0.25 * shadow_of(np.dstack([bm] * 4), 0.0, 0.6, 0.7, 1.0) * (1 - bm))[..., None]
    rp = Pen(W, H); g = rp.g
    for (x, y) in [(4.2, 4.2), (95.8, 4.2), (4.2, 135.8), (95.8, 135.8), (50, 4.2), (50, 135.8), (4.2, 70), (95.8, 70)]:
        p_ = rad(g, (x - 0.4) * K, (y - 0.5) * K, 0, 1.5 * K, [(0, '#FFF6D0'), (0.45, '#D8A84A'), (1, '#6A4512')])
        g.new_path(); g.arc(x * K, y * K, 1.35 * K, 0, 2 * math.pi); g.set_source(p_); g.fill()
    over(img, rp.array())
    # 톱니를 받치는 놋쇠 판 (오른쪽 위, 톱니는 CSS 가 얹어 돌린다)
    pp = Pen(W, H); g = pp.g; cx, cy = 75, 27.5
    g.new_path(); g.arc(cx * K, cy * K, 17.5 * K, 0, 2 * math.pi)
    g.set_source(rad(g, (cx - 4) * K, (cy - 5) * K, 1 * K, 19 * K, [(0, '#E9C878'), (0.6, '#B8862E'), (1, '#6E4A14')])); g.fill()
    g.new_path(); g.arc(cx * K, cy * K, 15.5 * K, 0, 2 * math.pi); g.set_source(rad(g, cx * K, cy * K, 0, 15.5 * K, [(0, '#3A2810'), (1, '#1E1408')])); g.fill()
    for i in range(6):
        a = i / 6 * 2 * math.pi + 0.3; x, y = cx + math.cos(a) * 16.5, cy + math.sin(a) * 16.5
        g.new_path(); g.arc(x * K, y * K, 0.6 * K, 0, 2 * math.pi); g.set_source_rgba(*hexrgb('#FFF0C0', 0.9)); g.fill()
    plate = pp.array()
    img[..., :3] *= (1 - shadow_of(plate, 0.6, 1.2, 1.0, 0.45))[..., None]
    over(img, plate)
    # 압력계 (왼쪽 아래)
    gp = Pen(W, H); g = gp.g; cx, cy, r = 19, 118, 9.5
    g.new_path(); g.arc(cx * K, cy * K, r * K, 0, 2 * math.pi); g.set_source(rad(g, (cx - 2) * K, (cy - 3) * K, 0.5 * K, (r + 1) * K, [(0, '#FFE7A8'), (0.5, '#C99A3E'), (1, '#5A3A10')])); g.fill()
    g.new_path(); g.arc(cx * K, cy * K, (r - 1.6) * K, 0, 2 * math.pi); g.set_source(rad(g, (cx - 1.5) * K, (cy - 2) * K, 0, r * K, [(0, '#FFFBEF'), (1, '#E8DCC0')])); g.fill()
    g.set_source_rgba(*hexrgb('#3A2810', 0.9)); g.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(11):
        a = math.pi * 0.75 + i / 10 * math.pi * 1.5; l = 1.6 if i % 5 == 0 else 0.9
        g.set_line_width((0.35 if i % 5 == 0 else 0.2) * K)
        g.move_to((cx + math.cos(a) * (r - 2.4)) * K, (cy + math.sin(a) * (r - 2.4)) * K); g.line_to((cx + math.cos(a) * (r - 2.4 - l)) * K, (cy + math.sin(a) * (r - 2.4 - l)) * K); g.stroke()
    g.new_path(); g.arc(cx * K, cy * K, (r - 5.2) * K, math.pi * 1.9, math.pi * 2.25); g.set_source_rgba(*hexrgb('#B8281A', 0.85)); g.set_line_width(0.7 * K); g.stroke()
    a = math.pi * 1.62; g.set_source_rgba(*hexrgb('#9B2A1A')); g.set_line_width(0.55 * K)
    g.move_to(cx * K, cy * K); g.line_to((cx + math.cos(a) * (r - 3)) * K, (cy + math.sin(a) * (r - 3)) * K); g.stroke()
    g.new_path(); g.arc(cx * K, cy * K, 0.9 * K, 0, 2 * math.pi); g.set_source_rgba(*hexrgb('#3A2810')); g.fill()
    gauge = gp.array()
    img[..., :3] *= (1 - shadow_of(gauge, 0.6, 1.2, 1.0, 0.4))[..., None]
    over(img, gauge)
    return finish(img, 'gear', '#2A1C10', '#9B2A1A')

# ═════════ 4단계 ═════════

def guilloche_frame(g, inset, amp, waves, n, w, rgba):
    """테두리를 따라 물결치는 선 여러 겹 (지폐 테두리 무늬)"""
    x0, y0, x1, y1 = inset, inset, 100 - inset, 140 - inset
    per = 2 * ((x1 - x0) + (y1 - y0))
    g.set_line_width(w * K); g.set_source_rgba(*rgba)
    for k in range(n):
        ph = k / n * 2 * math.pi; pts = []
        for i in range(0, 900):
            d = i / 900 * per
            if d < x1 - x0: x, y, nx, ny = x0 + d, y0, 0, 1
            elif d < (x1 - x0) + (y1 - y0): x, y, nx, ny = x1, y0 + d - (x1 - x0), -1, 0
            elif d < 2 * (x1 - x0) + (y1 - y0): x, y, nx, ny = x1 - (d - (x1 - x0) - (y1 - y0)), y1, 0, -1
            else: x, y, nx, ny = x0, y1 - (d - 2 * (x1 - x0) - (y1 - y0)), 1, 0
            o = amp * math.sin(d / per * waves * 2 * math.pi + ph)
            pts.append(((x + nx * o) * K, (y + ny * o) * K))
        g.move_to(*pts[0])
        for p_ in pts[1:]: g.line_to(*p_)
        g.close_path(); g.stroke()

def rosette_lines(g, cx, cy, R, rgba, w=0.12):
    """돌림 무늬 (스피로그래프 곡선 여러 겹)"""
    g.set_line_width(w * K); g.set_source_rgba(*rgba)
    for k, (a, b, c) in enumerate([(1.0, 0.24, 9), (0.82, 0.18, 13), (0.62, 0.14, 17), (0.42, 0.1, 11)]):
        for ph in np.linspace(0, 2 * math.pi / c, 5, endpoint=False):
            pts = []
            for t in np.linspace(0, 2 * math.pi, 720):
                r = R * (a - b + b * math.cos(c * t + ph * c)); pts.append(((cx + r * math.cos(t)) * K, (cy + r * math.sin(t)) * K))
            g.move_to(*pts[0])
            for p_ in pts[1:]: g.line_to(*p_)
            g.close_path(); g.stroke()

def engrave_front():
    """판화 (450): 상아빛 지폐 종이, 물결선 테두리(기요셰), 오른쪽 위 돌림 무늬 + 은 메달, 왼쪽 아래 옅은 돌림 무늬"""
    base = col('#FBF8EF')
    img = solid(base)
    img[..., :3] = base * (0.985 + 0.03 * fbm((H, W), 5, 4, 101)[..., None]) + paper_fiber(102)[..., None] * 0.004
    # 아주 옅은 바탕 물결선
    wp = Pen(W, H); g = wp.g; g.set_source_rgba(*hexrgb('#4A5060', 0.07)); g.set_line_width(0.12 * K)
    for j in range(0, 70):
        y = j * 2.0; g.move_to(0, y * K)
        for x in np.linspace(0, 100, 120): g.line_to(x * K, (y + 0.8 * math.sin(x / 7 + j * 0.4)) * K)
        g.stroke()
    over(img, wp.array())
    calm(img, base, 0.75)
    gp = Pen(W, H); g = gp.g
    guilloche_frame(g, 5.2, 1.6, 40, 7, 0.12, hexrgb('#2C3240', 0.75))
    frame(g, 2.8, 7, 0.45, hexrgb('#2C3240', 0.85)); frame(g, 7.6, 3.6, 0.3, hexrgb('#2C3240', 0.7))
    rosette_lines(g, 73, 29, 15, hexrgb('#3A4458', 0.8))
    g.new_path(); g.arc(73 * K, 29 * K, 15.6 * K, 0, 2 * math.pi); g.set_line_width(0.4 * K); g.set_source_rgba(*hexrgb('#2C3240', 0.85)); g.stroke()
    # 왼쪽 아래: 옅은 타원 돌림 무늬 (예전 붉은 인장 대신, 2026-12-16 "빨간색 찍는 거는 별로")
    t = np.linspace(0, 2 * math.pi, 120)
    for i in range(10):
        a = math.pi * i / 10; ca, sa = math.cos(a), math.sin(a)
        xs = 20 + 8 * np.cos(t) * ca - 3 * np.sin(t) * sa; ys = 119 + 8 * np.cos(t) * sa + 3 * np.sin(t) * ca
        g.move_to(xs[0] * K, ys[0] * K)
        for x_, y_ in zip(xs[1:], ys[1:]): g.line_to(x_ * K, y_ * K)
        g.close_path()
    g.set_source_rgba(*hexrgb('#3A4458', 0.45)); g.set_line_width(0.14 * K); g.stroke()
    g.new_path(); g.arc(20 * K, 119 * K, 9.4 * K, 0, 2 * math.pi); g.set_source_rgba(*hexrgb('#2C3240', 0.4)); g.set_line_width(0.3 * K); g.stroke()
    over(img, gp.array())
    # 오른쪽 위 돌림 무늬 가운데: 별을 새긴 은 메달 (뒷면 가운데와 같은 메달)
    put(img, sprite('engrave/medal.webp', 12.5), 73, 29, shadow=0.3)
    return finish(img, 'engrave', '#141414', '#A8102A')

def iridescent(seed, scale=1.0):
    """자개빛: 잡음을 따라 분홍 · 하늘 · 노랑 · 연보라가 흐른다"""
    n = fbm((H, W), int(6 * scale) + 1, 4, seed); m = fbm((H, W), 22, 3, seed + 5)
    hue = (n * 2.4 + m * 0.6 + U / 90) % 1.0
    r = 0.5 + 0.5 * np.cos(2 * math.pi * hue); g_ = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.33)); b = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.66))
    tint = np.dstack([r, g_, b])
    silver = 0.86 + (m[..., None] - 0.5) * 0.2
    return np.clip(silver + (tint - 0.5) * 0.2, 0, 1)

def najeon_front(mask_out=True):
    """자개 (600): 검은 옻칠에 자개 테 · 오른쪽 위 초승달 · 왼쪽 아래 여덟 잎 꽃 둘 · 자개 점 (예전 앞면을 다듬었다, 2026-12-16).
    자개 빛깔은 뒷면과 같은 맑은 자개(najeon.nacre2). 자개 위로 빛이 흐른다(CSS, fmask)"""
    import sys as _s, os as _o
    _s.path.insert(0, _o.path.dirname(__file__))
    from najeon import nacre2, leaf
    img = solid(col('#0B090E'))
    r = np.hypot((U - 42) / 70, (V - 62) / 90)
    img[..., :3] = col('#1A1622') * (1 - smoothstep(0.0, 1.0, r))[..., None] + col('#08070B') * smoothstep(0.0, 1.0, r)[..., None]
    gloss = np.exp(-(((U + V * 0.55) - 60) / 9) ** 2) * 0.06
    img[..., :3] += gloss[..., None]
    calm(img, None, 0.5)
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    # 자개 테 (예전: inset 4.5, 둥글기 8) + 가는 안쪽 테
    frame(g, 4.5, 8, 1.4, (1, 1, 1, 1)); frame(g, 6.9, 5.8, 0.4, (1, 1, 1, 1))
    # 오른쪽 위 초승달
    g.new_path(); g.arc(80 * K, 25 * K, 11 * K, 0, 2 * math.pi); g.fill()
    g.save(); g.set_operator(cairo.OPERATOR_CLEAR); g.new_path(); g.arc(84.6 * K, 21.6 * K, 9.2 * K, 0, 2 * math.pi); g.fill(); g.restore()
    g.set_source_rgba(1, 1, 1, 1)
    # 왼쪽 아래 여덟 잎 꽃 둘 (뒷면 꽃을 작게)
    def flower(cx, cy, R):
        for i in range(8): leaf(g, cx, cy, i * math.pi / 4 + math.pi / 8, R * 0.14, R, R * 0.25, K)
        g.save(); g.set_operator(cairo.OPERATOR_CLEAR); g.new_path(); g.arc(cx * K, cy * K, R * 0.25 * K, 0, 2 * math.pi); g.fill(); g.restore()
        g.set_source_rgba(1, 1, 1, 1); g.new_path(); g.arc(cx * K, cy * K, R * 0.2 * K, 0, 2 * math.pi); g.set_line_width(R * 0.08 * K); g.stroke()
    flower(22, 113, 10.5); flower(35.2, 128.6, 5.6)
    # 자개 점
    for (x, y, r_) in [(62, 13, 1.0), (93, 50, 0.9), (12, 92, 0.85), (70, 40, 0.6), (48, 132, 0.6)]:
        g.new_path(); g.arc(x * K, y * K, r_ * K, 0, 2 * math.pi); g.fill()
    inlay = pen.array()[..., 3]
    pearlc = nacre2(H, W, K, seed=21, cells=500)
    # 박힌 자국: 둘레는 옻칠 속으로 살짝 묻히고, 가장자리는 살짝 어둡게
    sh = cv2.GaussianBlur(inlay, (0, 0), K * 0.35)
    img[..., :3] *= (1 - 0.45 * sh)[..., None]
    edge = inlay - cv2.erode(inlay, np.ones((3, 3), np.uint8))
    pearlc *= (1 - 0.3 * np.clip(edge * 3, 0, 1))[..., None]
    gl = cv2.GaussianBlur(inlay, (0, 0), 1.6 * K)
    img[..., :3] += (gl * 0.06)[..., None] * col('#BFE8FF')
    img[..., :3] = img[..., :3] * (1 - inlay[..., None]) + pearlc * inlay[..., None]
    # 꽃 가운데 자개 점
    sp = Pen(W, H); g = sp.g
    for (cx, cy, R) in ((22, 113, 10.5), (35.2, 128.6, 5.6)):
        g.new_path(); g.arc(cx * K, cy * K, R * 0.09 * K, 0, 2 * math.pi); g.set_source_rgba(0.96, 0.96, 1, 1); g.fill()
    over(img, sp.array())
    if mask_out:  # CSS 빛줄기를 자개에만 보이게 하는 마스크
        m = np.zeros((H, W, 4), np.float32); m[..., 3] = np.clip(inlay, 0, 1); m[..., :3] = m[..., 3:4]
        save(m, 'najeon/fmask.webp', size=(PX // 2, int(PX * 1.4) // 2), q=70)
    return finish(img, 'najeon', '#F4F0FF', '#F2553F')

# ═════════ 5단계 ═════════

def opera_front(spot_out=True):
    """오페라 (750): 크림색 무대 종이, 금빛 액자 테와 모서리 장식, 오른쪽 위 버건디 벨벳 휘장과 금술, 조명, 왼쪽 아래 장미"""
    import moon as M
    base = col('#FBF3E4')
    img = solid(base)
    img[..., :3] = base * (0.975 + 0.04 * fbm((H, W), 4, 4, 121)[..., None]) + paper_fiber(122)[..., None] * 0.004
    spot = np.exp(-(((U - 60) / 34) ** 2 + ((V - 52) / 46) ** 2))
    img[..., :3] += spot[..., None] * col('#FFE9B0') * 0.06
    vig = np.hypot((U - 50) / 58, (V - 70) / 80)
    img[..., :3] *= (1 - 0.14 * smoothstep(0.55, 1.15, vig))[..., None]
    # 무대 바닥 (아래 띠, 나무 결)
    fl = smoothstep(133.2, 134.4, V)
    wood = col('#8A4A24') * (0.85 + 0.25 * fbm((H, W), 2, 4, 123)[..., None]) * (0.9 + 0.1 * np.sin(U * 1.7)[..., None])
    img[..., :3] = img[..., :3] * (1 - fl[..., None]) + wood * fl[..., None]
    calm(img, None, 0.5)
    # 휘장 (오른쪽 위 모서리): 위 가장자리에서 오른쪽 가장자리로 늘어진 벨벳
    vp = Pen(W, H); g = vp.g
    g.new_path(); g.move_to(50 * K, 0); g.line_to(100 * K, 0); g.line_to(100 * K, 52 * K)
    g.curve_to(94 * K, 40 * K, 84 * K, 24 * K, 74 * K, 15 * K); g.curve_to(66 * K, 9 * K, 58 * K, 5 * K, 50 * K, 0); g.close_path()
    g.set_source_rgba(1, 1, 1, 1); g.fill()
    dm = vp.array()[..., 3]
    t = np.clip((U - 50) / 50, 0, 1)
    folds = 0.5 + 0.5 * np.sin((U * 0.9 + V * 0.6) * 0.9 + np.sin(V * 0.15) * 2)
    vel = col('#7A1328') * (0.55 + 0.6 * folds[..., None]) * (0.8 + 0.3 * t[..., None])
    vel += col('#FF6070') * (np.exp(-((folds - 1) / 0.12) ** 2) * 0.12)[..., None]
    sh = shadow_of(np.dstack([dm] * 4), -0.6, 1.4, 1.2, 0.45)
    img[..., :3] *= (1 - sh * (1 - dm))[..., None]
    img[..., :3] = img[..., :3] * (1 - dm[..., None]) + vel * dm[..., None]
    # 금술 (휘장 끝을 따라) + 묶는 끈과 술
    tp = Pen(W, H); g = tp.g
    edge = bez((50, 0), (58, 5), (66, 9), (74, 15), 20).tolist() + bez((74, 15), (84, 24), (94, 40), (100, 52), 24).tolist()[1:]
    g.set_line_width(1.0 * K); g.set_source(gold_grad(g, 50, 0, 100, 52)); g.move_to(edge[0][0] * K, edge[0][1] * K)
    for x, y in edge[1:]: g.line_to(x * K, y * K)
    g.stroke()
    for i in range(0, len(edge), 2):
        x, y = edge[i]; g.set_line_width(0.35 * K); g.move_to(x * K, y * K); g.line_to((x - 0.4) * K, (y + 2.2) * K); g.stroke()
    cx, cy = 92, 40
    g.new_path(); g.arc(cx * K, cy * K, 2.0 * K, 0, 2 * math.pi); g.set_source(gold_grad(g, cx - 2, cy - 2, cx + 2, cy + 2)); g.fill()
    g.new_path(); g.move_to((cx - 1.4) * K, (cy + 1.5) * K); g.line_to((cx - 2.6) * K, (cy + 8.5) * K); g.line_to((cx + 2.6) * K, (cy + 8.5) * K); g.line_to((cx + 1.4) * K, (cy + 1.5) * K); g.close_path(); g.fill()
    over(img, tp.array())
    # 금빛 액자 테 + 모서리 넝쿨
    fm = band(2.6, 5.4, 7, 4.6)
    goldc = emboss_band(fm, col('#D4A64A'), col('#FFF1B8'), col('#6E4A10'))
    img[..., :3] = img[..., :3] * (1 - fm[..., None]) + goldc * fm[..., None]
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    corner = [M.tapered(M.scroll((6.2, 16), (0.2, -1), (16, 10.4), 2.8, math.pi * 1.05, 1, 1.2), 1.1, 0.3),
              M.tapered(M.scroll((6.2, 16), (0.4, 1), (11, 25.5), 2.6, math.pi * 1.0, -1, 1.15), 1.05, 0.3)]
    for poly in corner:
        for fx, fy in ((0, 1), (1, 1), (0, 0)):
            q = M.mirror(poly, fx, fy) * K
            g.move_to(*q[0])
            for p_ in q[1:]: g.line_to(*p_)
            g.close_path(); g.fill()
    mk = pen.array()[..., 3]
    img[..., :3] *= (1 - 0.3 * cv2.warpAffine(cv2.GaussianBlur(mk, (0, 0), K * 0.5), np.float32([[1, 0, 0.4 * K], [0, 1, 0.7 * K]]), (W, H)))[..., None]
    over(img, M.emboss(mk, K, base=(0.83, 0.65, 0.29), hi=(1.0, 0.95, 0.72), shade=(0.43, 0.29, 0.06)))
    put(img, sprite('opera/rose.webp', 17, rot=24), 19, 121, shadow=0.35)
    if spot_out:  # 조명 (투명, CSS 가 은은하게 밝혔다 줄였다)
        sp_ = blank(W, H)
        cone = np.exp(-(((U - 62 - (V - 20) * 0.28) / (10 + V * 0.16)) ** 2)) * smoothstep(8, 30, V) * (1 - smoothstep(90, 132, V))
        sp_[..., :3] = col('#FFF0C8') * cone[..., None] * 0.55; sp_[..., 3] = cone * 0.55
        save(sp_, 'opera/fspot.webp', size=(PX // 2, int(PX * 1.4) // 2), q=70)
    return finish(img, 'opera', '#2A0C14', '#B3122E')

def facets(seed, n=90):
    """낮은 다각형 면 (분홍 · 보라 · 파랑 수정 결)"""
    rng = np.random.default_rng(seed)
    pts = [(0, 0), (100, 0), (0, 140), (100, 140)] + [(rng.uniform(0, 100), rng.uniform(0, 140)) for _ in range(n)]
    pts += [(x, 0) for x in np.linspace(10, 90, 6)] + [(x, 140) for x in np.linspace(10, 90, 6)] + [(0, y) for y in np.linspace(12, 128, 8)] + [(100, y) for y in np.linspace(12, 128, 8)]
    sub = cv2.Subdiv2D((0, 0, 101, 141))
    for p_ in pts: sub.insert((float(p_[0]), float(p_[1])))
    return sub.getTriangleList()

def skull_front(prism_out=True):
    """수정 해골 (900): 옅은 수정 바탕에 깎은 면, 무지갯빛 테, 오른쪽 위 수정 해골, 반짝임 (무지개 빛줄기는 CSS)"""
    img = solid(col('#F7F4FF'))
    tri = facets(131)
    pen = Pen(W, H); g = pen.g; rng = np.random.default_rng(132)
    pal = [col('#FFD6EC'), col('#E3D4FF'), col('#D2E8FF'), col('#F5EEFF'), col('#FFE9F6'), col('#DDF3FF')]
    for t in tri:
        p_ = t.reshape(3, 2)
        if (p_ < -1).any() or (p_[:, 0] > 101).any() or (p_[:, 1] > 141).any(): continue
        c = pal[rng.integers(0, len(pal))]; k = rng.uniform(0.9, 1.04)
        cx_, cy_ = p_.mean(0)
        gr = lin(g, p_[0][0] * K, p_[0][1] * K, p_[2][0] * K, p_[2][1] * K, [(0, tuple(np.clip(c * k * 1.03, 0, 1)) + (1,)), (1, tuple(np.clip(c * k * 0.95, 0, 1)) + (1,))])
        g.move_to(p_[0][0] * K, p_[0][1] * K); g.line_to(p_[1][0] * K, p_[1][1] * K); g.line_to(p_[2][0] * K, p_[2][1] * K); g.close_path()
        g.set_source(gr); g.fill_preserve(); g.set_source_rgba(1, 1, 1, 0.55); g.set_line_width(0.16 * K); g.stroke()
    fac = pen.array()
    edge = 1 - rbox(14, 14, 86, 126, 14, 12)
    img[..., :3] = img[..., :3] * (1 - edge[..., None] * 0.85) + fac[..., :3] * edge[..., None] * 0.85
    img[..., :3] = img[..., :3] * (1 - (1 - edge[..., None]) * 0.35) + fac[..., :3] * ((1 - edge) * 0.35)[..., None]
    calm(img, col('#F7F4FF'), 0.55)
    # 무지갯빛 테
    fm = band(2.4, 4.6, 7, 5)
    hue = ((U + V) / 120) % 1.0
    rainbow = np.dstack([0.5 + 0.5 * np.cos(2 * math.pi * hue), 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.33)), 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.66))])
    prism = 0.55 + rainbow * 0.4
    img[..., :3] = img[..., :3] * (1 - fm[..., None]) + prism * fm[..., None]
    tp = Pen(W, H); frame(tp.g, 5.6, 5, 0.3, hexrgb('#A68BFF', 0.7)); over(img, tp.array())
    # 오른쪽 위 수정 해골 + 뒤 빛
    halo = np.exp(-(((U - 73) / 16) ** 2 + ((V - 30) / 18) ** 2))
    img[..., :3] = img[..., :3] * (1 - halo[..., None] * 0.35) + col('#D8C8FF') * halo[..., None] * 0.35
    put(img, sprite('skull/skull.webp', 38), 73, 30, shadow=0.3)  # 예전 다면체 해골 (그림 틀에 여백이 있어 조금 크게 읽는다)
    # 반짝임
    sp = Pen(W, H); g = sp.g
    for (x, y, r) in [(58, 12, 1.8), (90, 50, 1.4), (15, 112, 1.6), (30, 128, 1.1), (88, 12, 1.0)]:
        g.new_path(); g.move_to(x * K, (y - r * 2) * K)
        for (dx, dy) in [(0.3, -0.3), (2, 0), (0.3, 0.3), (0, 2), (-0.3, 0.3), (-2, 0), (-0.3, -0.3), (0, -2)]:
            g.line_to((x + dx * r) * K, (y + dy * r) * K)
        g.close_path(); g.set_source_rgba(1, 1, 1, 0.95); g.fill()
    sa = sp.array(); hal = glow(sa, 1.4 * K, 1.5); hal[..., :3] = col('#C8A8FF') * hal[..., 3:4]
    add(img, hal, 0.6); over(img, sa)
    return finish(img, 'skull', '#2B1748', '#D61A73')


# ═════════ 6단계 ═════════

def stars(img, n, seed, box=(0, 0, 100, 140), bright=1.0, avoid=None):
    rng = np.random.default_rng(seed); out = np.zeros((H, W), np.float32)
    for _ in range(n):
        x, y = rng.uniform(box[0], box[2]), rng.uniform(box[1], box[3])
        if avoid and avoid(x, y): continue
        s = rng.uniform(0.08, 0.22) * (1.8 if rng.random() < 0.06 else 1)
        x0, x1 = int(max(0, (x - 1.5) * K)), int(min(W, (x + 1.5) * K)); y0, y1 = int(max(0, (y - 1.5) * K)), int(min(H, (y + 1.5) * K))
        out[y0:y1, x0:x1] += np.exp(-(((U[y0:y1, x0:x1] - x) ** 2 + (V[y0:y1, x0:x1] - y) ** 2) / (s * s))) * rng.uniform(0.4, 1.0) * bright
    return out

def hole_front():
    """블랙홀 (1,200): 보랏빛 성운이 낀 깊은 우주, 별, 오른쪽 위 블랙홀 (도는 강착 원반과 빛 고리는 CSS)"""
    img = solid(col('#06040D'))
    n1 = fbm((H, W), 3, 6, 141); n2 = fbm((H, W), 6, 5, 142)
    neb = smoothstep(0.42, 0.85, n1 * 0.65 + n2 * 0.35)
    near = np.exp(-(((U - 73) / 34) ** 2 + ((V - 29) / 34) ** 2))
    img[..., :3] += neb[..., None] * (col('#3A1E6E') * 0.55 + col('#1A2E6A') * 0.3) * (0.45 + 0.55 * near)[..., None]
    img[..., :3] += (smoothstep(0.55, 0.9, n2) * near)[..., None] * col('#6A1E5A') * 0.35
    # 먼 은하 (왼쪽 아래)
    ell = np.exp(-((((U - 20) * 0.94 + (V - 118) * 0.34) / 7) ** 2 + (((V - 118) * 0.94 - (U - 20) * 0.34) / 2.2) ** 2))
    img[..., :3] += ell[..., None] * col('#B8A8FF') * 0.45 + np.exp(-(((U - 20) ** 2 + (V - 118) ** 2) / 1.2))[..., None] * col('#FFF0FF') * 0.6
    calm(img, None, 0.55)
    st = stars(img, 170, 143, avoid=lambda x, y: math.hypot(x - 73, y - 29) < 15)
    img[..., :3] += st[..., None] * np.array([0.92, 0.9, 1.0])
    # 블랙홀 둘레의 빛 무리 (원반 · 고리는 CSS 그림이 얹힌다)
    d = np.hypot(U - 73, V - 29)
    img[..., :3] += (np.exp(-((d - 16) / 5) ** 2) * 0.25)[..., None] * col('#9A6CFF')
    img[..., :3] *= (1 - 0.85 * smoothstep(10, 6, d))[..., None]
    # 끌려가는 별빛 (블랙홀 둘레로 휘어진 줄)
    sp = Pen(W, H); g = sp.g; rng = np.random.default_rng(144)
    for _ in range(14):
        r = rng.uniform(17, 26); a0 = rng.uniform(0, 2 * math.pi); da = rng.uniform(0.15, 0.4)
        g.new_path(); g.arc(73 * K, 29 * K, r * K, a0, a0 + da); g.set_source_rgba(0.85, 0.8, 1, rng.uniform(0.25, 0.6)); g.set_line_width(rng.uniform(0.1, 0.22) * K); g.stroke()
    over(img, sp.array())
    tp = Pen(W, H); g = tp.g
    frame(g, 4.2, 6.5, 0.7, hexrgb('#8A6CFF', 0.9)); frame(g, 6.0, 4.8, 0.3, hexrgb('#FF6FD8', 0.5))
    fr = tp.array(); hal = glow(fr, 1.6 * K, 1.4); hal[..., :3] = col('#A070FF') * hal[..., 3:4]
    add(img, hal, 0.6); over(img, fr)
    return finish(img, 'hole', '#F2EEFF', '#FF4FA0')

def flame_shape(g, x, y, h, w, lean):
    g.new_path(); g.move_to((x - w) * K, y * K)
    g.curve_to((x - w * 1.1) * K, (y - h * 0.45) * K, (x + lean * 0.4 - w * 0.3) * K, (y - h * 0.7) * K, (x + lean) * K, (y - h) * K)
    g.curve_to((x + lean * 0.5 + w * 0.5) * K, (y - h * 0.6) * K, (x + w * 1.2) * K, (y - h * 0.35) * K, (x + w) * K, y * K)
    g.close_path()

def phoenix_front(ember_out=True):
    """불사조 (1,200): 불에 그을려 가장자리가 울퉁불퉁한 따뜻한 종이(타는 테가 빛난다), 오른쪽 위 불꽃 깃털 (불씨 테가 숨 쉬듯 빛나는 건 CSS).
    2026-12-16 사용자: "카드 왼쪽 하단에 불씨(앞면) 저거 없애 줘" → 왼쪽 아래 불길을 뺐다.
    2026-12-16 사용자: "테두리에 검은색 있는 거 제거해 줘. 종이 질감이 더 맛있다" → "종이에서 테두리 검은색 부분은 없애고 종이 울퉁불퉁한 건 유지하라고":
    울퉁불퉁하게 탄 종이 가장자리와 빛나는 불씨 테는 그대로 두고, 그 바깥의 검게 탄 부분은 비워(투명) 테이블이 비친다 — 카드가 탄 종이 한 장처럼 보인다"""
    base = col('#FFF2D8')
    img = solid(base)
    r = np.hypot((U - 50) / 56, (V - 70) / 78)
    img[..., :3] = base * (1 - smoothstep(0.3, 1.1, r)[..., None]) + col('#F5C27E') * smoothstep(0.3, 1.1, r)[..., None]
    img[..., :3] *= (0.97 + 0.05 * fbm((H, W), 5, 4, 151)[..., None])
    # 그을린 가장자리: 울퉁불퉁한 경계(th) 바깥은 탄 자리(char → 투명), 경계 안쪽은 그을린 띠(scorch), 경계에는 불씨 테(rim)
    e = np.minimum(np.minimum(U, 100 - U), np.minimum(V, 140 - V))
    th = 2.0 + 3.0 * fbm((H, W), 9, 5, 152) + 1.6 * fbm((H, W), 30, 3, 153)
    wt = smoothstep(56, 44, U) * smoothstep(16, 11, V)  # 숫자 위쪽은 덜 탄다 (울퉁불퉁함은 남기고 얕게, 경계 없이 이어지게)
    th = th * (1 - wt) + (2.0 + (th - 2.0) * 0.38) * wt
    char = smoothstep(th + 0.25, th - 0.25, e)
    rim = np.exp(-((e - th - 0.35) / 0.45) ** 2) * (0.6 + 0.4 * fbm((H, W), 25, 3, 154))
    scorch = smoothstep(th + 5, th, e) * (1 - char)
    img[..., :3] = img[..., :3] * (1 - scorch[..., None] * 0.55) + col('#8A3A10') * scorch[..., None] * 0.55
    emb = np.zeros((H, W, 4), np.float32)
    emb[..., :3] = col('#FF8A1F') * rim[..., None] * 1.1 + col('#FFD66A') * (rim ** 3)[..., None] * 0.8
    emb[..., 3] = np.clip(rim, 0, 1)
    # 재 티끌
    rng = np.random.default_rng(156)
    for _ in range(40):
        x, y = rng.uniform(4, 96), rng.uniform(4, 136); s_ = rng.uniform(0.15, 0.35)
        img[..., :3] *= (1 - (np.exp(-(((U - x) ** 2 + (V - y) ** 2) / (s_ * s_))) * 0.35))[..., None]
    calm(img, None, 0.5)
    img *= (1 - char)[..., None]  # 탄 자리는 비운다 (미리 곱한 알파) — 깃털 · 불길 · 불씨 빛은 그 위로 테이블까지 번진다
    # 불새 깃털 (오른쪽 위): 가는 깃가지가 깃대에서 바깥으로 휘어 나가며 노랑 → 주황 → 빨강, 끝에 눈 무늬, 가장자리는 불꽃으로 흩어진다
    fp = Pen(W, H); g = fp.g; rng = np.random.default_rng(157)
    rach = bez((58, 58), (63, 44), (74, 24), (90, 8), 80)
    nrm = normals(rach)
    def warm(t):
        stops = [(0, col('#FFE27A')), (0.22, col('#FFA526')), (0.5, col('#FF5A14')), (0.78, col('#D8200E')), (1, col('#7A0A04'))]
        for (a, ca), (b, cb) in zip(stops, stops[1:]):
            if a <= t <= b: f = (t - a) / (b - a); return ca * (1 - f) + cb * f
        return stops[-1][1]
    for i in range(3, 78):
        t = i / 79; p0 = rach[i]; tang = rach[min(79, i + 1)] - rach[max(0, i - 1)]; tang /= (np.linalg.norm(tang) + 1e-6)
        wmax = 8.6 * math.sin(math.pi * min(1, t * 1.08)) ** 0.8 * (1 - 0.25 * t) + 0.8
        for sd in (-1, 1):
            nv = nrm[i] * sd
            for j in range(2):
                w_ = wmax * rng.uniform(0.75, 1.08); bend = rng.uniform(0.5, 1.0)
                tip = p0 + nv * w_ + tang * w_ * bend
                mid = p0 + nv * w_ * 0.45 + tang * w_ * 0.12
                steps = 8; prev = p0
                for k in range(1, steps + 1):
                    f = k / steps; q = (1 - f) ** 2 * p0 + 2 * (1 - f) * f * mid + f * f * tip
                    c = warm(min(1, f * 0.95 + 0.05))
                    g.set_source_rgba(*c, 0.95 * (1 - 0.25 * f)); g.set_line_width((0.34 - 0.14 * f) * K); g.set_line_cap(cairo.LINE_CAP_ROUND)
                    g.move_to(prev[0] * K, prev[1] * K); g.line_to(q[0] * K, q[1] * K); g.stroke(); prev = q
    # 눈 무늬 (깃털 끝 가까이)
    ex, ey = rach[64]; ang = math.atan2(*(rach[70] - rach[58])[::-1])
    for (rx, ry, c, a) in [(4.6, 2.9, '#8A1006', 0.95), (3.6, 2.2, '#FF7A1A', 1), (2.5, 1.5, '#FFD66A', 1), (1.3, 0.8, '#3A0A04', 1)]:
        g.save(); g.translate(ex * K, ey * K); g.rotate(ang); g.scale(rx * K, ry * K); g.new_path(); g.arc(0, 0, 1, 0, 2 * math.pi); g.restore()
        g.set_source_rgba(*hexrgb(c, a)); g.fill()
    g.set_source(lin(g, rach[0][0] * K, rach[0][1] * K, rach[-1][0] * K, rach[-1][1] * K, [(0, '#FFF6D0'), (1, '#FFC23A')])); g.set_line_width(0.6 * K)
    g.move_to(*(rach[0] * K))
    for q in rach[1:]: g.line_to(*(q * K))
    g.stroke()
    # 가장자리 불꽃 (깃털에서 피어오르는 작은 불꽃)
    for i in (20, 34, 48, 60, 72):
        p0 = rach[i]
        for sd in (-1, 1):
            if rng.random() < 0.35: continue
            q = p0 + nrm[i] * sd * rng.uniform(7, 9.5); h_ = rng.uniform(3.5, 6); lean = rng.uniform(-1, 2)
            flame_shape(g, q[0], q[1], h_, h_ * 0.22, lean)
            g.set_source(lin(g, q[0] * K, q[1] * K, (q[0] + lean) * K, (q[1] - h_) * K, [(0, (1, 0.55, 0.15, 0.85)), (1, (1, 0.85, 0.4, 0))])); g.fill()
    fe = fp.array()
    gl = glow(fe, 2.6 * K, 1.8); gl[..., :3] = col('#FF6A14') * gl[..., 3:4]
    img[..., :3] *= (1 - shadow_of(fe, 0.5, 0.9, 0.9, 0.25))[..., None]
    add(img, gl, 0.7)
    over(img, fe)
    add(img, emb, 0.9)
    if ember_out:  # 불씨 테 + 깃털의 빛만 (CSS 가 숨 쉬듯 밝혔다 줄인다)
        eo = blank(W, H); add(eo, emb, 1.2); add(eo, gl, 0.4)
        eo[..., 3] = np.clip(eo[..., :3].max(-1), 0, 1); eo[..., :3] = np.clip(eo[..., :3], 0, 1)
        save(eo, 'phoenix/fember.webp', size=(PX // 2, int(PX * 1.4) // 2), q=72)
    return finish(img, 'phoenix', '#2A0E05', '#E2321A', under=base)

def gun_front():
    """리볼버 (1,200): 결 낸 강철판, 볼트를 박은 검은 강철 테, 오른쪽 위 과녁과 총알 구멍, 왼쪽 아래 놋쇠 탄환 (빛이 훑는 건 CSS)"""
    rng = np.random.default_rng(161)
    brush = cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), sigmaX=K * 9, sigmaY=K * 0.12)
    brush = (brush - brush.mean()) / (brush.std() + 1e-6)
    t = np.clip(V / 140, 0, 1)
    img = solid(col('#CDD1D6'))
    img[..., :3] = col('#DCE0E4') * (1 - t[..., None]) + col('#B4BAC1') * t[..., None]
    img[..., :3] += brush[..., None] * 0.018 + (fbm((H, W), 4, 4, 162)[..., None] - 0.5) * 0.05
    # 긁힌 자국
    sp = Pen(W, H); g = sp.g
    for _ in range(18):
        x, y = rng.uniform(8, 92), rng.uniform(8, 132); a = rng.uniform(-0.5, 0.5); L = rng.uniform(4, 14)
        g.move_to(x * K, y * K); g.line_to((x + math.cos(a) * L) * K, (y + math.sin(a) * L) * K)
        g.set_source_rgba(1, 1, 1, rng.uniform(0.25, 0.5)); g.set_line_width(0.12 * K); g.stroke()
    over(img, sp.array())
    calm(img, None, 0.55)
    # 검은 강철 테 + 육각 볼트
    bm = band(0, 4.6, 0.1, 4.5)
    steel = emboss_band(bm, col('#3B4046'), col('#9AA0A8'), col('#121417'))
    img[..., :3] = img[..., :3] * (1 - bm[..., None]) + (steel + brush[..., None] * 0.01) * bm[..., None]
    img[..., :3] *= (1 - 0.3 * shadow_of(np.dstack([bm] * 4), 0.2, 0.6, 0.7, 1.0) * (1 - bm))[..., None]
    bp = Pen(W, H); g = bp.g
    for (x, y) in [(2.4, 2.4), (97.6, 2.4), (2.4, 137.6), (97.6, 137.6), (50, 2.3), (50, 137.7), (2.3, 70), (97.7, 70)]:
        g.new_path()
        for i in range(6):
            a = i * math.pi / 3 + 0.3; (g.move_to if i == 0 else g.line_to)((x + math.cos(a) * 1.55) * K, (y + math.sin(a) * 1.55) * K)
        g.close_path(); g.set_source(rad(g, (x - 0.5) * K, (y - 0.6) * K, 0, 1.8 * K, [(0, '#E8ECF0'), (0.5, '#8A9098'), (1, '#3A3F45')])); g.fill()
        g.set_source_rgba(0.1, 0.11, 0.13, 0.8); g.set_line_width(0.28 * K); g.move_to((x - 0.9) * K, (y + 0.4) * K); g.line_to((x + 0.9) * K, (y - 0.4) * K); g.stroke()
    over(img, bp.array())
    # 안쪽에 새긴 두 줄 테 + 모서리 넝쿨 새김 (서부 총에 새기는 무늬처럼)
    import moon as M
    ep = Pen(W, H); g = ep.g
    frame(g, 6.8, 4.6, 0.3, (0.16, 0.17, 0.19, 0.75)); frame(g, 7.25, 4.2, 0.18, (1, 1, 1, 0.6))
    over(img, ep.array())
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    corner = [M.tapered(M.scroll((8.2, 18), (0.2, -1), (18, 12.2), 3.0, math.pi * 1.05, 1, 1.25), 0.95, 0.25),
              M.tapered(M.scroll((8.2, 18), (0.4, 1), (13, 27.5), 2.7, math.pi * 1.0, -1, 1.2), 0.9, 0.25),
              M.leaf_poly(10.4, 15.6, -0.9, 3.4, 1.0)]
    for poly in corner:
        for fx, fy in ((0, 1), (1, 1), (0, 0)):
            q = M.mirror(poly, fx, fy) * K
            g.move_to(*q[0])
            for p_ in q[1:]: g.line_to(*p_)
            g.close_path(); g.fill()
    mk = pen.array()[..., 3]
    img[..., :3] *= (1 - 0.35 * cv2.warpAffine(cv2.GaussianBlur(mk, (0, 0), K * 0.35), np.float32([[1, 0, -0.3 * K], [0, 1, -0.45 * K]]), (W, H)))[..., None]
    over(img, M.emboss(mk, K, light=(0.55, 0.75, 0.75), base=(0.62, 0.65, 0.69), hi=(0.95, 0.96, 0.98), shade=(0.25, 0.27, 0.3)))
    # 과녁 (오른쪽 위): 새긴 고리 + 빨간 가운데 + 눈금
    tp = Pen(W, H); g = tp.g; cx, cy = 73, 29
    for r_, w_, a in [(15.5, 0.5, 0.9), (12.2, 0.35, 0.8), (9.0, 0.35, 0.8), (5.8, 0.35, 0.8)]:
        g.new_path(); g.arc(cx * K, cy * K, r_ * K, 0, 2 * math.pi); g.set_source_rgba(0.12, 0.13, 0.15, a); g.set_line_width(w_ * K); g.stroke()
        g.new_path(); g.arc((cx + 0.15) * K, (cy + 0.25) * K, (r_ + 0.25) * K, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 0.55); g.set_line_width(0.18 * K); g.stroke()
    g.new_path(); g.arc(cx * K, cy * K, 4.6 * K, 0, 2 * math.pi); g.set_source(rad(g, (cx - 1) * K, (cy - 1) * K, 0, 5 * K, [(0, '#E0483A'), (1, '#8A1A10')])); g.fill()
    g.set_source_rgba(0.12, 0.13, 0.15, 0.85); g.set_line_width(0.3 * K)
    for a in range(4):
        aa = a * math.pi / 2; g.move_to((cx + math.cos(aa) * 16.6) * K, (cy + math.sin(aa) * 16.6) * K); g.line_to((cx + math.cos(aa) * 19) * K, (cy + math.sin(aa) * 19) * K); g.stroke()
    over(img, tp.array())
    put(img, sprite('gun/decal.webp', 13), cx + 0.8, cy + 0.6)
    # 놋쇠 탄환 (왼쪽 아래, 비스듬히)
    cp = Pen(W, H); g = cp.g
    g.save(); g.translate(20 * K, 121 * K); g.rotate(-0.75)
    L0, R0 = 15, 2.6
    g.new_path(); g.rectangle(-L0 / 2 * K, -R0 * K, L0 * 0.62 * K, 2 * R0 * K)
    g.set_source(lin(g, 0, -R0 * K, 0, R0 * K, [(0, '#FFE9A8'), (0.35, '#E0B04A'), (0.75, '#9A6A1A'), (1, '#5A3A0A')])); g.fill()
    g.new_path(); g.rectangle(-L0 / 2 * K, -(R0 + 0.35) * K, 1.1 * K, 2 * (R0 + 0.35) * K); g.fill()
    tipx = -L0 / 2 + L0 * 0.62
    g.new_path(); g.move_to(tipx * K, -R0 * 0.92 * K); g.curve_to((tipx + 4) * K, -R0 * 0.92 * K, (tipx + 6.5) * K, -R0 * 0.3 * K, (tipx + 7) * K, 0)
    g.curve_to((tipx + 6.5) * K, R0 * 0.3 * K, (tipx + 4) * K, R0 * 0.92 * K, tipx * K, R0 * 0.92 * K); g.close_path()
    g.set_source(lin(g, 0, -R0 * K, 0, R0 * K, [(0, '#FFC8A0'), (0.35, '#D07A48'), (0.8, '#7A3A18'), (1, '#4A200A')])); g.fill()
    g.restore()
    bul = cp.array()
    img[..., :3] *= (1 - shadow_of(bul, 0.8, 1.4, 1.0, 0.45))[..., None]
    over(img, bul)
    return finish(img, 'gun', '#1B1E22', '#B22A1A')

def challenger_front():
    """챌린저 (리그 보상): 깊은 남빛 우주, 별, 왼쪽 아래 오로라 커튼, 오른쪽 위 도는 은하(CSS)를 받치는 빛"""
    t = np.clip(V / 140, 0, 1)
    img = solid(col('#070B24'))
    img[..., :3] = col('#0D1640') * (1 - t[..., None]) + col('#060920') * t[..., None]
    n1 = fbm((H, W), 3, 6, 171)
    img[..., :3] += smoothstep(0.45, 0.85, n1)[..., None] * col('#2A1E6A') * 0.5
    img[..., :3] += smoothstep(0.55, 0.9, fbm((H, W), 5, 5, 172))[..., None] * col('#0E4A6A') * 0.35
    # 오로라 (왼쪽 아래)
    curve = 118 - 0.35 * U + 5 * np.sin(U / 8)
    dv = curve - V
    rays = cv2.GaussianBlur(np.random.default_rng(173).random((H, W)).astype(np.float32), (0, 0), sigmaX=K * 0.9, sigmaY=K * 14)
    rays = smoothstep(0.35, 0.75, (rays - rays.min()) / (rays.max() - rays.min() + 1e-6)) * 0.7 + 0.3
    aur = np.exp(-np.maximum(dv, 0) / 16) * smoothstep(-3, 3, dv) * (1 - smoothstep(26, 46, U)) * rays * (0.7 + 0.3 * fbm((H, W), 3, 3, 176))
    img[..., :3] += aur[..., None] * (col('#3CFFC8') * np.exp(-np.maximum(dv, 0) / 8)[..., None] + col('#9A6CFF') * (1 - np.exp(-np.maximum(dv, 0) / 8))[..., None]) * 0.95
    calm(img, None, 0.5)
    st = stars(img, 150, 175, avoid=lambda x, y: math.hypot(x - 73, y - 29) < 16)
    img[..., :3] += st[..., None] * np.array([0.9, 0.95, 1.0])
    d = np.hypot(U - 73, V - 29)
    img[..., :3] += np.exp(-(d / 13) ** 2)[..., None] * col('#3A5AA8') * 0.45
    tp = Pen(W, H); g = tp.g
    frame(g, 4.2, 6.5, 0.75, hexrgb('#7CF2FF', 0.95)); frame(g, 6.0, 4.8, 0.3, hexrgb('#B9A6FF', 0.6))
    fr = tp.array(); hal = glow(fr, 1.8 * K, 1.4); hal[..., :3] = col('#5AD8FF') * hal[..., 3:4]
    add(img, hal, 0.6); over(img, fr)
    return finish(img, 'lg_challenger', '#F4F8FF', '#FF6FB5')


# ═════════ 리그 세트 · 왕관: 결 있는 바탕 (테와 메달은 SVG 로 얹는다, kits/fronts.js) ═════════
def lines_pat(angle, step, w, rgba, cross=False):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(*rgba); g.set_line_width(w * K)
    for ang in ([angle, -angle] if cross else [angle]):
        dx, dy = math.cos(ang), math.sin(ang); nx, ny = -dy, dx
        for k in np.arange(-200, 200, step):
            cx, cy = 50 + nx * k, 70 + ny * k
            g.move_to((cx - dx * 200) * K, (cy - dy * 200) * K); g.line_to((cx + dx * 200) * K, (cy + dy * 200) * K)
        g.stroke()
    return pen.array()

def rays_pat(cx, cy, n, rgba, width=0.5):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(*rgba)
    for i in range(n):
        a = i / n * 2 * math.pi; da = width / n * math.pi
        g.move_to(cx * K, cy * K); g.line_to((cx + math.cos(a - da) * 200) * K, (cy + math.sin(a - da) * 200) * K); g.line_to((cx + math.cos(a + da) * 200) * K, (cy + math.sin(a + da) * 200) * K); g.close_path(); g.fill()
    return pen.array()

def rings_pat(cx, cy, step, w, rgba):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(*rgba); g.set_line_width(w * K)
    for r in np.arange(step, 160, step): g.new_path(); g.arc(cx * K, cy * K, r * K, 0, 2 * math.pi); g.stroke()
    return pen.array()

def league_face(name, top, bot, pats, tex=0.02, seed=0):
    t = np.clip((U * 0.5 + V * 0.85) / 150, 0, 1)
    img = solid(col(top)); img[..., :3] = col(top) * (1 - t[..., None]) + col(bot) * t[..., None]
    img[..., :3] *= (1 - tex + 2 * tex * fbm((H, W), 5, 4, 200 + seed)[..., None])
    for p_ in pats: over(img, p_)
    vig = np.hypot((U - 50) / 58, (V - 70) / 80)
    img[..., :3] *= (1 - 0.08 * smoothstep(0.6, 1.15, vig))[..., None]
    calm(img, None, 0.6)
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    preview(img, f'/tmp/art/f_{name}.png')
    return save(img, f'{name}/face.webp', size=(PX, int(PX * 1.4)), q=80, alpha=False)

def leagues():
    out = []
    hammer = blank(W, H); cells = fbm((H, W), 26, 2, 211); hammer[..., :3] = 0; hammer[..., 3] = smoothstep(0.55, 0.75, cells) * 0.06
    out.append(league_face('lg_bronze', '#FFFBF3', '#F3E0C4', [hammer], 0.025, 1))
    out.append(league_face('lg_silver', '#FFFFFF', '#E6EAF0', [lines_pat(math.radians(62), 2.2, 0.12, hexrgb('#8A94A0', 0.16))], 0.015, 2))
    out.append(league_face('lg_gold', '#FFFDF4', '#F3E2B6', [lines_pat(math.radians(60), 4.2, 0.14, hexrgb('#C9992E', 0.2), True)], 0.02, 3))
    plat = lines_pat(0, 1.6, 0.1, hexrgb('#8A96A8', 0.12)); band_ = blank(W, H); bb = np.exp(-(((U * 0.8 + V * 0.6) - 70) / 12) ** 2) * 0.35; band_[..., :3] = bb[..., None]; band_[..., 3] = bb
    out.append(league_face('lg_platinum', '#FFFFFF', '#E6ECF6', [plat, band_], 0.012, 4))
    out.append(league_face('lg_diamond', '#FFFFFF', '#EEE8FF', [rays_pat(50, 70, 16, hexrgb('#B9A6FF', 0.08), 0.9)], 0.015, 5))
    out.append(league_face('lg_master', '#FFFDF4', '#EFE2C0', [rays_pat(74, 28, 28, hexrgb('#D4AF37', 0.1), 0.55)], 0.02, 6))
    out.append(league_face('lg_grandmaster', '#FFF8F6', '#F6DDD6', [rings_pat(74, 28, 5.5, 0.2, hexrgb('#C98B7B', 0.22))], 0.02, 7))
    out.append(league_face('crown', '#FFFDF4', '#F2E1B6', [rays_pat(74, 28, 32, hexrgb('#E8B93A', 0.13), 0.6)], 0.02, 8))
    return out

def jogakbo_front():
    """조각보 (3,200): 납작한 검은 바탕. 오른쪽 위에 작은 조각보 나비, 왼쪽 아래에 짧은 색동 띠. 그늘 · 윤 없이 단색 면만 쓴다
    (2026-12-17 사용자: "카드 이미지는 3D 같이 하지 말고 내가 보낸 카드처럼"). 숫자 · 무늬는 크림색과 빨강으로 얹는다 (kits/fronts.js)."""
    import jogakbo as J
    pen = Pen(W, H); g = pen.g
    g.set_source_rgb(*hexrgb(J.BG)[:3]); g.paint()
    J.butterfly(g, K, 73, 29.5, 0.43, tilt=math.radians(-10), seam=0.75, prints=False)
    J.band(g, K, 22, 122.5, h=2.2, gap=0.55, scale=0.42)
    img = pen.array()
    return finish(img, 'jogakbo', '#F5EAD0', '#F2483B', q=92)

STAGE = {'jogakbo': jogakbo_front, 'crane': crane, 'frost': frost, 'cherry': cherry, 'firefly': firefly, 'bolt': lambda: bolt(True), 'gear': gear_front, 'engrave': engrave_front, 'najeon': najeon_front, 'opera': opera_front, 'skull': skull_front, 'hole': hole_front, 'phoenix': phoenix_front, 'gun': gun_front, 'moon': moon_front, 'lg_challenger': challenger_front, 'leagues': leagues}

if __name__ == '__main__':
    import os
    os.makedirs('/tmp/art', exist_ok=True)
    what = sys.argv[1:] or list(STAGE)
    for w in what: print(w, STAGE[w]())
