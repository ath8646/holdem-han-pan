# 리볼버 세트 그림: 뒷면(총알 구멍이 정말 뚫린 강철판) · 구멍 모양 · 총구 화염 낱장 · 탄창 · 펠트 탄흔 · 연기 · 탄띠 테두리
# 쓰는 법: python3 revolver.py [back|muzzle|cyl|decal|smoke|belt|all]
import sys, math, json, os
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

WHAT = sys.argv[1] if len(sys.argv) > 1 else 'all'
rng = np.random.default_rng(7)

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ───── 구멍 모양 (카드 단위, 가운데 50,70). 예전보다 1.7배 ─────
HC = (50.0, 70.0); HR = 9.2
def hole_poly(n=19, seed=11):
    r = np.random.default_rng(seed)
    pts = []
    for i in range(n * 2):
        a = (i / (n * 2)) * 2 * math.pi + r.uniform(-0.06, 0.06)
        rad = HR * (1.0 + r.uniform(0.0, 0.2) if i % 2 == 0 else 0.82 + r.uniform(-0.08, 0.06))   # 들쭉날쭉: 바깥 끝 · 안쪽 홈
        pts.append((HC[0] + math.cos(a) * rad, HC[1] + math.sin(a) * rad))
    return pts
HOLE = hole_poly()

