# 오페라 세트 그림 (자수정 750, 5단계): 금빛 무대 액자 안, 묶어 올린 벨벳 커튼 사이로 조명이 떨어지고 무대 위에 장미 한 송이.
#  · back.webp: 무대 안쪽 (어두운 벽 + 마루 + 조명 웅덩이 + 장미)
#  · curtain.webp: 왼쪽 벨벳 커튼 (금 끈으로 묶은 모양, 투명). 오른쪽은 뒤집어 쓴다. CSS 가 살랑이게 한다
#  · top.webp: 위 주름 장막(밸런스) + 금 액자 (투명, 맨 위에 얹는다)
#  · drape.webp: 곧게 내려온 커튼 한 폭 (효과용: 접을 때 닫히고, 이길 때 열린다)
#  · rose.webp: 붉은 장미 한 송이 (효과용, 투명)
#  · ring.webp: 캐릭터 테두리 — 금 테 + 벨벳 + 장미
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import emboss, smoothstep

GOLD = dict(base=(0.88, 0.68, 0.3), hi=(1.0, 0.96, 0.78), shade=(0.36, 0.2, 0.05))
VEL = np.array([0.6, 0.04, 0.11]); VEL_HI = np.array([0.95, 0.3, 0.36]); VEL_SH = np.array([0.12, 0.0, 0.03])

def velvet(H, W, K, folds=7.0, seed=1, x0=0.0):
    """벨벳 주름: 세로로 접힌 결. 돌려 주는 값 RGB (가로 위치 u 0~1 기준으로 접힘)"""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / W + x0; v = yy / H
    wob = (fbm((H, W), 3, 4, seed) - 0.5) * 0.5
    ph = u * folds * 2 * math.pi + wob * 2.5 + v * 0.8
    f = 0.5 + 0.5 * np.cos(ph)
    ridge = f ** 3.0; deep = (1 - f) ** 2.2
    nap = fbm((H, W), 40, 3, seed + 5)  # 벨벳 결
    t = (0.35 + 0.65 * f)[..., None]
    col = VEL_SH * (1 - t) + VEL * t
    col = col + (VEL_HI - col) * (ridge[..., None] * 0.55) - col * (deep[..., None] * 0.45)
    col = col * (0.92 + 0.16 * nap[..., None])
    return np.clip(col, 0, 1)

def fringe(g, x0, x1, y, K, h=2.4):
    """금 술 장식 한 줄 (x0~x1, y 에서 아래로 h)"""
    n = int((x1 - x0) / 1.1)
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        gr = cairo.LinearGradient(0, y * K, 0, (y + h) * K); gr.add_color_stop_rgba(0, 1, 0.9, 0.55, 1); gr.add_color_stop_rgba(1, 0.65, 0.42, 0.1, 1)
        g.move_to((x - 0.35) * K, y * K); g.line_to((x + 0.35) * K, y * K); g.line_to((x + 0.12) * K, (y + h) * K); g.line_to((x - 0.12) * K, (y + h) * K); g.close_path(); g.set_source(gr); g.fill()

