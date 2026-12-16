# 자개 세트 그림 (자수정 600, 4단계): 검은 옻칠 위에 자개로 박은 매화 가지. 자개는 잘게 금이 간 조각(끊음질)마다 빛깔이 다르다.
#  · back.webp: 옻칠 바탕 + 자개 매화 가지 + 자개 테
#  · mask.webp: 자개가 박힌 자리 (흰색 = 자개). CSS 가 이 자리에만 무지갯빛을 흘린다
#  · petal.webp: 자개 꽃잎 한 장 (효과용, 위가 꽃잎 끝)
#  · ring.webp: 캐릭터 테두리 — 옻칠 고리에 자개 띠 + 매화 한 송이
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep, tapered, bez

def voronoi_cells(H, W, n, seed):
    """조각 번호 지도: 가까운 씨앗의 번호 (끊음질 조각). 돌려 주는 값: 번호, 가장자리 정도(0~1)"""
    rng = np.random.default_rng(seed)
    pts = np.stack([rng.uniform(0, W, n), rng.uniform(0, H, n)], 1).astype(np.float32)
    small = 4
    h, w = H // small + 1, W // small + 1
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32) * small
    d1 = np.full((h, w), 1e9, np.float32); d2 = np.full((h, w), 1e9, np.float32); idx = np.zeros((h, w), np.int32)
    for i, (px, py) in enumerate(pts):
        d = (xx - px) ** 2 + (yy - py) ** 2
        closer = d < d1
        d2 = np.where(closer, d1, np.minimum(d2, d)); idx = np.where(closer, i, idx); d1 = np.where(closer, d, d1)
    edge = np.sqrt(d2) - np.sqrt(d1)
    idx = cv2.resize(idx.astype(np.float32), (W, H), interpolation=cv2.INTER_NEAREST).astype(np.int32)
    edge = cv2.resize(edge, (W, H), interpolation=cv2.INTER_LINEAR)
    return idx, edge

def nacre(H, W, K, seed=1, cells=900):
    """자개 빛깔: 조각마다 다른 무지갯빛 + 조각 안의 물결 결 + 조각 사이 가는 금"""
    idx, edge = voronoi_cells(H, W, cells, seed)
    rng = np.random.default_rng(seed + 1)
    off = rng.uniform(0, 1, idx.max() + 1)[idx]; br = rng.uniform(0.75, 1.05, idx.max() + 1)[idx]
    wav = fbm((H, W), 14, 4, seed + 2)
    hue = (off + wav * 0.9) % 1.0
    r = 0.5 + 0.5 * np.cos(2 * math.pi * hue); g = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.33)); b = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.66))
    tint = np.dstack([r, g, b])
    base = np.array([0.9, 0.9, 0.93])
    sat = 0.16 + 0.14 * fbm((H, W), 5, 3, seed + 3)[..., None]
    col = base * (1 - sat) + tint * sat
    col = col * br[..., None] * (0.8 + 0.32 * wav[..., None])
    col = col + np.clip(wav[..., None] - 0.62, 0, 1) * 1.1  # 물결 결의 밝은 빛
    crack = smoothstep(0.0, 0.9 * K / 4.5, edge)  # 조각 사이 금 (어둡게)
    col = col * (0.35 + 0.65 * crack[..., None])
    return np.clip(col, 0, 1)

def blossom(g, x, y, r, rot, K):
    """다섯 잎 매화 한 송이 (꽃잎 끝이 살짝 패인 모양)"""
    for i in range(5):
        a = rot + i * 2 * math.pi / 5
        g.save(); g.translate(x * K, y * K); g.rotate(a)
        L = r * K; Wd = r * 0.62 * K
        g.move_to(0, 0); g.curve_to(-Wd, -L * 0.25, -Wd * 1.05, -L * 0.95, -Wd * 0.22, -L); g.line_to(0, -L * 0.9); g.line_to(Wd * 0.22, -L); g.curve_to(Wd * 1.05, -L * 0.95, Wd, -L * 0.25, 0, 0)
        g.close_path(); g.fill(); g.restore()

