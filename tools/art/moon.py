# 월광 세트 그림 (자수정 1,200, 6단계): 흰 진주빛 바탕 + 은 장식 + 가운데 둥근 창으로 보이는 달밤.
# 2026-12-16 사용자: "디자인 방식은 좋은데 카드 가에 있는 장식들이 너무 지저분해" → 가장자리의 넝쿨 뭉치를 걷고, 두 줄 테 · 모서리 별 · 위아래 초승달만 남겼다.
# 같은 날 사용자: "월광은 카드 더 화려하게" → 가장자리는 그대로 깔끔하게 두고 가운데를 화려하게: 창 둘레에 달빛 오라와 끝으로 갈수록 옅어지는 은 빛살,
#   달의 위상 여덟(위 보름 → 시계 방향으로 기울어 아래 그믐 → 다시 차오름)을 작은 밤하늘 창에 담아 고리로, 창 속 보름달 달무리와 반짝이는 네 갈래 별.
# 참고 사진(판매 상품)은 분위기만 따랐고, 무늬·이름은 따라 하지 않았다.
#  · back.webp: 카드 뒷면 (진주빛 + 돋을새김 은 테 · 모서리 별 · 위아래 초승달 + 잎 고리를 두른 달밤 창 · 은 빛살 · 위상 여덟)
#  · moon.webp: 이길 때 떠오르는 보름달 (투명)
#  · spirit.webp: 은빛 넋 (꼬리가 흐르는 빛 덩이, 투명, 위가 머리)
#  · mist.webp: 옅은 안개 (투명, 가로로 이어짐)
#  · ring.webp: 캐릭터 테두리 — 은 넝쿨 화환 + 위에 초승달
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ───── 넝쿨 그리기 (카드 단위 좌표: 가로 0~100, 세로 0~140) ─────
def spiral(cx, cy, r0, r1, a0, turns, n=60):
    t = np.linspace(0, 1, n); r = r0 * (r1 / r0) ** t; a = a0 + turns * 2 * math.pi * t
    return np.stack([cx + r * np.cos(a), cy + r * np.sin(a)], 1)

def scroll(p0, d0, C, r0, a0, dirn, turns, k=0.36):
    """p0 에서 d0 방향으로 나가 C 둘레 소용돌이(반지름 r0, 시작각 a0, 방향 dirn ±1, turns 바퀴)로 감기는 넝쿨 중심선"""
    p0 = np.array(p0, float); C = np.array(C, float)
    p3 = C + r0 * np.array([math.cos(a0), math.sin(a0)]); t3 = dirn * np.array([-math.sin(a0), math.cos(a0)])
    L = np.linalg.norm(p3 - p0); d0 = np.array(d0, float); d0 /= np.linalg.norm(d0)
    b = bez(p0, p0 + d0 * L * k, p3 - t3 * L * k, p3, 40)
    s = spiral(C[0], C[1], r0, r0 * 0.16, a0, dirn * turns, 70)
    return np.vstack([b, s[1:]])

def tapered(pts, w0, w1):
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)]); u = cum / max(cum[-1], 1e-6)
    return ribbon(pts, w0 + (w1 - w0) * u ** 0.8)

def leaf_poly(x, y, ang, L, W):
    c, s = math.cos(ang), math.sin(ang)
    def P(a, b): return (x + a * c - b * s, y + a * s + b * c)
    pts = []
    for t in np.linspace(0, 1, 14): pts.append(P(t * L, W * math.sin(math.pi * t) * (1 - 0.3 * t)))
    for t in np.linspace(1, 0, 14): pts.append(P(t * L, -W * math.sin(math.pi * t) * (1 - 0.3 * t) * 0.8))
    return np.array(pts)

def along(pts, f):
    """중심선 위 비율 f 자리의 점과 방향"""
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)]); tl = f * cum[-1]
    i = int(np.clip(np.searchsorted(cum, tl) - 1, 0, len(pts) - 2)); d = pts[i + 1] - pts[i]
    return pts[i] + d * ((tl - cum[i]) / max(seg[i], 1e-6)), math.atan2(d[1], d[0])