def rose_img(S=256, seed=2):
    """장미 한 송이 (위에서 비스듬히 본 모양): 겹겹이 감긴 꽃잎 + 잎 두 장"""
    pen = Pen(S, S); g = pen.g; c = S / 2; rng = np.random.default_rng(seed)
    # 잎
    for ang, L in ((2.3, 0.46), (0.75, 0.4)):
        x, y = c + math.cos(ang) * S * 0.16, c + math.sin(ang) * S * 0.16
        cs, sn = math.cos(ang), math.sin(ang)
        pts = [(x + (t * L * S) * cs - (math.sin(math.pi * t) * 0.13 * S * (1 - 0.3 * t)) * sn, y + (t * L * S) * sn + (math.sin(math.pi * t) * 0.13 * S * (1 - 0.3 * t)) * cs) for t in np.linspace(0, 1, 16)]
        pts += [(x + (t * L * S) * cs + (math.sin(math.pi * t) * 0.1 * S) * sn, y + (t * L * S) * sn - (math.sin(math.pi * t) * 0.1 * S) * cs) for t in np.linspace(1, 0, 16)]
        g.move_to(*pts[0])
        for p in pts[1:]: g.line_to(*p)
        g.close_path()
        gr = cairo.LinearGradient(x, y, x + cs * L * S, y + sn * L * S); gr.add_color_stop_rgba(0, 0.12, 0.35, 0.14, 1); gr.add_color_stop_rgba(1, 0.3, 0.6, 0.25, 1)
        g.set_source(gr); g.fill_preserve(); g.set_source_rgba(0.05, 0.2, 0.08, 0.8); g.set_line_width(S * 0.006); g.stroke()
        g.move_to(x, y); g.line_to(x + cs * L * S * 0.85, y + sn * L * S * 0.85); g.set_source_rgba(0.6, 0.85, 0.5, 0.5); g.set_line_width(S * 0.006); g.stroke()
    # 꽃잎: 바깥에서 안으로 겹겹이
    layers = [(0.34, 6, 0.0), (0.27, 5, 0.5), (0.2, 5, 1.1), (0.13, 4, 1.7), (0.07, 3, 2.3)]
    for li, (R, n, ph) in enumerate(layers):
        for i in range(n):
            a = ph + i * 2 * math.pi / n + rng.uniform(-0.15, 0.15)
            x, y = c + math.cos(a) * R * S * 0.35, c + math.sin(a) * R * S * 0.35
            w = R * S * 1.05; hgt = R * S * 0.85
            g.save(); g.translate(x, y); g.rotate(a + math.pi / 2)
            g.move_to(-w / 2, hgt * 0.2); g.curve_to(-w / 2, -hgt * 0.7, w / 2, -hgt * 0.7, w / 2, hgt * 0.2); g.curve_to(w * 0.3, hgt * 0.5, -w * 0.3, hgt * 0.5, -w / 2, hgt * 0.2); g.close_path()
            dk = 0.55 + 0.45 * (li / (len(layers) - 1))
            gr = cairo.RadialGradient(0, hgt * 0.4, 0, 0, hgt * 0.1, w * 0.7)
            gr.add_color_stop_rgba(0, 0.35 * dk, 0.0, 0.03, 1); gr.add_color_stop_rgba(0.6, 0.78 * dk + 0.1, 0.05, 0.12, 1); gr.add_color_stop_rgba(1, 0.98, 0.3, 0.36, 1)
            g.set_source(gr); g.fill_preserve(); g.set_source_rgba(0.25, 0.0, 0.04, 0.6); g.set_line_width(S * 0.005); g.stroke()
            # 꽃잎 끝의 밝은 테
            g.move_to(-w * 0.42, -hgt * 0.3); g.curve_to(-w * 0.3, -hgt * 0.62, w * 0.3, -hgt * 0.62, w * 0.42, -hgt * 0.3)
            g.set_source_rgba(1, 0.55, 0.6, 0.55); g.set_line_width(S * 0.008); g.stroke()
            g.restore()
    g.arc(c, c, S * 0.03, 0, 2 * math.pi); g.set_source_rgba(0.3, 0.0, 0.03, 1); g.fill()
    return pen.array()

def rose(S=128):
    img = rose_img(S * 2)
    p = save(img, 'opera/rose.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/op_rose.png', bg=(30, 110, 70))
    return p

def curtain_shape(K):
    """왼쪽 묶은 커튼의 안쪽 가장자리 (카드 단위) — 위는 넓고, 묶은 곳(y=84)에서 좁고, 아래는 다시 퍼진다"""
    ys = np.linspace(0, 140, 200)
    xe = np.where(ys < 84, 36 - 24 * smoothstep(10, 84, ys) ** 1.4, 12 + 18 * smoothstep(84, 132, ys) ** 0.8)
    return ys, xe

