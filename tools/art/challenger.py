# 챌린저 리그 세트 그림: 별이 가득한 성운 속, 가운데에서 은하가 천천히 돈다 (리그 7단계, 가장 높은 리그).
#  · back.webp: 카드 뒷면 바탕 (짙은 우주 + 성운 + 오로라 띠 + 별 + 오로라빛 테). 가운데 메달과 문양은 kits/challenger.js 의 SVG
#  · galaxy.webp: 뒷면 가운데에서 도는 나선 은하 (투명, 밝기 = 알파 → mix-blend-mode:screen)
#  · aurora.webp: 이길 때 테이블에 드리우는 오로라 커튼 한 폭 (투명)
#  · ring.webp: 캐릭터 테두리 — 별이 박힌 성운 고리
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

CY = np.array([0.49, 0.95, 1.0]); VI = np.array([0.55, 0.42, 1.0]); MG = np.array([1.0, 0.45, 0.82]); MT = np.array([0.49, 1.0, 0.83]); DEEP = np.array([0.04, 0.05, 0.16])

def warped(shape, cells, seed, amt):
    H, W = shape
    c0, c1 = max(1, int(round(cells))), max(1, int(round(cells * 0.8)))
    n = fbm(shape, c0, 6, seed).astype(np.float32)
    dx = ((fbm(shape, c1, 4, seed + 31) - 0.5) * amt * W).astype(np.float32)
    dy = ((fbm(shape, c1, 4, seed + 57) - 0.5) * amt * H).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return cv2.remap(n, xx + dx, yy + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

def stars(H, W, n, seed, rmin=0.5, rmax=1.6, pal=None):
    """작은 별들 (더하기 층 RGB)"""
    r = np.random.default_rng(seed)
    out = np.zeros((H, W, 3), np.float32)
    pen = Pen(W, H); g = pen.g
    for i in range(n):
        x, y = r.uniform(0, W), r.uniform(0, H); rr = r.uniform(rmin, rmax) * (1 + 2 * (r.random() < 0.04))
        c = pal[r.integers(len(pal))] if pal is not None else (1, 1, 1)
        a = r.uniform(0.45, 1)
        gr = cairo.RadialGradient(x, y, 0, x, y, rr * 2.2); gr.add_color_stop_rgba(0, 1, 1, 1, a); gr.add_color_stop_rgba(0.35, c[0], c[1], c[2], a * 0.7); gr.add_color_stop_rgba(1, c[0], c[1], c[2], 0)
        g.arc(x, y, rr * 2.2, 0, 2 * math.pi); g.set_source(gr); g.fill()
    return pen.array()[..., :3]

def spike_star(g, x, y, L, c, a=1.0, w=1.0):
    """네 갈래 빛이 뻗은 큰 별"""
    for ang, l in ((0, L), (math.pi / 2, L), (math.pi / 4, L * 0.45), (-math.pi / 4, L * 0.45)):
        for sg in (1, -1):
            x1, y1 = x + math.cos(ang) * l * sg, y + math.sin(ang) * l * sg
            gr = cairo.LinearGradient(x, y, x1, y1); gr.add_color_stop_rgba(0, 1, 1, 1, a); gr.add_color_stop_rgba(0.25, c[0], c[1], c[2], a * 0.75); gr.add_color_stop_rgba(1, c[0], c[1], c[2], 0)
            g.move_to(x, y); g.line_to(x1, y1); g.set_source(gr); g.set_line_width(w); g.set_line_cap(cairo.LINE_CAP_ROUND); g.stroke()
    gr = cairo.RadialGradient(x, y, 0, x, y, L * 0.32); gr.add_color_stop_rgba(0, 1, 1, 1, a); gr.add_color_stop_rgba(0.3, c[0], c[1], c[2], a * 0.6); gr.add_color_stop_rgba(1, c[0], c[1], c[2], 0)
    g.arc(x, y, L * 0.32, 0, 2 * math.pi); g.set_source(gr); g.fill()

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    # 짙은 우주: 가운데가 조금 밝은 남보랏빛
    r = np.hypot((u - 50) / 70, (v - 68) / 80)
    base = DEEP[None, None] * (1.25 - 0.6 * smoothstep(0.1, 1.1, r))[..., None] + np.array([0.05, 0.03, 0.14]) * np.exp(-r * r * 3)[..., None]
    img[..., :3] = base
    # 성운: 비틀린 잡음 구름 (하늘빛 · 보랏빛 · 분홍빛)
    n1 = warped((H, W), 2.6, 11, 0.32); n2 = warped((H, W), 3.4, 23, 0.25); n3 = fbm((H, W), 9, 4, 5)
    cloud = smoothstep(0.36, 0.8, n1) * (0.5 + 0.5 * n3) + 0.5 * smoothstep(0.62, 0.9, n1) ** 2
    col = CY[None, None] * smoothstep(0.35, 0.7, n2)[..., None] + VI[None, None] * (1 - smoothstep(0.3, 0.75, n2))[..., None]
    col = col * 0.85 + MG[None, None] * smoothstep(0.62, 0.8, n1 * n2 * 1.6)[..., None] * 0.6
    neb = cloud[..., None] * col * 0.95
    # 가운데 둘레를 조금 비워 은하가 돋보이게
    neb *= (0.55 + 0.45 * smoothstep(14, 34, np.hypot(u - 50, v - 69)))[..., None]
    img[..., :3] += neb
    # 오로라 띠: 오른쪽 위에서 왼쪽 아래로 흐르는 물결 (위는 보랏빛, 아래 끝은 민트빛)
    band_y = 34 + 0.55 * (u - 50) + 6 * np.sin(u / 9.0) + 3 * np.sin(u / 4.1 + 1.3)
    dv = v - band_y
    rays = 0.55 + 0.45 * vnoise((1, W), 70, 3)[0][None, :]
    rays = rays * (0.7 + 0.3 * fbm((H, W), 3, 3, 8))
    low = np.exp(-np.maximum(dv, 0) / 2.2) * (dv > -1)  # 아래 끝은 또렷하게
    up = np.exp(np.minimum(dv, 0) / 13.0)
    au = np.where(dv > 0, low, up) * rays
    aucol = MT[None, None] * smoothstep(-6, 1, dv)[..., None] + VI[None, None] * (1 - smoothstep(-16, -2, dv))[..., None] + CY[None, None] * 0.5
    img[..., :3] += au[..., None] * aucol * 0.42
    # 별: 작은 별 많이 + 큰 별 몇 개 (빛 갈래)
    S = stars(H, W, 430, 4, 0.11 * K, 0.27 * K, pal=[(1, 1, 1), (0.7, 0.95, 1), (0.85, 0.78, 1), (1, 0.85, 0.95)])
    img[..., :3] += S
    sp = Pen(W, H); g = sp.g
    for (x, y, L, c) in [(16, 18, 6.5, CY), (83, 24, 5, VI), (78, 112, 6, CY), (22, 104, 4.5, MG), (88, 64, 3.6, (1, 1, 1)), (10, 70, 3.4, CY), (60, 128, 3.4, VI), (40, 14, 3.2, (1, 1, 1))]:
        spike_star(g, x * K, y * K, L * K, c, 1.0, K * 0.28)
    over(img, sp.array())
    # 테: 오로라빛 두 줄 + 모서리 별
    tp = Pen(W, H); g = tp.g
    def rr(inset, rad):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    gr = cairo.LinearGradient(0, 0, W, H)
    for o, c in [(0, '#7CF2FF'), (0.3, '#B9A6FF'), (0.55, '#7CFFD4'), (0.8, '#FFB3EE'), (1, '#7CF2FF')]: gr.add_color_stop_rgba(o, *hexrgb(c))
    rr(4.5, 6.5); g.set_source(gr); g.set_line_width(K * 1.5); g.stroke()
    rr(8.6, 4.0); g.set_source_rgba(0.62, 0.7, 1, 0.55); g.set_line_width(K * 0.4); g.stroke()
    frame = tp.array(); add(img, blur(frame, K * 1.4), 0.9); over(img, frame)
    cp = Pen(W, H); g = cp.g
    for (x, y) in [(8.6, 8.6), (91.4, 8.6), (8.6, 131.4), (91.4, 131.4)]:
        spike_star(g, x * K, y * K, 3.4 * K, CY, 1, K * 0.35)
    over(img, cp.array())
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'lg_challenger/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/ch_back.png')
    return p