def star4(x, y, L, w, minor=0.42, rot=0.0):
    """네 갈래 별: 위·아래·양옆으로 긴 갈래(L), 그 사이 대각선으로 짧은 갈래(L*minor), 골은 w (다각형 점 목록)"""
    pts = []
    for i in range(16):
        a = rot + i * math.pi / 8 - math.pi / 2
        r = L if i % 4 == 0 else L * minor if i % 4 == 2 else w
        pts.append((x + math.cos(a) * r, y + math.sin(a) * r))
    return np.array(pts)

def mirror(poly, fx, fy):
    q = poly.copy()
    if fx: q[:, 0] = 100 - q[:, 0]
    if fy: q[:, 1] = 140 - q[:, 1]
    return q

def crescent_mask(K, W, H, cx, cy, r, flip=1):
    """초승달 (속이 빈 고리처럼 보이지 않게: 둥근 달에서 옆으로 비킨 원을 지운다). 열린 쪽은 오른쪽 위(flip=-1 이면 오른쪽 아래)"""
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    g.arc(cx * K, cy * K, r * K, 0, 2 * math.pi); g.fill()
    g.set_operator(cairo.OPERATOR_CLEAR)
    g.arc((cx + r * 0.5) * K, (cy - r * 0.32 * flip) * K, r * 0.86 * K, 0, 2 * math.pi); g.fill()
    return pen.array()[..., 3]

def ornament_mask(K, W, H, extra=None):
    """뒷면 은 장식 (2026-12-16 사용자: "카드 가에 있는 장식들이 너무 지저분해" → 넝쿨 뭉치를 걷어 내고 깔끔하게):
    두 줄 테 · 네 모서리의 작은 네 갈래 별 · 위아래 가운데 초승달과 양옆으로 가늘어지는 선 · 가운데 창의 고리와 잎(그대로)"""
    pen = Pen(W, H); g = pen.g
    g.set_source_rgba(1, 1, 1, 1)
    def fill(poly):
        q = poly * K
        g.move_to(*q[0])
        for p in q[1:]: g.line_to(*p)
        g.close_path(); g.fill()
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(4.6, 6, 1.3); rr(7.6, 4, 0.5)
    # 가운데 창: 굵은 고리 · 가는 고리 · 그 사이 잎 32장
    g.new_path(); g.arc(50 * K, 70 * K, 21.6 * K, 0, 2 * math.pi); g.set_line_width(1.7 * K); g.stroke()
    g.new_path(); g.arc(50 * K, 70 * K, 26.2 * K, 0, 2 * math.pi); g.set_line_width(0.45 * K); g.stroke()
    for i in range(32):
        a = i / 32 * 2 * math.pi; side = 1 if i % 2 else -1
        x, y = 50 + math.cos(a) * 23.9, 70 + math.sin(a) * 23.9
        fill(leaf_poly(x - math.cos(a) * 0.2 * side, y - math.sin(a) * 0.2 * side, a + math.pi / 2 + side * 0.55, 2.5, 0.85))
    # 네 모서리: 작은 네 갈래 별 하나씩
    for (x, y) in ((14, 14), (86, 14), (14, 126), (86, 126)):
        fill(star4(x, y, 3.3, 0.62))
    # 위아래 가운데: 초승달 양옆으로 가늘어지는 선, 끝에 작은 구슬
    for cy in (15.5, 124.5):
        for sgn in (-1, 1):
            line = np.array([[50 + sgn * (4.4 + 10.6 * t), cy] for t in np.linspace(0, 1, 30)])
            fill(tapered(line, 0.55, 0.12))
            g.new_path(); g.arc((50 + sgn * 16.6) * K, cy * K, 0.62 * K, 0, 2 * math.pi); g.fill()
    if extra: extra(g)
    m = pen.array()[..., 3]
    for cy, fl in ((15.5, 1), (124.5, -1)):
        m = np.maximum(m, crescent_mask(K, W, H, 50, cy, 2.8, fl))
    return m