def back(px=450):
    K = 2 * px / 100
    W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / K; v = yy / K
    # 강철판: 짙은 총열빛, 가로로 긁힌 결, 대각선으로 비치는 빛
    n = fbm((H, W), cells=6, octaves=5, seed=3)
    brush = cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), sigmaX=K * 6, sigmaY=K * 0.12)
    brush = (brush - brush.mean()) / (brush.std() + 1e-6)
    base = np.array([0.27, 0.29, 0.32])
    light = 0.75 + 0.5 * np.exp(-(((u - 30) / 45) ** 2 + ((v - 30) / 60) ** 2)) - 0.25 * smoothstep(60, 140, v)
    img = np.zeros((H, W, 4), np.float32)
    for c in range(3): img[..., c] = base[c] * light * (0.85 + 0.25 * n) + 0.018 * brush
    img[..., 3] = 1
    # 과녁 고리 (얕게 새긴 선)
    r = np.hypot(u - HC[0], v - HC[1])
    for rr in (34, 27.5, 21, 14.5):   # 놋쇠를 박아 넣은 과녁 고리
        inlay = np.exp(-((r - rr) / 0.42) ** 2)[..., None]; lip = np.exp(-((r - rr - 0.5) / 0.3) ** 2)[..., None]
        img[..., :3] = img[..., :3] * (1 - 0.85 * inlay) + inlay * 0.85 * np.array([0.78, 0.6, 0.26]) * (0.8 + 0.4 * light[..., None])
        img[..., :3] += 0.08 * lip * np.array([1.0, 0.95, 0.8])
    # 열에 달궈진 무지갯빛 (금 → 청동 → 보라 → 파랑) 과 그을음
    tint = [(1.35, (0.9, 0.72, 0.35)), (1.65, (0.62, 0.38, 0.22)), (1.95, (0.42, 0.25, 0.48)), (2.3, (0.22, 0.32, 0.62))]
    rn = r / HR + (fbm((H, W), cells=10, octaves=3, seed=9) - 0.5) * 0.35
    for rr, col in tint:
        w_ = np.exp(-((rn - rr) / 0.17) ** 2)[..., None] * 0.55
        img[..., :3] = img[..., :3] * (1 - w_) + np.array(col) * w_ * 0.8
    soot = np.exp(-np.clip(rn - 1.0, 0, None) / 0.75) * smoothstep(0.7, 1.05, rn)
    img[..., :3] *= (1 - 0.82 * soot[..., None])
    # 금 간 선 (구멍에서 바깥으로)
    pen = Pen(W, H); g = pen.g; g.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(11):
        a = i / 11 * 2 * math.pi + rng.uniform(-0.2, 0.2); L = rng.uniform(9, 22); x, y = HC[0] + math.cos(a) * HR * 1.1, HC[1] + math.sin(a) * HR * 1.1
        g.move_to(x * K, y * K)
        for s in range(6):
            a += rng.uniform(-0.35, 0.35); x += math.cos(a) * L / 6; y += math.sin(a) * L / 6
            g.line_to(x * K, y * K)
        g.set_source_rgba(0.02, 0.02, 0.03, 0.85); g.set_line_width(K * 0.32); g.stroke_preserve()
        g.set_source_rgba(0.75, 0.8, 0.86, 0.22); g.set_line_width(K * 0.08); g.stroke()
    over(img, pen.array())
    # 찢어진 쇠 꽃잎: 구멍 가장자리에서 바깥으로 젖혀진 조각 (빛을 받는 쪽은 밝게)
    pen = Pen(W, H); g = pen.g
    m = len(HOLE)
    for i in range(0, m, 2):
        p0 = np.array(HOLE[(i - 1) % m]); p1 = np.array(HOLE[i]); p2 = np.array(HOLE[(i + 1) % m])
        mid = (p0 + p2) / 2; out = mid - np.array(HC); out /= np.linalg.norm(out)
        tip = p1 + out * rng.uniform(2.4, 4.2) + np.array([-out[1], out[0]]) * rng.uniform(-0.9, 0.9)
        g.move_to(*(p0 * K)); g.line_to(*(tip * K)); g.line_to(*(p2 * K)); g.close_path()
        lit = 0.5 + 0.5 * np.dot(out, np.array([-0.6, -0.8]))
        gr = cairo.LinearGradient(*(p1 * K), *(tip * K))
        gr.add_color_stop_rgba(0, 0.12, 0.12, 0.14, 1); gr.add_color_stop_rgba(1, 0.35 + 0.5 * lit, 0.37 + 0.5 * lit, 0.42 + 0.48 * lit, 1)
        g.set_source(gr); g.fill_preserve()
        g.set_source_rgba(0.02, 0.02, 0.02, 0.9); g.set_line_width(K * 0.18); g.stroke()
    over(img, blur(pen.array(), K * 0.15))
    # 구멍 가장자리의 뜨거운 테 (살짝 달아오른 빛)
    pen = Pen(W, H); g = pen.g
    poly(g, np.array(HOLE) * K); g.set_source_rgba(1, 0.55, 0.15, 1); g.set_line_width(K * 0.7); g.stroke()
    add(img, blur(pen.array(), K * 0.7), 0.85)
    # 구멍 (마스크로 뚫리지만 그림에도 어둡게)
    pen = Pen(W, H); g = pen.g
    poly(g, np.array(HOLE) * K); g.set_source_rgba(0.01, 0.01, 0.012, 1); g.fill()
    over(img, pen.array())
    # 놋쇠 테두리 · 모서리 나사
    pen = Pen(W, H); g = pen.g
    def rr(inset, rad):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    rr(4.6, 5.5); gr = cairo.LinearGradient(0, 0, W * 0.6, H)
    for o, c in [(0, '#F6E2A0'), (0.35, '#C99A3A'), (0.7, '#8A6418'), (1, '#E9C86A')]: gr.add_color_stop_rgba(o, *hexrgb(c))
    g.set_source(gr); g.set_line_width(K * 2.3); g.stroke()
    rr(7.6, 3.6); g.set_source_rgba(0.85, 0.7, 0.36, 0.55); g.set_line_width(K * 0.35); g.stroke()
    for (x, y) in [(12, 12), (88, 12), (12, 128), (88, 128)]:
        g.arc(x * K, y * K, 2.0 * K, 0, 2 * math.pi)
        gr = cairo.RadialGradient(x * K - 0.6 * K, y * K - 0.6 * K, 0, x * K, y * K, 2.0 * K)
        gr.add_color_stop_rgba(0, 0.95, 0.85, 0.55, 1); gr.add_color_stop_rgba(1, 0.45, 0.32, 0.1, 1)
        g.set_source(gr); g.fill()
        g.move_to((x - 1.4) * K, (y - 0.3) * K); g.line_to((x + 1.4) * K, (y + 0.3) * K); g.set_source_rgba(0.2, 0.13, 0.03, 0.9); g.set_line_width(0.4 * K); g.stroke()
    over(img, pen.array())
    # 가장자리 어둡게
    vig = smoothstep(0.55, 1.15, np.hypot((u - 50) / 55, (v - 70) / 78))
    img[..., :3] *= (1 - 0.45 * vig[..., None])
    p = save(img, 'gun/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/gun_back.png')
    json.dump([[round(x, 2), round(y, 2)] for x, y in HOLE], open('/tmp/art/gun_hole.json', 'w'))
    print('HOLE', json.dumps([[round(x, 2), round(y, 2)] for x, y in HOLE]))
    return p