def galaxy(S=512):
    """나선 은하: 팔 두 개 + 먼지 띠 + 밝은 가운데. 알파 = 밝기"""
    W = H = S * 2
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x = (xx - W / 2) / (W / 2); y = (yy - H / 2) / (H / 2)
    rr = np.hypot(x, y) + 1e-5; th = np.arctan2(y, x)
    k = 3.2  # 감긴 정도
    dens = np.zeros_like(rr)
    clump = fbm((H, W), 10, 5, 41)
    for arm in range(2):
        phi = th - (k * np.log(rr) + arm * math.pi)
        d = np.angle(np.exp(1j * phi))  # -pi..pi
        wdt = 0.22 + 0.35 * rr
        dens += np.exp(-(d / wdt) ** 2) * (0.55 + 0.9 * clump)
    # 먼지 띠: 팔 안쪽을 따라 어둡게
    dust = np.zeros_like(rr)
    for arm in range(2):
        phi = th - (k * np.log(rr) + arm * math.pi - 0.35)
        d = np.angle(np.exp(1j * phi)); dust += np.exp(-(d / 0.09) ** 2) * smoothstep(0.12, 0.3, rr)
    prof = np.exp(-rr / 0.33) * smoothstep(1.0, 0.75, rr)
    lum = dens * prof * (1 - 0.6 * np.clip(dust, 0, 1)) * 1.7 + np.exp(-(rr / 0.09) ** 2) * 1.8 + np.exp(-(rr / 0.26) ** 2) * 0.55
    # 색: 가운데 따뜻한 흰빛 → 팔은 하늘빛·보랏빛 (군데군데 분홍빛 별 무리)
    t = smoothstep(0.05, 0.6, rr)[..., None]
    col = np.array([1.0, 0.94, 0.9]) * (1 - t) + (CY * (0.5 + 0.5 * clump[..., None]) + VI * (0.5 - 0.5 * clump[..., None])) * t
    pink = smoothstep(0.72, 0.85, clump) * smoothstep(0.2, 0.5, rr) * dens
    col = col + MG * pink[..., None] * 0.7
    rgb = col * lum[..., None]
    # 팔을 따라 박힌 별 (밝은 점)
    r = np.random.default_rng(5); sp = Pen(W, H); g = sp.g
    for i in range(520):
        arm = r.integers(2); rad = r.uniform(0.08, 0.95) ** 0.9; ang = k * math.log(rad) + arm * math.pi + r.normal(0, 0.2 + 0.3 * rad)
        px_ = W / 2 + math.cos(ang) * rad * W / 2; py_ = H / 2 + math.sin(ang) * rad * H / 2
        s = r.uniform(0.8, 2.2) * (1 + 1.5 * (r.random() < 0.05)); c = [(1, 1, 1), (0.7, 0.95, 1), (0.85, 0.75, 1), (1, 0.8, 0.95)][r.integers(4)]
        gr = cairo.RadialGradient(px_, py_, 0, px_, py_, s * 2.4); gr.add_color_stop_rgba(0, 1, 1, 1, 0.95); gr.add_color_stop_rgba(0.4, c[0], c[1], c[2], 0.6); gr.add_color_stop_rgba(1, c[0], c[1], c[2], 0)
        g.arc(px_, py_, s * 2.4, 0, 2 * math.pi); g.set_source(gr); g.fill()
    rgb = rgb + sp.array()[..., :3]
    rgb = 1 - np.exp(-rgb * 1.9)  # 부드럽게 눌러 담기
    a = np.clip(rgb.max(-1), 0, 1)
    img = np.dstack([rgb, a]).astype(np.float32)
    p = save(img, 'lg_challenger/galaxy.webp', size=(S, S), q=86)
    preview(img, '/tmp/art/ch_galaxy.png', bg=(10, 12, 40))
    return p