def curtain(px=450):
    """카드 뒷면용 왼쪽 커튼 (카드 전체 크기 캔버스에 그린다, 투명)"""
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    ys, xe = curtain_shape(K)
    pen = Pen(W, H); g = pen.g
    g.move_to(0, 0)
    for y, x in zip(ys, xe): g.line_to(x * K, y * K)
    g.line_to(0, H); g.close_path(); g.set_source_rgba(1, 1, 1, 1); g.fill()
    mask = pen.array()[..., 3]
    # 주름: 묶은 곳으로 모이게 가로 위치를 그 높이의 폭으로 나눈다
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    xe_y = np.interp(v[:, 0], ys, xe)[:, None]
    uu = np.clip(u / np.maximum(xe_y, 1), 0, 1)
    wob = (fbm((H, W), 3, 4, 7) - 0.5) * 0.4
    ph = uu * 5.5 * 2 * math.pi + wob * 2
    f = 0.5 + 0.5 * np.cos(ph)
    nap = fbm((H, W), 40, 3, 9)
    t = (0.32 + 0.68 * f)[..., None]
    col = VEL_SH * (1 - t) + VEL * t
    col = col + (VEL_HI - col) * (f[..., None] ** 3 * 0.55) - col * ((1 - f)[..., None] ** 2.2 * 0.45)
    col = col * (0.92 + 0.16 * nap[..., None])
    # 안쪽 가장자리 빛 (조명을 받는다) · 묶인 곳 그림자
    edge = np.exp(-((xe_y - u) / 1.6) ** 2)
    col = col + np.array([0.35, 0.12, 0.1]) * edge[..., None] * 0.6
    col = col * (1 - 0.35 * np.exp(-((v - 84) / 5) ** 2))[..., None]
    img = np.dstack([np.clip(col, 0, 1) * mask[..., None], mask]).astype(np.float32)
    # 금 끈과 술
    tp = Pen(W, H); g = tp.g
    g.move_to(0, 81 * K); g.curve_to(8 * K, 79 * K, 14 * K, 82 * K, 16 * K, 85 * K); g.set_source_rgba(1, 1, 1, 1); g.set_line_width(1.6 * K); g.stroke()
    g.new_path(); g.arc(15.5 * K, 85 * K, 1.7 * K, 0, 2 * math.pi); g.fill()
    g.move_to(14.6 * K, 86 * K); g.line_to(16.4 * K, 86 * K); g.line_to(17.4 * K, 93 * K); g.line_to(13.6 * K, 93 * K); g.close_path(); g.fill()
    gold = emboss(tp.array()[..., 3], K, **GOLD)
    over(img, gold)
    p = save(img, 'opera/curtain.webp', size=(px, int(px * 1.4)), q=86)
    preview(img, '/tmp/art/op_curtain.png', bg=(30, 30, 34))
    return p