# ───── 총구 화염: 여섯 칸 (번쩍 → 꽃잎 불꽃 → 흩어짐) ─────
def muzzle(n=6, S=192):
    frames = []
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - S / 2) / (S / 2); dy = (yy - S / 2) / (S / 2)
    r = np.hypot(dx, dy); a = np.arctan2(dy, dx)
    nz = fbm((S, S), cells=8, octaves=4, seed=21)
    for f in range(n):
        t = f / (n - 1)
        k = 5 + f
        petals = np.clip(np.cos(a * 3 + 0.4) , 0, 1) ** 6 * 0.9 + np.clip(np.cos(a * 4 + 1.3), 0, 1) ** 10 * 0.6
        reach = 0.35 + 0.55 * math.sin(math.pi * min(1, t * 1.6 + 0.1))
        heat = np.exp(-(r / (0.16 + 0.1 * t)) ** 2) * (1 - 0.7 * t) + petals * np.exp(-(r / reach) ** 2.2) * (1 - t * 0.8) * (0.7 + 0.6 * nz)
        heat += 0.25 * np.exp(-(r / (0.5 + 0.3 * t)) ** 2) * (1 - t)
        heat = np.clip(heat, 0, 1.4)
        col = np.zeros((S, S, 4), np.float32)
        stops = [(0, (1, 0.35, 0.05)), (0.35, (1, 0.62, 0.15)), (0.7, (1, 0.9, 0.55)), (1.0, (1, 1, 0.95))]
        hh = np.clip(heat, 0, 1)
        for ch in range(3): col[..., ch] = np.interp(hh, [s_[0] for s_ in stops], [s_[1][ch] for s_ in stops])
        al = np.clip(heat * 1.6, 0, 1)
        col[..., :3] *= al[..., None]; col[..., 3] = al
        frames.append(col)
    sh = sheet(frames, n)
    p = save(sh, 'gun/muzzle.webp', q=86)
    preview(sh, '/tmp/art/gun_muzzle.png')
    return p

