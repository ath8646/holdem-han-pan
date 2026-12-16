# 자개 세트 그림 (자수정 600, 4단계): 검은 옻칠 위에 자개로 박은 여덟 잎 꽃 · 둥근 고리 · 모서리 무늬 (예전 그림을 다듬었다).
# 2026-12-16 사용자: "자개도 예전 그림이 훨 나아. 예전 거에서 다듬어 줘" — 예전 자리(가운데 여덟 잎 꽃, 반지름 35 고리, 네 모서리 두 겹 호, 테)를 그대로 두고
# 자개를 진짜처럼(잘게 금이 간 조각마다 다른 무지갯빛 · 결 · 박힌 자국), 옻칠을 깊게, 잎 끝을 살짝 뾰족하게, 고리 안쪽에 작은 자개 점을 더했다.
#  · back.webp: 옻칠 바탕 + 자개 무늬
#  · mask.webp: 자개가 박힌 자리 (흰색 = 자개). CSS 가 이 자리에만 무지갯빛을 흘린다
#  · petal.webp: 자개 꽃잎 한 장 (효과용, 위가 꽃잎 끝 — 뒷면 꽃잎과 같은 모양)
#  · ring.webp: 캐릭터 테두리 — 옻칠 고리에 가는 자개 띠 (tools/art/thinring.py 로 가늘게)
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

def nacre2(H, W, K, seed=1, cells=700):
    """맑은 자개 (2026-12-16): 밝은 진주 바탕 위로 크고 부드러운 무지갯빛이 흐르고, 조각(끊음질)마다 빛깔이 조금씩 어긋나며, 금은 가늘고 옅다"""
    idx, edge = voronoi_cells(H, W, cells, seed)
    rng = np.random.default_rng(seed + 1)
    off = rng.uniform(-0.09, 0.09, idx.max() + 1)[idx]; br = rng.uniform(0.94, 1.04, idx.max() + 1)[idx]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    flow = fbm((H, W), 4, 3, seed + 2); fine = fbm((H, W), 16, 3, seed + 4)
    hue = (flow * 1.6 + (xx + yy * 0.6) / (W * 1.4) + off + fine * 0.18) % 1.0
    r = 0.5 + 0.5 * np.cos(2 * math.pi * hue); g = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.33)); b = 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.66))
    tint = np.dstack([r, g, b])
    sat = (0.26 + 0.12 * fbm((H, W), 3, 2, seed + 3))[..., None]
    col = np.array([0.95, 0.95, 0.97]) * (1 - sat) + tint * sat
    col = col * br[..., None] * (0.9 + 0.14 * fine[..., None])
    col = col + np.clip(fine[..., None] - 0.6, 0, 1) * 0.9  # 결을 따라 반짝
    crack = smoothstep(0.0, 0.7 * K / 4.5, edge)
    col = col * (0.62 + 0.38 * crack[..., None])
    return np.clip(col, 0, 1)

def blossom(g, x, y, r, rot, K):
    """다섯 잎 매화 한 송이 (꽃잎 끝이 살짝 패인 모양)"""
    for i in range(5):
        a = rot + i * 2 * math.pi / 5
        g.save(); g.translate(x * K, y * K); g.rotate(a)
        L = r * K; Wd = r * 0.62 * K
        g.move_to(0, 0); g.curve_to(-Wd, -L * 0.25, -Wd * 1.05, -L * 0.95, -Wd * 0.22, -L); g.line_to(0, -L * 0.9); g.line_to(Wd * 0.22, -L); g.curve_to(Wd * 1.05, -L * 0.95, Wd, -L * 0.25, 0, 0)
        g.close_path(); g.fill(); g.restore()

def leaf(g, cx, cy, ang, r0, r1, wd, K):
    """여덟 잎 꽃의 잎 하나: 가운데에서 r0~r1 사이, 폭 wd, 끝이 살짝 뾰족한 아몬드 모양"""
    g.save(); g.translate(cx * K, cy * K); g.rotate(ang)
    L0, L1, Wd = r0 * K, r1 * K, wd * K; m = (L0 + L1) / 2
    g.move_to(0, -L0)
    g.curve_to(-Wd * 0.95, -(L0 + (m - L0) * 0.35), -Wd * 1.02, -(m + (L1 - m) * 0.35), 0, -L1)
    g.curve_to(Wd * 1.02, -(m + (L1 - m) * 0.35), Wd * 0.95, -(L0 + (m - L0) * 0.35), 0, -L0)
    g.close_path(); g.fill(); g.restore()

CX, CY = 50, 70