BLOS = [(44, 60, 10.5, 0.2), (68, 95, 8.0, 0.6), (83, 21, 7.4, 0.1), (19, 47, 7.2, 0.9), (48, 23, 6.4, 0.4), (63, 39, 5.4, 1.2), (31, 102, 6.0, 0.0), (76, 31, 4.2, 0.5), (24, 80, 4.0, 1.0)]

def design_mask(K, W, H):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    # 가지: 왼쪽 아래에서 오른쪽 위로 휘어 오르는 굵은 가지 + 잔가지
    br = [((14, 128), (30, 100), (24, 76), (44, 60), 3.4, 1.6), ((44, 60), (60, 48), (70, 36), (84, 22), 1.7, 0.6),
          ((30, 96), (44, 98), (56, 92), (66, 96), 1.5, 0.45), ((26, 78), (16, 70), (14, 58), (20, 48), 1.4, 0.45), ((52, 54), (50, 42), (54, 34), (48, 24), 1.3, 0.4)]
    for (p0, p1, p2, p3, w0, w1) in br:
        pts = bez(np.array(p0, float), np.array(p1, float), np.array(p2, float), np.array(p3, float), 40)
        poly = tapered(pts, w0, w1) * K
        g.move_to(*poly[0])
        for p in poly[1:]: g.line_to(*p)
        g.close_path(); g.fill()
    # 꽃 · 봉오리
    for (x, y, r, rot) in BLOS:
        blossom(g, x, y, r, rot, K)
    for (x, y, r) in [(70, 36, 1.6), (56, 92, 1.4), (16, 66, 1.5), (52, 33, 1.3), (36, 98, 1.2)]:
        g.new_path(); g.arc(x * K, y * K, r * K, 0, 2 * math.pi); g.fill()
    # 테: 자개 띠 두 줄 + 네 모서리 구름 무늬
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(4.2, 6.5, 1.6); rr(7.4, 4.2, 0.5)
    for (x, y, sx, sy) in [(12, 12, 1, 1), (88, 12, -1, 1), (12, 128, 1, -1), (88, 128, -1, -1)]:
        g.new_path(); g.arc((x + sx * 1.5) * K, (y + sy * 1.5) * K, 2.6 * K, 0, 2 * math.pi); g.set_line_width(0.9 * K); g.stroke()
        g.new_path(); g.arc((x + sx * 4.4) * K, (y + sy * 0.6) * K, 1.5 * K, 0, 2 * math.pi); g.set_line_width(0.7 * K); g.stroke()
        g.new_path(); g.arc((x + sx * 0.6) * K, (y + sy * 4.4) * K, 1.5 * K, 0, 2 * math.pi); g.set_line_width(0.7 * K); g.stroke()
    return pen.array()[..., 3]

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 옻칠: 아주 검은 바탕, 비스듬한 윤기 띠, 고운 결
    gloss = np.exp(-(((u * 0.8 - v * 0.6) - (-14)) / 18) ** 2) * 0.09
    base = np.array([0.035, 0.028, 0.04]) + gloss[..., None] * np.array([0.9, 0.85, 1.0]) + (fbm((H, W), 30, 3, 3)[..., None] - 0.5) * 0.015
    img[..., :3] = base
    mask = design_mask(K, W, H)
    nc = nacre(H, W, K, seed=4, cells=1400)
    # 자개 둘레 그림자 (옻칠 속으로 살짝 묻힌 느낌)
    sh = cv2.GaussianBlur(mask, (0, 0), K * 0.35)
    img[..., :3] *= (1 - 0.5 * sh)[..., None]
    a = np.clip(mask, 0, 1)[..., None]
    img[..., :3] = img[..., :3] * (1 - a) + nc * a
    # 꽃술: 꽃 가운데 작은 금빛 점
    sp = Pen(W, H); g = sp.g
    for (x, y, r, _) in BLOS:
        for i in range(9):
            ang = i / 9 * 2 * math.pi; d = r * 0.32
            g.new_path(); g.arc((x + math.cos(ang) * d) * K, (y + math.sin(ang) * d) * K, 0.28 * K, 0, 2 * math.pi); g.set_source_rgba(1, 0.86, 0.5, 1); g.fill()
        g.new_path(); g.arc(x * K, y * K, r * 0.16 * K, 0, 2 * math.pi); g.set_source_rgba(0.9, 0.55, 0.6, 1); g.fill()
    over(img, sp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'najeon/back.webp', size=(px, int(px * 1.4)), q=90, alpha=False)
    m = np.dstack([np.ones_like(mask)[..., None].repeat(3, 2), mask]).astype(np.float32); m[..., :3] *= m[..., 3:4]
    save(m, 'najeon/mask.webp', size=(px, int(px * 1.4)), q=80)
    preview(img, '/tmp/art/nj_back.png')
    return p