def emboss(mask, K, light=(-0.55, -0.75, 0.75), base=(0.76, 0.78, 0.84), hi=(1.0, 1.0, 1.0), shade=(0.36, 0.37, 0.5)):
    """마스크 → 돋을새김 은 (미리 곱한 RGBA)"""
    h = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), K * 0.32)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3)
    st = 1.6 / K
    n = np.dstack([-gx * st * K, -gy * st * K, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array(light, np.float32); L /= np.linalg.norm(L)
    dif = np.clip((n * L).sum(-1), 0, 1)
    Hh = L + np.array([0, 0, 1]); Hh /= np.linalg.norm(Hh)
    spec = np.clip((n * Hh).sum(-1), 0, 1) ** 40
    t = dif[..., None]
    col = np.array(shade) * (1 - t) + np.array(base) * t
    col = col + (np.array(hi) - col) * (spec[..., None] * 0.9)
    # 금속 결: 높이가 높은(가운데) 쪽을 조금 밝게
    col = col * (0.9 + 0.18 * smoothstep(0.3, 1.0, h)[..., None])
    a = np.clip(mask, 0, 1)
    return np.dstack([np.clip(col, 0, 1) * a[..., None], a]).astype(np.float32)

def pearl(H, W, K, seed=3):
    """흰 진주빛: 아주 옅은 분홍 · 하늘 · 민트 · 라일락이 잡음을 따라 흐른다"""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    n = fbm((H, W), 2, 5, seed); m = fbm((H, W), 5, 4, seed + 9)
    hue = (n * 2.2 + u / 160 + v / 220) % 1.0
    r = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.0)); g = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.33)); b = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.66))
    tint = np.dstack([r, g, b])
    base = np.array([0.955, 0.95, 0.965])
    img = base + (tint - 0.5) * 0.05 + (m[..., None] - 0.5) * 0.025
    vig = np.hypot((u - 50) / 62, (v - 70) / 82)
    img = img * (1 - 0.08 * smoothstep(0.55, 1.1, vig))[..., None] + np.array([0.0, 0.005, 0.02]) * smoothstep(0.6, 1.1, vig)[..., None]
    return img

def night_window(img, K, cx=50, cy=70, R=20.6):
    """가운데 둥근 창: 달이 뜬 밤하늘 + 옅은 구름"""
    H, W = img.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    d = np.hypot(u - cx, v - cy); m = smoothstep(R + 0.25, R - 0.25, d)
    mx, my, mr = cx + 5.5, cy - 6.5, 7.8
    dm = np.hypot(u - mx, v - my)
    sky = np.array([0.05, 0.08, 0.2])[None, None] * (1 - smoothstep(0, R * 1.3, d))[..., None] + np.array([0.1, 0.15, 0.32])[None, None] * smoothstep(0, R * 1.2, d)[..., None] * 0.5
    sky = sky + np.array([0.35, 0.45, 0.7]) * np.exp(-dm / 7.5)[..., None] * 0.45
    # 별
    rng = np.random.default_rng(8)
    for i in range(46):
        a = rng.uniform(0, 2 * math.pi); rr_ = R * math.sqrt(rng.uniform(0.02, 0.95)); sx, sy = cx + math.cos(a) * rr_, cy + math.sin(a) * rr_
        if math.hypot(sx - mx, sy - my) < mr * 1.6: continue
        s = rng.uniform(0.12, 0.28); e = np.exp(-((u - sx) ** 2 + (v - sy) ** 2) / (s * s))
        sky = sky + e[..., None] * np.array([0.85, 0.9, 1.0]) * rng.uniform(0.6, 1.0)
    # 보름달: 가장자리가 살짝 어둡고, 옅은 바다 무늬
    md = smoothstep(mr + 0.18, mr - 0.18, dm)
    mare = fbm((H, W), 18, 4, 77)
    limb = np.sqrt(np.clip(1 - (dm / mr) ** 2, 0, 1))
    mc = (np.array([0.93, 0.94, 0.98]) * (0.78 + 0.22 * limb)[..., None]) * (1 - 0.18 * smoothstep(0.5, 0.75, mare))[..., None]
    sky = sky * (1 - md[..., None]) + mc * md[..., None]
    # 구름 (아래쪽 · 달 앞을 살짝 지나가는 얇은 구름)
    cl = fbm((H, W), 7, 5, 55)
    band = np.exp(-((v - (cy + 9)) / 6.5) ** 2) * smoothstep(0.42, 0.75, cl) * 0.85 + np.exp(-((v - (my + 3.5)) / 1.4) ** 2) * smoothstep(0.5, 0.7, cl) * 0.45
    sky = sky * (1 - band[..., None] * 0.6) + np.array([0.75, 0.8, 0.92]) * band[..., None] * 0.6
    img[..., :3] = img[..., :3] * (1 - m[..., None]) + sky * m[..., None]
    # 창 안쪽 그림자 (테 밑)
    inner = smoothstep(R - 2.2, R, d) * m
    img[..., :3] *= (1 - 0.4 * inner)[..., None]