def drape(Wt=256, Ht=512):
    """곧게 내려온 커튼 한 폭 + 아래 금 술 (효과용)"""
    W, H = Wt * 2, Ht * 2; K = W / 40.0
    col = velvet(H, W, K, folds=5.0, seed=3)
    v = np.linspace(0, 1, H)[:, None, None]
    col = col * (0.75 + 0.25 * (1 - v))  # 아래가 조금 어둡다
    img = np.dstack([col, np.ones((H, W))]).astype(np.float32)
    tp = Pen(W, H); g = tp.g; g.set_source_rgba(1, 1, 1, 1)
    g.rectangle(0, H - 4.2 * K, W, 1.4 * K); g.fill()
    gm = tp.array()[..., 3]; gold = emboss(gm, K, **GOLD); over(img, gold)
    fp = Pen(W, H); fringe(fp.g, 0, 40, H / K - 2.8, K, 2.6); over(img, fp.array())
    p = save(img, 'opera/drape.webp', size=(Wt, Ht), q=84)
    preview(img, '/tmp/art/op_drape.png')
    return p

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 무대 안 벽: 검붉은 어둠, 조명이 닿는 가운데만 조금 밝다
    r = np.hypot((u - 50) / 40, (v - 78) / 60)
    wall = np.array([0.1, 0.02, 0.035]) + np.array([0.22, 0.07, 0.06]) * np.exp(-r * r * 2.2)[..., None]
    img[..., :3] = wall * (0.85 + 0.15 * fbm((H, W), 6, 3, 4)[..., None])
    # 마루: y 104 아래, 소실점(50, 62)으로 모이는 널빤지
    floor = smoothstep(103.5, 104.5, v)
    vp = np.array([50, 62.0])
    ang = np.arctan2(u - vp[0], np.maximum(v - vp[1], 1))
    boards = 0.5 + 0.5 * np.cos(ang * 46)
    plank = np.array([0.34, 0.18, 0.08]) * (0.75 + 0.25 * fbm((H, W), 18, 4, 6))[..., None] * (0.85 + 0.15 * boards[..., None])
    plank = plank * (0.55 + 0.45 * smoothstep(104, 128, v))[..., None]
    img[..., :3] = img[..., :3] * (1 - floor[..., None]) + plank * floor[..., None]
    img[..., :3] *= (1 - 0.6 * np.exp(-((v - 104.5) / 0.6) ** 2))[..., None]  # 무대 앞끝 선
    # 조명: 위에서 떨어지는 빛기둥 + 마루의 빛 웅덩이
    cone_w = 7 + (v - 6) * 0.2
    cone = smoothstep(cone_w, cone_w * 0.4, np.abs(u - 50)) * smoothstep(6, 30, v) * (1 - floor * 0.6)
    pool = np.exp(-(((u - 50) / 22) ** 2 + ((v - 117) / 7) ** 2))
    warm = np.array([1.0, 0.88, 0.62])
    img[..., :3] = img[..., :3] + warm * (cone * 0.2)[..., None] + warm * (pool * 0.55)[..., None] * floor[..., None]
    # 빛 속 먼지
    rng = np.random.default_rng(5); dp = Pen(W, H); g = dp.g
    for i in range(70):
        y = rng.uniform(18, 104); x = 50 + rng.uniform(-1, 1) * (7 + (y - 6) * 0.2) * 0.8; s = rng.uniform(0.12, 0.32) * K
        gr = cairo.RadialGradient(x * K, y * K, 0, x * K, y * K, s * 2); gr.add_color_stop_rgba(0, 1, 0.95, 0.8, 0.8); gr.add_color_stop_rgba(1, 1, 0.9, 0.7, 0)
        g.arc(x * K, y * K, s * 2, 0, 2 * math.pi); g.set_source(gr); g.fill()
    add(img, dp.array(), 0.8)
    # 장미 한 송이: 빛 웅덩이 가운데에 비스듬히 놓였다
    R = rose_img(int(30 * K))
    R = cv2.resize(R, (int(30 * K), int(30 * K * 0.62)), interpolation=cv2.INTER_AREA)  # 바닥에 누운 것처럼 납작하게
    rh, rw = R.shape[:2]; x0 = int(50 * K - rw / 2); y0 = int(116 * K - rh / 2)
    sh = np.zeros_like(img); sh[y0 + int(1.2 * K):y0 + int(1.2 * K) + rh, x0:x0 + rw, 3] = R[..., 3] * 0.6
    sh = blur(sh, K * 0.8); img[..., :3] *= (1 - sh[..., 3:4])
    layer = np.zeros_like(img); layer[y0:y0 + rh, x0:x0 + rw] = R; over(img, layer)
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'opera/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/op_back.png')
    return p