def aurora(Wt=512, Ht=256):
    """오로라 커튼 한 폭: 아래 끝이 또렷한 민트빛, 위로 갈수록 보랏빛으로 옅어진다. 좌우 끝은 사라진다."""
    W, H = Wt * 2, Ht * 2
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / W; v = yy / H
    edge = 0.8 + 0.06 * np.sin(u * 9.0) + 0.03 * np.sin(u * 23 + 1.1)
    rays = 0.35 + 0.65 * vnoise((1, W), 90, 7)[0][None, :] ** 1.5
    rays2 = 0.6 + 0.4 * vnoise((1, W), 26, 9)[0][None, :]
    dv = v - edge
    inten = np.where(dv > 0, np.exp(-dv / 0.025), np.exp(dv / 0.32)) * rays * rays2
    inten *= smoothstep(0.0, 0.18, u) * smoothstep(1.0, 0.82, u)
    t = smoothstep(-0.5, 0.0, dv)[..., None]
    col = MT * t + (VI * 0.8 + CY * 0.2) * (1 - t)
    col = col + CY * np.exp(-np.abs(dv) / 0.05)[..., None] * 0.5
    rgb = 1 - np.exp(-col * inten[..., None] * 1.6)
    a = np.clip(rgb.max(-1), 0, 1)
    img = np.dstack([rgb, a]).astype(np.float32)
    p = save(img, 'lg_challenger/aurora.webp', size=(Wt, Ht), q=84)
    preview(img, '/tmp/art/ch_aurora.png', bg=(30, 120, 80))
    return p