# ───── 탄창: 앞에서 본 여섯 칸 실린더 (가운데 굴대, 칸마다 놋쇠 탄피 머리) ─────
def cyl(S=256):
    pen = Pen(S, S); g = pen.g; c = S / 2; R = S * 0.46
    g.arc(c, c, R, 0, 2 * math.pi)
    gr = cairo.RadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R)
    for o, col in [(0, '#9AA4AE'), (0.45, '#4C545D'), (0.85, '#23282E'), (1, '#121519')]: gr.add_color_stop_rgba(o, *hexrgb(col))
    g.set_source(gr); g.fill()
    g.arc(c, c, R, 0, 2 * math.pi); g.set_source_rgba(0.85, 0.9, 0.95, 0.45); g.set_line_width(S * 0.012); g.stroke()
    for i in range(6):   # 홈 (칸 사이)
        a = (i + 0.5) / 6 * 2 * math.pi - math.pi / 2
        x, y = c + math.cos(a) * R * 0.86, c + math.sin(a) * R * 0.86
        g.save(); g.translate(x, y); g.rotate(a); g.scale(1, 0.45); g.arc(0, 0, R * 0.16, 0, 2 * math.pi); g.restore()
        g.set_source_rgba(0.05, 0.06, 0.07, 0.9); g.fill()
    for i in range(6):   # 칸: 놋쇠 탄피 머리 + 뇌관
        a = i / 6 * 2 * math.pi - math.pi / 2
        x, y = c + math.cos(a) * R * 0.56, c + math.sin(a) * R * 0.56
        g.arc(x, y, R * 0.24, 0, 2 * math.pi); g.set_source_rgba(0.03, 0.03, 0.04, 1); g.fill()
        g.arc(x, y, R * 0.2, 0, 2 * math.pi)
        gr = cairo.RadialGradient(x - R * 0.07, y - R * 0.08, 0, x, y, R * 0.2)
        for o, col in [(0, '#FFF1B8'), (0.5, '#D9A441'), (1, '#7A5212')]: gr.add_color_stop_rgba(o, *hexrgb(col))
        g.set_source(gr); g.fill()
        g.arc(x, y, R * 0.075, 0, 2 * math.pi); g.set_source_rgba(0.75, 0.6, 0.35, 1); g.fill()
        g.arc(x, y, R * 0.075, 0, 2 * math.pi); g.set_source_rgba(0.3, 0.2, 0.05, 0.8); g.set_line_width(S * 0.006); g.stroke()
    g.arc(c, c, R * 0.14, 0, 2 * math.pi)
    gr = cairo.RadialGradient(c - 4, c - 4, 0, c, c, R * 0.14)
    for o, col in [(0, '#C9D0D8'), (1, '#3A4048')]: gr.add_color_stop_rgba(o, *hexrgb(col))
    g.set_source(gr); g.fill()
    img = pen.array()
    p = save(img, 'gun/cyl.webp', q=88)
    preview(img, '/tmp/art/gun_cyl.png')
    return p

# ───── 펠트에 남는 탄흔 (가운데가 뚫리고 둘레가 그을린다) ─────
def decal(S=128):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - S / 2) / (S / 2); dy = (yy - S / 2) / (S / 2); r = np.hypot(dx, dy); a = np.arctan2(dy, dx)
    nz = fbm((S, S), cells=10, octaves=4, seed=5)
    edge = 0.16 + 0.05 * np.sin(a * 9) * (nz - 0.3)
    img = np.zeros((S, S, 4), np.float32)
    soot = np.exp(-np.clip(r - edge, 0, None) / (0.22 + 0.1 * nz)) * (r > edge)
    img[..., 3] = np.clip(soot * 0.75, 0, 1)
    ring = np.exp(-((r - edge - 0.05) / 0.035) ** 2) * (0.6 + 0.4 * nz)          # 찢어진 테 (밝은 실오라기)
    img[..., :3] = 0.06 * img[..., 3:4]
    img[..., :3] += ring[..., None] * np.array([0.55, 0.48, 0.38]) * 0.6
    img[..., 3] = np.maximum(img[..., 3], ring * 0.6)
    core = (r <= edge).astype(np.float32)
    img[..., :3] = img[..., :3] * (1 - core[..., None]); img[..., 3] = np.maximum(img[..., 3], core)
    img = blur(img, 0.6)
    p = save(img, 'gun/decal.webp', q=88)
    preview(img, '/tmp/art/gun_decal.png', bg=(30, 110, 70))
    return p

# ───── 연기 한 덩이 (흰 그림, 색은 칠할 때) ─────
def smoke(S=160):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - S / 2) / (S / 2); dy = (yy - S / 2) / (S / 2); r = np.hypot(dx, dy)
    nz = fbm((S, S), cells=5, octaves=5, seed=31); nz2 = fbm((S, S), cells=12, octaves=3, seed=32)
    al = np.clip((1 - r) * 1.4 + (nz - 0.5) * 1.2 + (nz2 - 0.5) * 0.4 - 0.25, 0, 1) ** 1.4
    al *= smoothstep(1.0, 0.7, r)
    img = np.zeros((S, S, 4), np.float32); img[..., 3] = al; img[..., :3] = al[..., None]
    p = save(img, 'gun/smoke.webp', q=82)
    return p