def phase_rgb(u, v, cx, cy, r, theta, lit=(0.93, 0.945, 0.985), dark=(0.1, 0.13, 0.28)):
    """달의 위상 원판 (색, 원판 마스크): theta 는 위상각 (0 그믐 · pi 보름). pi 까지는 오른쪽부터 차오르고, 그 뒤로는 오른쪽부터 기운다"""
    px = (u - cx) / r; py = (v - cy) / r
    s = np.sqrt(np.clip(1 - py * py, 0, 1))
    c = math.cos(theta); e = 2.2 / (r * 6)
    litm = smoothstep(c * s - e, c * s + e, px) if theta <= math.pi else smoothstep(-c * s + e, -c * s - e, px)
    d = np.hypot(px, py)
    disc = smoothstep(1 + e, 1 - e, d)
    limb = np.sqrt(np.clip(1 - d * d, 0, 1))
    L = np.array(lit) * (0.8 + 0.2 * limb)[..., None]
    D = np.array(dark) + np.array([0.04, 0.05, 0.08]) * limb[..., None]
    return D * (1 - litm[..., None]) + L * litm[..., None], disc

def rays_mask(K, W, H, cx, cy, r0, n, lens, w0, skip=()):
    """창 둘레의 은 빛살 (가늘어지는 선). skip: 빛살을 두지 않을 방향 [(각도, 반폭)]"""
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    for i in range(n):
        a = i / n * 2 * math.pi - math.pi / 2
        if any(abs(((a - ga + math.pi) % (2 * math.pi)) - math.pi) < gw for ga, gw in skip): continue
        L = lens[i % len(lens)]
        rib = tapered(np.array([[cx + math.cos(a) * (r0 + L * t), cy + math.sin(a) * (r0 + L * t)] for t in np.linspace(0, 1, 24)]), w0, 0.04) * K
        g.move_to(*rib[0])
        for q in rib[1:]: g.line_to(*q)
        g.close_path(); g.fill()
    return pen.array()[..., 3]

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    img[..., :3] = pearl(H, W, K)
    cx, cy = 50, 70
    d = np.hypot(u - cx, v - cy)
    # 달빛 오라: 창 둘레에 옅은 푸른 라일락 빛 (은 빛살이 돋보이게)
    aura = np.exp(-((d - 27) / 15) ** 2) * smoothstep(20, 27, d)
    img[..., :3] = img[..., :3] * (1 - aura[..., None] * 0.32) + np.array([0.80, 0.84, 0.95]) * aura[..., None] * 0.32
    night_window(img, K)
    # 창 속: 보름달 달무리 + 반짝이는 네 갈래 별
    mx, my = cx + 5.5, cy - 6.5
    dm = np.hypot(u - mx, v - my); win = smoothstep(20.85, 20.35, d)
    halo = (np.exp(-((dm - 8.4) / 1.6) ** 2) * 0.22 + np.exp(-np.clip(dm - 7.8, 0, None) / 6) * 0.18) * win * smoothstep(7.6, 8.2, dm)
    img[..., :3] += np.array([0.75, 0.82, 1.0]) * halo[..., None]
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    for (sx, sy, L) in [(cx - 11, cy - 9, 2.6), (cx - 4, cy + 2.5, 1.7), (cx + 11.5, cy + 6.5, 2.1), (cx - 14, cy + 6, 1.4), (cx + 1, cy - 14, 1.5)]:
        q = star4(sx, sy, L, L * 0.13, minor=0.3) * K
        g.move_to(*q[0])
        for p in q[1:]: g.line_to(*p)
        g.close_path(); g.fill()
    st = pen.array(); gl = glow(st, 1.6 * K, 1.6); gl[..., :3] = np.array([0.7, 0.8, 1.0]) * gl[..., 3:4]
    add(img, gl, 0.8); add(img, st, 1.0)
    # 은 장식: 테 · 모서리 별 · 위아래 초승달 · 창 고리와 잎 + 위상 창의 은 테 + 빛살 (위상 창 자리는 비운다)
    R_ph, r_ph = 31.6, 3.05
    ph = [i / 8 * 2 * math.pi for i in range(8)]  # 0 = 위, 시계 방향
    def bezels(g):
        for a in ph:
            g.new_path(); g.arc((cx + math.sin(a) * R_ph) * K, (cy - math.cos(a) * R_ph) * K, (r_ph + 0.5) * K, 0, 2 * math.pi); g.set_line_width(0.75 * K); g.stroke()
    rays = rays_mask(K, W, H, cx, cy, 28.2, 64, [12.8, 6.4, 9.6, 6.4], 0.62, skip=[(a - math.pi / 2, 0.075) for a in ph])
    mask = np.maximum(ornament_mask(K, W, H, bezels), rays * (0.85 - 0.6 * smoothstep(28, 41, d)))
    # 그림자 (오른쪽 아래로 살짝, 흐리게) → 흰 바탕에서 은이 또렷해진다
    sh = cv2.warpAffine(cv2.GaussianBlur(mask, (0, 0), K * 0.55), np.float32([[1, 0, 0.55 * K], [0, 1, 0.8 * K]]), (W, H))
    img[..., :3] *= (1 - 0.34 * sh)[..., None]
    # 위상 여덟: 작은 밤하늘 창 안의 달 (위 보름 → 시계 방향으로 기울어 아래 그믐 → 다시 차오름)
    for a in ph:
        x, y = cx + math.sin(a) * R_ph, cy - math.cos(a) * R_ph
        theta = (math.pi + a) % (2 * math.pi)
        dd = np.hypot(u - x, v - y); wm = smoothstep(r_ph + 0.12, r_ph - 0.12, dd)
        skyc = np.array([0.05, 0.08, 0.2]) + np.array([0.06, 0.08, 0.16]) * np.clip(dd / r_ph, 0, 1)[..., None]
        img[..., :3] = img[..., :3] * (1 - wm[..., None]) + skyc * wm[..., None]
        rgb, disc = phase_rgb(u, v, x, y, r_ph * 0.74, theta)
        img[..., :3] = img[..., :3] * (1 - disc[..., None]) + rgb * disc[..., None]
        lit = (1 - math.cos(theta)) / 2  # 밝은 만큼 둘레가 빛난다
        bloom = np.exp(-np.clip(dd - r_ph * 0.74, 0, None) / 0.9) * wm * (1 - disc) * (0.15 + 0.75 * lit)
        img[..., :3] += np.array([0.55, 0.62, 0.85]) * bloom[..., None] * 0.35
        img[..., :3] *= (1 - 0.35 * smoothstep(r_ph - 0.9, r_ph, dd) * wm)[..., None]
    over(img, emboss(mask, K))
    # 모서리 별에 은은한 빛
    lights = sum(np.exp(-np.hypot(u - x, v - y) / 2.2) for (x, y) in ((14, 14), (86, 14), (14, 126), (86, 126)))
    img[..., :3] += np.array([0.5, 0.55, 0.7])[None, None] * lights[..., None] * 0.12
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'moon/back.webp', size=(px, int(px * 1.4)), q=90, alpha=False)
    preview(img, '/tmp/art/moon_back.png')
    return p