def petal(S=96):
    """자개 꽃잎 한 장 (위가 꽃잎 끝)"""
    W, H = S * 2, int(S * 2 * 1.25)
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    L = H * 0.94; Wd = W * 0.46; x0, y0 = W / 2, H * 0.97
    g.move_to(x0, y0); g.curve_to(x0 - Wd, y0 - L * 0.25, x0 - Wd * 1.05, y0 - L * 0.95, x0 - Wd * 0.22, y0 - L); g.line_to(x0, y0 - L * 0.9); g.line_to(x0 + Wd * 0.22, y0 - L); g.curve_to(x0 + Wd * 1.05, y0 - L * 0.95, x0 + Wd, y0 - L * 0.25, x0, y0)
    g.close_path(); g.fill()
    mask = pen.array()[..., 3]
    nc = nacre(H, W, W / 30, seed=9, cells=60)
    rim = cv2.GaussianBlur(mask, (0, 0), 2.5); edgeL = np.clip(mask - rim, 0, 1) * 3
    col = np.clip(nc + edgeL[..., None] * 0.4, 0, 1)
    img = np.dstack([col * mask[..., None], mask]).astype(np.float32)
    p = save(img, 'najeon/petal.webp', size=(S, int(S * 1.25)), q=88)
    preview(img, '/tmp/art/nj_petal.png', bg=(30, 110, 70))
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W
    r0, r1 = 0.258, 0.352
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    band = smoothstep(0.285, 0.29, r) * smoothstep(0.325, 0.32, r)
    lac = np.array([0.04, 0.03, 0.05]) + np.exp(-((r - 0.27) / 0.03) ** 2)[..., None] * 0.05
    nc = nacre(W, W, K * 0.5, seed=12, cells=240)
    col = lac * (1 - band[..., None]) + nc * band[..., None]
    img = np.dstack([np.clip(col, 0, 1) * m[..., None], m]).astype(np.float32)
    # 매화 한 송이 (오른쪽 아래)
    pen = Pen(W, W); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    bx, by = c + math.cos(0.8) * 0.305 * W, c + math.sin(0.8) * 0.305 * W
    blossom(g, bx / K, by / K, 6.5, 0.3, K)
    bm = pen.array()[..., 3]; bn = nacre(W, W, K * 0.4, seed=13, cells=80)
    sh = cv2.GaussianBlur(bm, (0, 0), 4); shd = np.zeros_like(img); shd[..., 3] = np.clip(sh * 0.6, 0, 1); over(img, shd)
    layer = np.dstack([bn * bm[..., None], bm]).astype(np.float32); over(img, layer)
    dp = Pen(W, W); g = dp.g; g.new_path(); g.arc(bx, by, 1.2 * K, 0, 2 * math.pi); g.set_source_rgba(1, 0.86, 0.5, 1); g.fill(); over(img, dp.array())
    p = save(img, 'najeon/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/nj_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'petal', 'ring']
    for w in what: print(globals()[w]())