def top(px=450):
    """위 주름 장막(밸런스) 세 자락 + 금 액자 (투명 겹)"""
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    # 밸런스: 위 가장자리에서 세 번 늘어진 주름 (아래 끝이 부채꼴)
    sw = 100 / 3; sx = (u % sw) / sw
    bottom = 16 + 7.5 * np.sin(sx * math.pi) ** 0.8
    m = smoothstep(bottom + 0.3, bottom - 0.3, v) * smoothstep(3.6, 4.4, v)
    fold = 0.5 + 0.5 * np.cos(sx * 2 * math.pi * 3 + (v / bottom) * 1.2)
    vcol = VEL_SH * (1 - (0.35 + 0.65 * fold))[..., None] + VEL * (0.35 + 0.65 * fold)[..., None]
    vcol = vcol + (VEL_HI - vcol) * (fold[..., None] ** 3 * 0.5)
    vcol = vcol * (0.6 + 0.4 * (v / np.maximum(bottom, 1)))[..., None]
    img = np.dstack([np.clip(vcol, 0, 1) * m[..., None], m]).astype(np.float32)
    # 밸런스 아래 금 술
    fp = Pen(W, H); g = fp.g
    for i in range(3):
        for j in range(24):
            t = (j + 0.5) / 24; x = i * sw + t * sw; y = 16 + 7.5 * math.sin(t * math.pi) ** 0.8
            gr = cairo.LinearGradient(0, y * K, 0, (y + 2.2) * K); gr.add_color_stop_rgba(0, 1, 0.9, 0.55, 1); gr.add_color_stop_rgba(1, 0.65, 0.42, 0.1, 1)
            g.move_to((x - 0.4) * K, (y - 0.2) * K); g.line_to((x + 0.4) * K, (y - 0.2) * K); g.line_to((x + 0.14) * K, (y + 2.2) * K); g.line_to((x - 0.14) * K, (y + 2.2) * K); g.close_path(); g.set_source(gr); g.fill()
    # 금 액자: 두 줄 테 + 위 가운데 왕관 장식 + 아래 무대 앞 가로대
    tp = Pen(W, H); g = tp.g; g.set_source_rgba(1, 1, 1, 1)
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(3.4, 6.5, 2.4); rr(6.6, 4, 0.6)
    g.rectangle(6 * K, 131.5 * K, 88 * K, 1.6 * K); g.fill()
    # 위 가운데 장식: 부채꼴 조개 + 소용돌이 둘
    cx, cy = 50, 5.2
    for i in range(7):
        a = math.pi + (i + 0.5) / 7 * math.pi
        g.move_to(cx * K, (cy + 4) * K); g.line_to((cx + math.cos(a) * 6.5) * K, (cy + 4 + math.sin(a) * 6.5) * K); g.set_line_width(0.9 * K); g.stroke()
    g.new_path(); g.arc(cx * K, (cy + 4) * K, 6.6 * K, math.pi, 2 * math.pi); g.set_line_width(1.1 * K); g.stroke()
    g.new_path(); g.arc(cx * K, (cy + 4) * K, 1.6 * K, 0, 2 * math.pi); g.fill()
    for sg in (-1, 1):
        g.new_path(); g.arc((cx + sg * 9.5) * K, (cy + 2.8) * K, 2.2 * K, 0, 2 * math.pi); g.set_line_width(0.8 * K); g.stroke()
        g.new_path(); g.arc((cx + sg * 9.5) * K, (cy + 2.8) * K, 0.8 * K, 0, 2 * math.pi); g.fill()
    # 모서리 장식
    for (x, y) in [(10, 10), (90, 10), (10, 130), (90, 130)]:
        g.new_path(); g.arc(x * K, y * K, 1.5 * K, 0, 2 * math.pi); g.fill()
    gm = tp.array()[..., 3]
    sh = cv2.GaussianBlur(gm, (0, 0), K * 0.5); shd = np.zeros_like(img); shd[..., 3] = np.clip(sh * 0.6, 0, 1)
    over(img, shd); over(img, fp.array())
    gold = emboss(gm, K, **GOLD)
    over(img, gold)
    p = save(img, 'opera/top.webp', size=(px, int(px * 1.4)), q=88)
    preview(img, '/tmp/art/op_top.png', bg=(30, 30, 34))
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W; th = np.arctan2(yy - c, xx - c)
    r0, r1 = 0.258, 0.352
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    f = 0.5 + 0.5 * np.cos(th * 24)
    col = VEL_SH * (1 - (0.4 + 0.6 * f))[..., None] + VEL * (0.4 + 0.6 * f)[..., None]
    col = col + (VEL_HI - col) * (f[..., None] ** 3 * 0.45)
    img = np.dstack([np.clip(col, 0, 1) * m[..., None], m]).astype(np.float32)
    tp = Pen(W, W); g = tp.g; g.set_source_rgba(1, 1, 1, 1)
    for rr_, w in ((r0, 0.016), (r1, 0.02)):
        g.new_path(); g.arc(c, c, rr_ * W, 0, 2 * math.pi); g.set_line_width(w * W); g.stroke()
    for i in range(16):
        a = i / 16 * 2 * math.pi; x, y = c + math.cos(a) * r1 * W, c + math.sin(a) * r1 * W
        g.new_path(); g.arc(x, y, 0.012 * W, 0, 2 * math.pi); g.fill()
    gold = emboss(tp.array()[..., 3], K, **GOLD)
    over(img, gold)
    R = rose_img(int(W * 0.3))
    rh, rw = R.shape[:2]; x0 = int(c + math.cos(0.8) * (r0 + r1) / 2 * W - rw / 2); y0 = int(c + math.sin(0.8) * (r0 + r1) / 2 * W - rh / 2)
    layer = np.zeros_like(img); layer[y0:y0 + rh, x0:x0 + rw] = R; over(img, layer)
    p = save(img, 'opera/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/op_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'curtain', 'top', 'drape', 'rose', 'ring']
    for w in what: print(globals()[w]())