def moon(S=320):
    W = H = S * 2; c = W / 2; R = W * 0.46
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot(xx - c, yy - c)
    m = smoothstep(R + 1.5, R - 1.5, d)
    limb = np.sqrt(np.clip(1 - (d / R) ** 2, 0, 1))
    mare = fbm((H, W), 5, 6, 91); cr = fbm((H, W), 22, 3, 93)
    col = np.array([0.95, 0.96, 1.0]) * (0.7 + 0.3 * limb)[..., None]
    col = col * (1 - 0.3 * smoothstep(0.5, 0.7, mare))[..., None] * (1 - 0.07 * smoothstep(0.55, 0.8, cr))[..., None]
    # 크레이터 몇 개
    rng = np.random.default_rng(4)
    for i in range(18):
        a = rng.uniform(0, 2 * math.pi); rr_ = R * math.sqrt(rng.uniform(0, 0.8)); x0, y0 = c + math.cos(a) * rr_, c + math.sin(a) * rr_; s = R * rng.uniform(0.03, 0.09)
        dd = np.hypot(xx - x0, yy - y0)
        col = col * (1 - 0.12 * np.exp(-((dd - s) / (s * 0.35)) ** 2) * 0)[..., None]
        col = col * (1 - 0.07 * smoothstep(s, s * 0.4, dd))[..., None] + 0.018 * np.exp(-((dd - s) / (s * 0.3)) ** 2)[..., None]
    img = np.dstack([np.clip(col, 0, 1) * m[..., None], m]).astype(np.float32)
    p = save(img, 'moon/moon.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/moon_moon.png', bg=(30, 40, 70))
    return p