# ───── 탄띠 테두리: 가죽 띠에 놋쇠 총알이 빙 둘러 꽂혔다 (가운데는 얼굴 자리) ─────
def belt(S=360):
    pen = Pen(S, S); g = pen.g; c = S / 2
    r0, r1 = S * 0.255, S * 0.335
    g.arc(c, c, r1, 0, 2 * math.pi); g.arc_negative(c, c, r0, 2 * math.pi, 0)
    gr = cairo.RadialGradient(c, c, r0, c, c, r1)
    for o, col in [(0, '#2A160A'), (0.3, '#6B3A18'), (0.6, '#7E4720'), (1, '#24120A')]: gr.add_color_stop_rgba(o, *hexrgb(col))
    g.set_source(gr); g.fill()
    for rr in (r0 + S * 0.008, r1 - S * 0.008):   # 바느질
        g.arc(c, c, rr, 0, 2 * math.pi); g.set_dash([S * 0.012, S * 0.01]); g.set_source_rgba(0.85, 0.7, 0.45, 0.7); g.set_line_width(S * 0.004); g.stroke()
    g.set_dash([])
    N = 18
    for i in range(N):   # 총알: 띠 고리에 꽂혀 바깥으로 머리를 내민다
        a = i / N * 2 * math.pi
        g.save(); g.translate(c + math.cos(a) * (r0 + r1) / 2, c + math.sin(a) * (r0 + r1) / 2); g.rotate(a)
        L, Wd = S * 0.12, S * 0.034
        g.rectangle(-L * 0.35, -Wd / 2, L * 0.75, Wd)
        lg = cairo.LinearGradient(0, -Wd / 2, 0, Wd / 2)
        for o, col in [(0, '#7A5212'), (0.35, '#FFE9A8'), (0.6, '#D9A441'), (1, '#6A4610')]: lg.add_color_stop_rgba(o, *hexrgb(col))
        g.set_source(lg); g.fill()
        g.move_to(L * 0.4, -Wd / 2); g.curve_to(L * 0.62, -Wd / 2, L * 0.72, -Wd * 0.2, L * 0.74, 0); g.curve_to(L * 0.72, Wd * 0.2, L * 0.62, Wd / 2, L * 0.4, Wd / 2); g.close_path()
        lg = cairo.LinearGradient(0, -Wd / 2, 0, Wd / 2)
        for o, col in [(0, '#5A3418'), (0.35, '#E8B080'), (0.6, '#B8703A'), (1, '#4A2810')]: lg.add_color_stop_rgba(o, *hexrgb(col))
        g.set_source(lg); g.fill()
        g.rectangle(-L * 0.05, -Wd * 0.7, L * 0.12, Wd * 1.4); g.set_source_rgba(0.22, 0.11, 0.05, 0.95); g.fill()   # 고리
        g.restore()
    img = pen.array()
    sh = Pen(S, S); g = sh.g   # 그림자
    g.arc(c, c + S * 0.01, r1 + S * 0.01, 0, 2 * math.pi); g.set_source_rgba(0, 0, 0, 0.35); g.fill()
    out = blur(sh.array(), S * 0.012); over(out, img)
    p = save(out, 'gun/belt.webp', q=88)
    preview(out, '/tmp/art/gun_belt.png', bg=(30, 110, 70))
    return p

if WHAT in ('back', 'all'): print(back())
if WHAT in ('muzzle', 'all'): print(muzzle())
if WHAT in ('cyl', 'all'): print(cyl())
if WHAT in ('decal', 'all'): print(decal())
if WHAT in ('smoke', 'all'): print(smoke())
if WHAT in ('belt', 'all'): print(belt())