def design_mask(K, W, H):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    # 가운데 여덟 잎 꽃 (예전: 타원 잎 rx 5.2 · ry 13, 가운데에서 3~29)
    for i in range(8): leaf(g, CX, CY, i * math.pi / 4, 3.4, 29.2, 6.6, K)
    # 가운데: 잎 밑동은 옻칠로 덮고(검은 속), 그 둘레에 자개 고리
    g.save(); g.set_operator(cairo.OPERATOR_CLEAR); g.new_path(); g.arc(CX * K, CY * K, 7.4 * K, 0, 2 * math.pi); g.fill(); g.restore()
    g.set_source_rgba(1, 1, 1, 1)
    g.new_path(); g.arc(CX * K, CY * K, 6.0 * K, 0, 2 * math.pi); g.set_line_width(2.2 * K); g.stroke()
    # 둘레 고리 두 줄 (예전 반지름 35) + 고리 안쪽 작은 자개 점 열여섯
    g.new_path(); g.arc(CX * K, CY * K, 35 * K, 0, 2 * math.pi); g.set_line_width(1.25 * K); g.stroke()
    g.new_path(); g.arc(CX * K, CY * K, 37.4 * K, 0, 2 * math.pi); g.set_line_width(0.45 * K); g.stroke()
    for i in range(16):
        a = i * math.pi / 8 + math.pi / 8; rr_ = 32.2; sz = 0.95 if i % 2 else 0.6
        g.new_path(); g.arc((CX + math.cos(a) * rr_) * K, (CY + math.sin(a) * rr_) * K, sz * K, 0, 2 * math.pi); g.fill()
    # 테: 굵은 자개 테 + 가는 안쪽 테 (예전: inset 5, 둥글기 7.5)
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(5.0, 7.5, 1.6); rr(7.6, 5.2, 0.45)
    # 네 모서리: 모서리를 가운데로 둔 두 겹 호 (예전: 반지름 20 · 12)
    g.set_line_cap(cairo.LINE_CAP_ROUND)
    for (x, y, a0) in [(10, 10, 0), (90, 10, math.pi / 2), (90, 130, math.pi), (10, 130, 1.5 * math.pi)]:
        for rr_, w in ((20, 1.3), (12, 1.3)):
            g.new_path(); g.arc(x * K, y * K, rr_ * K, a0, a0 + math.pi / 2); g.set_line_width(w * K); g.stroke()
        # 두 호 사이 작은 자개 점
        am = a0 + math.pi / 4
        g.new_path(); g.arc((x + math.cos(am) * 16) * K, (y + math.sin(am) * 16) * K, 0.9 * K, 0, 2 * math.pi); g.fill()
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
    nc = nacre2(H, W, K, seed=4, cells=900)
    # 자개 둘레 그림자 (옻칠 속으로 살짝 묻힌 느낌)
    sh = cv2.GaussianBlur(mask, (0, 0), K * 0.35)
    img[..., :3] *= (1 - 0.5 * sh)[..., None]
    a = np.clip(mask, 0, 1)[..., None]
    img[..., :3] = img[..., :3] * (1 - a) + nc * a
    # 잎마다 가운데 결 (아주 가는 어두운 선) · 꽃 가운데 자개 점 · 자개 윗면의 은은한 빛
    vp = Pen(W, H); g = vp.g; g.set_source_rgba(0.05, 0.04, 0.07, 0.55); g.set_line_width(0.22 * K); g.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(8):
        an = i * math.pi / 4 - math.pi / 2
        g.move_to((CX + math.cos(an) * 6.5) * K, (CY + math.sin(an) * 6.5) * K); g.line_to((CX + math.cos(an) * 25.5) * K, (CY + math.sin(an) * 25.5) * K); g.stroke()
    over(img, vp.array())
    dp = Pen(W, H); g = dp.g
    gr = cairo.RadialGradient((CX - 0.5) * K, (CY - 0.6) * K, 0, CX * K, CY * K, 1.7 * K)
    gr.add_color_stop_rgba(0, 1, 1, 1, 1); gr.add_color_stop_rgba(1, 0.75, 0.78, 0.95, 1)
    g.arc(CX * K, CY * K, 1.7 * K, 0, 2 * math.pi); g.set_source(gr); g.fill()
    over(img, dp.array())
    hl = cv2.GaussianBlur(mask, (0, 0), K * 1.4) * mask
    img[..., :3] += (hl * 0.08 * np.clip(1 - v / 140 + 0.2, 0, 1))[..., None]
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'najeon/back.webp', size=(px, int(px * 1.4)), q=90, alpha=False)
    m = np.dstack([np.ones_like(mask)[..., None].repeat(3, 2), mask]).astype(np.float32); m[..., :3] *= m[..., 3:4]
    save(m, 'najeon/mask.webp', size=(px, int(px * 1.4)), q=80)
    preview(img, '/tmp/art/nj_back.png')
    return p

def petal(S=96):
    """자개 꽃잎 한 장 (위가 꽃잎 끝): 뒷면 여덟 잎 꽃의 잎과 같은 아몬드 모양"""
    W, H = int(S * 2 * 0.5), int(S * 2 * 1.25)
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    K = H / 30.0
    leaf(g, W / 2 / K, H / K - 0.6, 0, 0, 28.6, (W / K) * 0.5, K)
    mask = pen.array()[..., 3]
    nc = nacre2(H, W, W / 18, seed=9, cells=36)
    rim = cv2.GaussianBlur(mask, (0, 0), 2.5); edgeL = np.clip(mask - rim, 0, 1) * 3
    col = np.clip(nc + edgeL[..., None] * 0.4, 0, 1)
    img = np.dstack([col * mask[..., None], mask]).astype(np.float32)
    p = save(img, 'najeon/petal.webp', size=(W // 2, H // 2), q=88)
    preview(img, '/tmp/art/nj_petal.png', bg=(30, 110, 70))
    return p

def ring(S=360):
    W = S * 2; c = W / 2; K = W / 100
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W
    r0, r1 = 0.258, 0.352
    m = smoothstep(r0 - 0.003, r0 + 0.003, r) * smoothstep(r1 + 0.003, r1 - 0.003, r)
    band = smoothstep(0.285, 0.29, r) * smoothstep(0.325, 0.32, r)
    lac = np.array([0.04, 0.03, 0.05]) + np.exp(-((r - 0.27) / 0.03) ** 2)[..., None] * 0.05
    nc = nacre2(W, W, K * 0.5, seed=12, cells=240)
    col = lac * (1 - band[..., None]) + nc * band[..., None]
    img = np.dstack([np.clip(col, 0, 1) * m[..., None], m]).astype(np.float32)
    p = save(img, 'najeon/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/nj_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'petal', 'ring']
    for w in what: print(globals()[w]())