def ring(S=360):
    """캐릭터 테두리: 별이 박힌 성운 고리 (가운데는 얼굴 자리)"""
    W = H = S * 2
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); c = W / 2
    rr = np.hypot(xx - c, yy - c) / W; th = np.arctan2(yy - c, xx - c)
    r0, r1 = 0.255, 0.36
    m = smoothstep(r0 - 0.004, r0 + 0.012, rr) * smoothstep(r1 + 0.004, r1 - 0.03, rr)
    n1 = warped((H, W), 4, 61, 0.3); n2 = fbm((H, W), 6, 4, 62)
    col = CY * smoothstep(0.3, 0.7, n2)[..., None] + VI * (1 - smoothstep(0.3, 0.7, n2))[..., None] + MG * smoothstep(0.7, 0.85, n1)[..., None] * 0.5
    lum = (0.35 + 0.9 * smoothstep(0.3, 0.8, n1)) * m
    rgb = np.array([0.05, 0.06, 0.2]) * m[..., None] + col * lum[..., None] * 0.75
    # 안팎 테두리 빛
    for rr0, cc in ((r0 + 0.004, CY), (r1 - 0.006, VI)):
        e = np.exp(-((rr - rr0) / 0.004) ** 2); rgb += cc * e[..., None] * 0.9
    st = stars(H, W, 260, 63, 0.6, 1.8, pal=[(1, 1, 1), (0.7, 0.95, 1), (0.85, 0.78, 1)]) * m[..., None]
    rgb += st
    sp = Pen(W, H); g = sp.g
    for i, (ang, L) in enumerate([(-0.9, 26), (1.4, 20), (2.7, 22), (4.4, 18)]):
        rad = (r0 + r1) / 2 * W
        spike_star(g, c + math.cos(ang) * rad, c + math.sin(ang) * rad, L, [CY, VI, MT, CY][i], 1, 2.2)
    rgb = rgb + sp.array()[..., :3]
    a = np.clip(np.maximum(m * 0.97, np.clip(sp.array()[..., 3], 0, 1)), 0, 1)
    img = np.dstack([np.clip(rgb, 0, 1) * 1.0, a]).astype(np.float32)
    img[..., :3] = np.minimum(img[..., :3], np.maximum(img[..., 3:4], 1e-6))
    p = save(img, 'lg_challenger/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/ch_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'galaxy', 'aurora', 'ring']
    for w in what: print(globals()[w]())