def spirit(Wt=96, Ht=192):
    """은빛 넋: 둥근 머리 + 흐르는 꼬리 (위가 머리). 알파 = 밝기"""
    W, H = Wt * 2, Ht * 2
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / W - 0.5; v = yy / H
    hx, hy, hr = 0.0, 0.22, 0.24
    t = np.clip((v - hy) / (1 - hy), 0, 1)
    sway = 0.1 * np.sin(t * 4.6) * t
    width = hr * (1 - t) ** 0.75 * (1 + 0.3 * np.sin(t * 8) * t)
    body = np.where(v < hy, smoothstep(hr * 1.02, hr * 0.6, np.hypot((u - hx) * 1.0, (v - hy) * (W / H) * 2.0)), smoothstep(width + 0.015, width * 0.3, np.abs(u - hx - sway)))
    core = np.exp(-(np.hypot(u - hx, (v - hy - 0.01) * 0.5) / 0.08) ** 2)
    wisp = fbm((H, W), 4, 4, 12)
    a = np.clip(body * (0.5 + 0.5 * wisp) * (1 - 0.75 * t ** 1.2) + core * 0.9, 0, 1)
    a = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 6)
    col = np.array([0.9, 0.94, 1.0]) * (1 - 0.15 * t)[..., None] + np.array([0.1, 0.06, 0.0]) * core[..., None]
    img = np.dstack([np.clip(col, 0, 1) * a[..., None], a]).astype(np.float32)
    p = save(img, 'moon/spirit.webp', size=(Wt, Ht), q=86)
    preview(img, '/tmp/art/moon_spirit.png', bg=(30, 110, 70))
    return p

