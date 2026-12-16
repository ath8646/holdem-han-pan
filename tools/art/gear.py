# 톱니바퀴 세트 그림 (자수정 300, 3단계): 놋쇠 판 위에서 맞물린 톱니바퀴들이 돌고 김이 오른다.
#  · back.webp: 짙은 가죽빛 바탕 + 놋쇠 판 테 · 리벳 · 관 (톱니는 따로)
#  · cog_a.webp (이 16) · cog_b.webp (이 10) · cog_c.webp (이 24): 놋쇠 톱니바퀴 (투명) — CSS · 효과가 돌린다
#  · ring.webp: 캐릭터 테두리 — 놋쇠 톱니 고리
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep, emboss

BRASS = dict(base=(0.86, 0.66, 0.3), hi=(1.0, 0.95, 0.72), shade=(0.33, 0.2, 0.06))
COPPER = dict(base=(0.78, 0.45, 0.25), hi=(1.0, 0.85, 0.7), shade=(0.3, 0.12, 0.05))

def cog_mask(S, teeth, ro=0.94, ri=0.8, hub=0.2, spokes=5, win=True):
    pen = Pen(S, S); g = pen.g; c = S / 2; R = c
    pts = []
    for i in range(teeth):
        a = i * 2 * math.pi / teeth; da = 2 * math.pi / teeth
        for t, rr in ((0.0, ri), (0.12, ro), (0.42, ro), (0.54, ri)):
            pts.append((c + math.cos(a + t * da) * rr * R, c + math.sin(a + t * da) * rr * R))
    g.move_to(*pts[0])
    for p in pts[1:]: g.line_to(*p)
    g.close_path(); g.set_source_rgba(1, 1, 1, 1); g.fill()
    if win:  # 살 사이 구멍
        g.set_operator(cairo.OPERATOR_CLEAR)
        for i in range(spokes):
            a0 = i * 2 * math.pi / spokes + 0.18; a1 = (i + 1) * 2 * math.pi / spokes - 0.18
            g.new_path(); g.arc(c, c, ri * R * 0.82, a0, a1); g.arc_negative(c, c, (hub + 0.1) * R, a1 - 0.08, a0 + 0.08); g.close_path(); g.fill()
        g.new_path(); g.arc(c, c, hub * 0.42 * R, 0, 2 * math.pi); g.fill()
        g.set_operator(cairo.OPERATOR_OVER)
    return pen.array()[..., 3]