def mist(Wt=512, Ht=160):
    W, H = Wt * 2, Ht * 2
    n = fbm((H, W), 6, 6, 31) * 0.6 + fbm((H, W), 3, 4, 33) * 0.4
    # 가로로 이어지게: 왼쪽 끝과 오른쪽 끝을 섞는다
    f = np.linspace(0, 1, W)[None, :]
    n2 = np.roll(n, W // 2, axis=1)
    w = np.minimum(f, 1 - f) * 2
    n = n * np.clip(w * 3, 0, 1) + n2 * (1 - np.clip(w * 3, 0, 1))
    v = np.linspace(0, 1, H)[:, None]
    a = smoothstep(0.38, 0.8, n) * np.exp(-((v - 0.55) / 0.3) ** 2)
    a = np.clip(a * 1.1, 0, 1).astype(np.float32)
    img = np.dstack([np.ones_like(a)[..., None].repeat(3, 2)[..., 0] * a * 0.94, a * 0.96, a, a]).astype(np.float32)
    p = save(img, 'moon/mist.webp', size=(Wt, Ht), q=80)
    preview(img, '/tmp/art/moon_mist.png', bg=(30, 110, 70))
    return p

def ring(S=360):
    """캐릭터 테두리: 은 넝쿨 화환 (가운데는 얼굴 자리), 위에 초승달"""
    W = H = S * 2; c = W / 2; K = W / 100
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    r0, r1 = 0.262 * W, 0.352 * W
    g.new_path(); g.arc(c, c, r0 + 0.008 * W, 0, 2 * math.pi); g.set_line_width(0.018 * W); g.stroke()
    g.new_path(); g.arc(c, c, r1 - 0.006 * W, 0, 2 * math.pi); g.set_line_width(0.01 * W); g.stroke()
    # 화환: 고리를 따라 소용돌이와 잎이 번갈아
    N = 10
    for i in range(N):
        a0 = i / N * 2 * math.pi - math.pi / 2
        if i == 0: continue  # 위는 초승달 자리
        rm = (r0 + r1) / 2
        pts = []
        for t in np.linspace(0, 1, 30):
            a = a0 + t * (2 * math.pi / N) * 0.75; rr_ = rm + 0.018 * W * math.sin(t * math.pi * 2)
            pts.append((c + math.cos(a) * rr_, c + math.sin(a) * rr_))
        pts = np.array(pts)
        poly = tapered(pts, 0.017 * W, 0.006 * W)
        g.move_to(*poly[0])
        for p in poly[1:]: g.line_to(*p)
        g.close_path(); g.fill()
        e = pts[-1]; sp = spiral(e[0] + 0.012 * W * math.cos(a0 + 1.9), e[1] + 0.012 * W * math.sin(a0 + 1.9), 0.012 * W, 0.002 * W, a0 + 1.9 + math.pi, 1, 30)
        poly = tapered(sp, 0.008 * W, 0.003 * W); g.move_to(*poly[0])
        for p in poly[1:]: g.line_to(*p)
        g.close_path(); g.fill()
        p, ang = along(pts, 0.35)
        lf = leaf_poly(p[0], p[1], ang + 0.9 * (1 if i % 2 else -1), 0.062 * W, 0.022 * W)
        g.move_to(*lf[0])
        for q in lf[1:]: g.line_to(*q)
        g.close_path(); g.fill()
    # 위 초승달
    cy = c - (r0 + r1) / 2
    g.new_path(); g.arc(c, cy, 0.06 * W, 0, 2 * math.pi); g.new_sub_path(); g.arc(c + 0.026 * W, cy - 0.014 * W, 0.05 * W, 0, 2 * math.pi)
    g.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); g.fill(); g.set_fill_rule(cairo.FILL_RULE_WINDING)
    mask = pen.array()[..., 3]
    img = emboss(mask, K * 1.0)
    shd = cv2.GaussianBlur(mask, (0, 0), W * 0.006); dark = np.zeros_like(img); dark[..., 3] = np.clip(shd * 0.55, 0, 1); dark[..., :3] = np.array([0.18, 0.2, 0.32]) * dark[..., 3:4]
    over(dark, img); img = dark
    # 진주 구슬 몇 알
    bp = Pen(W, H); g = bp.g
    for i in range(N):
        a = (i + 0.5) / N * 2 * math.pi - math.pi / 2
        x, y = c + math.cos(a) * r1 * 0.985, c + math.sin(a) * r1 * 0.985; r_ = 0.011 * W
        gr = cairo.RadialGradient(x - r_ * 0.35, y - r_ * 0.35, 0, x, y, r_); gr.add_color_stop_rgba(0, 1, 1, 1, 1); gr.add_color_stop_rgba(0.6, 0.9, 0.9, 0.96, 1); gr.add_color_stop_rgba(1, 0.7, 0.72, 0.82, 1)
        g.arc(x, y, r_, 0, 2 * math.pi); g.set_source(gr); g.fill()
    over(img, bp.array())
    # 은은한 달빛 번짐
    glowl = blur(img, W * 0.012); out = np.zeros_like(img); out[..., :3] = glowl[..., :3] * np.array([0.8, 0.88, 1.0]); out[..., 3] = glowl[..., 3] * 0.5
    over(out, img)
    p = save(out, 'moon/ring.webp', size=(S, S), q=88)
    preview(out, '/tmp/art/moon_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'moon', 'spirit', 'mist', 'ring']
    for w in what: print(globals()[w]())