def cog(name, S, teeth, spokes, metal=BRASS):
    W = S * 2; K = W / 100
    m = cog_mask(W, teeth, spokes=spokes)
    img = emboss(m, K * 0.9, **metal)
    # 바퀴 면의 결 (돌아간 자국) + 가운데 축 테
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); c = W / 2; r = np.hypot(xx - c, yy - c) / c; th = np.arctan2(yy - c, xx - c)
    brushed = 0.92 + 0.08 * np.cos(r * 90 + fbm((W, W), 8, 2, teeth)[..., None][..., 0] * 3)
    img[..., :3] *= brushed[..., None]
    rim = np.exp(-((r - 0.25) / 0.012) ** 2) * m
    img[..., :3] = np.clip(img[..., :3] * (1 - 0.35 * rim[..., None]), 0, 1)
    p = save(img, 'gear/' + name + '.webp', size=(S, S), q=86)
    preview(img, '/tmp/art/ge_' + name + '.png', bg=(34, 22, 14))
    return p

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 가죽빛 바탕: 짙은 갈색 + 결 + 가운데가 조금 밝다
    n = fbm((H, W), 10, 5, 3); r = np.hypot((u - 50) / 60, (v - 70) / 80)
    img[..., :3] = np.array([0.15, 0.09, 0.05]) * (0.8 + 0.4 * n[..., None]) * (1.2 - 0.5 * smoothstep(0.1, 1.1, r))[..., None]
    # 놋쇠 판 테 + 리벳 + 아래 관 둘
    tp = Pen(W, H); g = tp.g; g.set_source_rgba(1, 1, 1, 1)
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(4.8, 6.5, 3.2); rr(9.2, 3.5, 0.6)
    for i in range(9):
        y = 12 + i * 14.5
        for x in (6.4, 93.6):
            g.new_path(); g.arc(x * K, y * K, 0.9 * K, 0, 2 * math.pi); g.fill()
    for i in range(6):
        x = 14 + i * 14.4
        for y in (6.4, 133.6):
            g.new_path(); g.arc(x * K, y * K, 0.9 * K, 0, 2 * math.pi); g.fill()
    # 관: 왼쪽 아래에서 올라와 오른쪽으로 꺾인다 (김이 나오는 입)
    g.new_path(); g.move_to(16 * K, 132 * K); g.line_to(16 * K, 112 * K); g.curve_to(16 * K, 106 * K, 18 * K, 104 * K, 24 * K, 104 * K); g.line_to(30 * K, 104 * K); g.set_line_width(3.2 * K); g.stroke()
    for (x, y) in ((16, 120), (25, 104)):
        g.new_path(); g.rectangle((x - 2.3) * K, (y - 2.3) * K, 4.6 * K, 4.6 * K) if False else None
    g.new_path(); g.rectangle(13.6 * K, 119 * K, 4.8 * K, 2.4 * K); g.fill()
    g.new_path(); g.rectangle(29 * K, 101.6 * K, 2.6 * K, 4.8 * K); g.fill()
    m = tp.array()[..., 3]
    sh = cv2.GaussianBlur(m, (0, 0), K * 0.7); img[..., :3] *= (1 - 0.5 * sh)[..., None]
    over(img, emboss(m, K, **BRASS))
    # 압력계 (오른쪽 위)
    gp = Pen(W, H); g = gp.g; cx, cy, R = 78, 24, 8
    g.arc(cx * K, cy * K, R * K, 0, 2 * math.pi); g.set_source_rgba(0.95, 0.9, 0.78, 1); g.fill()
    for i in range(11):
        a = math.pi * (0.75 + i * 0.15); g.move_to((cx + math.cos(a) * R * 0.78) * K, (cy + math.sin(a) * R * 0.78) * K); g.line_to((cx + math.cos(a) * R * 0.92) * K, (cy + math.sin(a) * R * 0.92) * K)
        g.set_source_rgba(0.2, 0.12, 0.06, 1); g.set_line_width(0.35 * K); g.stroke()
    g.move_to(cx * K, cy * K); g.line_to((cx + math.cos(-0.6) * R * 0.75) * K, (cy + math.sin(-0.6) * R * 0.75) * K); g.set_source_rgba(0.7, 0.1, 0.08, 1); g.set_line_width(0.5 * K); g.stroke()
    over(img, gp.array())
    rp = Pen(W, H); g = rp.g; g.arc(cx * K, cy * K, R * K, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 1); g.set_line_width(1.6 * K); g.stroke()
    over(img, emboss(rp.array()[..., 3], K, **BRASS))
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'gear/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/ge_back.png')
    return p

def ring(S=360):
    W = S * 2; K = W / 100; c = W / 2
    m = cog_mask(W, 28, ro=0.725, ri=0.67, hub=0, spokes=0, win=False)
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W
    m = m * smoothstep(0.255, 0.262, r)
    img = emboss(m, K, **BRASS)
    for i in range(12):
        a = i / 12 * 2 * math.pi; x, y = c + math.cos(a) * 0.3 * W, c + math.sin(a) * 0.3 * W
        rp = Pen(W, W); g = rp.g; g.arc(x, y, 0.012 * W, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 1); g.fill()
        over(img, emboss(rp.array()[..., 3], K * 0.6, **COPPER))
    p = save(img, 'gear/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/ge_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'a', 'b', 'c', 'ring']
    for w in what:
        if w == 'a': print(cog('cog_a', 256, 16, 5))
        elif w == 'b': print(cog('cog_b', 160, 10, 4, COPPER))
        elif w == 'c': print(cog('cog_c', 320, 24, 6))
        else: print(globals()[w]())
