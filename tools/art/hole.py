# 블랙홀 세트 그림 (자수정 1,200, 6단계): 가운데가 뚫린 카드 둘레로 강착 원반이 돌고, 빛이 휘어 고리가 된다.
#  · back.webp: 어두운 우주 + 별 + 옅은 성운 + 네온 테 (가운데 구멍은 CSS 마스크로 진짜 뚫린다)
#  · disk.webp: 정면에서 본 강착 원반 (투명, 나선 결). CSS 가 눕혀서 돌린다 (뒤 반쪽 · 앞 반쪽 두 장)
#  · lens.webp: 구멍을 감싸는 빛의 고리 (원반 뒤쪽이 휘어 보이는 것, 투명)
#  · ring.webp: 캐릭터 테두리 — 얼굴 둘레를 도는 강착 원반
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

MG = np.array([1.0, 0.31, 0.85]); VI = np.array([0.48, 0.36, 1.0]); CY = np.array([0.31, 0.89, 1.0]); WH = np.array([1.0, 0.94, 0.98])

def swirl(S, rin, rout, seed=3, arms=0.9, gain=1.8):
    """정면 원반: 반지름 rin~rout (0~1, 그림 반지름 기준) 사이에 나선 결. 돌려 주는 값: 미리 곱한 RGBA"""
    W = H = S
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); c = W / 2
    r = np.hypot(xx - c, yy - c) / c; th = np.arctan2(yy - c, xx - c)
    # 나선 좌표로 잡음을 펼친다: 각도에서 log(r) 을 빼면 결이 나선으로 감긴다
    sp = (th - arms * 4.0 * np.log(np.maximum(r, 1e-3))) % (2 * math.pi)
    u = sp / (2 * math.pi)
    # 이어지는 잡음 (u 가 0 과 1 에서 이어지게 두 번 뽑아 섞는다)
    N = 512
    n1 = vnoise((64, N), 24, seed, period=True); n2 = vnoise((64, N), 60, seed + 1, period=True)
    ui = np.clip((u * N).astype(int), 0, N - 1); vi_ = np.clip(((r - rin) / (rout - rin) * 63).astype(int), 0, 63)
    streak = 0.55 * n1[vi_, ui] + 0.45 * n2[vi_, ui]
    t = np.clip((r - rin) / (rout - rin), 0, 1)
    band = smoothstep(rin - 0.01, rin + 0.04, r) * smoothstep(rout + 0.01, rout - 0.25, r)
    lum = band * (0.35 + 0.9 * streak ** 1.6) * (1.4 - 1.0 * t)
    # 색: 안쪽 흰빛 → 분홍 → 보라 → 바깥 하늘빛
    col = np.where(t[..., None] < 0.15, WH * (1 - t[..., None] / 0.15) + MG * (t[..., None] / 0.15),
          np.where(t[..., None] < 0.5, MG * (1 - (t[..., None] - 0.15) / 0.35) + VI * ((t[..., None] - 0.15) / 0.35), VI * (1 - (t[..., None] - 0.5) / 0.5) + CY * ((t[..., None] - 0.5) / 0.5)))
    rgb = 1 - np.exp(-col * lum[..., None] * gain)
    a = np.clip(rgb.max(-1) * 1.1, 0, 1)
    return np.dstack([rgb, a]).astype(np.float32)

def disk(S=512):
    img = swirl(S * 2, 0.3, 1.0)
    p = save(img, 'hole/disk.webp', size=(S, S), q=86)
    preview(img, '/tmp/art/hole_disk.png', bg=(10, 8, 20))
    return p

def lens(S=256, rin=0.56, rout=0.82):
    """구멍을 감싸는 빛 고리: 안쪽 가장자리가 가장 밝고 바깥으로 번진다. 위쪽이 조금 더 두껍다 (휘어 보이는 원반 뒤쪽)"""
    W = H = S * 2; c = W / 2
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / c; th = np.arctan2(yy - c, xx - c)
    thick = 1 + 0.45 * np.clip(-np.sin(th), 0, 1)  # 위(sin<0)가 두껍다
    d = (r - rin) / ((rout - rin) * thick)
    core = np.exp(-((r - rin) / 0.012) ** 2)
    halo = np.where(d > 0, np.exp(-np.clip(d, 0, 50) * 3.2), np.exp(np.clip(d, -5, 0) * 40)) * (d > -0.05)
    n = vnoise((1, 720), 90, 5, period=True)[0]; ui = ((th + math.pi) / (2 * math.pi) * 719).astype(int)
    halo = halo * (0.7 + 0.5 * n[ui])
    col = WH * core[..., None] + (MG * 0.6 + VI * 0.4) * halo[..., None]
    col = col * (1 + 0.5 * np.clip(np.cos(th), 0, 1))[..., None]  # 한쪽이 더 밝다 (다가오는 쪽)
    rgb = 1 - np.exp(-col * 1.6)
    a = np.clip(rgb.max(-1), 0, 1)
    img = np.dstack([rgb, a]).astype(np.float32)
    p = save(img, 'hole/lens.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/hole_lens.png', bg=(10, 8, 20))
    return p

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    r = np.hypot(u - 50, v - 70)
    base = np.array([0.035, 0.02, 0.07]) + np.array([0.09, 0.03, 0.14]) * np.exp(-((r - 30) / 26) ** 2)[..., None]
    n = fbm((H, W), 3, 5, 21); m = fbm((H, W), 5, 4, 22)
    neb = smoothstep(0.5, 0.85, n) * 0.35
    base = base + (MG * 0.5 * smoothstep(0.4, 0.7, m)[..., None] + VI * 0.6 * (1 - smoothstep(0.4, 0.7, m))[..., None]) * neb[..., None] * 0.45
    # 별: 가운데로 갈수록 휘어진 것처럼 둘레 방향으로 늘어진다
    rng = np.random.default_rng(9); sp = Pen(W, H); g = sp.g
    for i in range(380):
        x, y = rng.uniform(4, 96), rng.uniform(4, 136); d = math.hypot(x - 50, y - 70)
        if d < 15: continue
        s = rng.uniform(0.15, 0.38) * (1 + 1.6 * (rng.random() < 0.05)); a = rng.uniform(0.4, 1)
        stretch = 1 + 2.2 * math.exp(-((d - 18) / 9) ** 2)
        ang = math.atan2(y - 70, x - 50) + math.pi / 2
        g.save(); g.translate(x * K, y * K); g.rotate(ang); g.scale(stretch, 1)
        c = [(1, 1, 1), (0.8, 0.9, 1), (1, 0.8, 0.95)][rng.integers(3)]
        gr = cairo.RadialGradient(0, 0, 0, 0, 0, s * K * 2); gr.add_color_stop_rgba(0, 1, 1, 1, a); gr.add_color_stop_rgba(0.35, c[0], c[1], c[2], a * 0.6); gr.add_color_stop_rgba(1, c[0], c[1], c[2], 0)
        g.arc(0, 0, s * K * 2, 0, 2 * math.pi); g.set_source(gr); g.fill(); g.restore()
    img[..., :3] = base
    add(img, sp.array(), 1.0)
    # 가운데 둘레: 빛이 빨려 드는 어둠 (구멍 바깥 가장자리를 더 검게)
    img[..., :3] *= (1 - 0.85 * np.exp(-((r - 14) / 4.5) ** 2) * (r > 12))[..., None]
    # 네온 테 + 모서리
    tp = Pen(W, H); g = tp.g
    def rr(inset, rad):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
    gr = cairo.LinearGradient(0, 0, W, H)
    for o, c in [(0, '#FF4FD8'), (0.35, '#7A5CFF'), (0.65, '#4FE3FF'), (1, '#FF4FD8')]: gr.add_color_stop_rgba(o, *hexrgb(c))
    rr(3.2, 8.5); g.set_source(gr); g.set_line_width(K * 1.3); g.stroke()
    rr(6.2, 6); g.set_source_rgba(0.48, 0.36, 1, 0.45); g.set_line_width(K * 0.35); g.stroke()
    # 모서리마다 작은 궤도 고리
    for (x, y) in [(12.5, 13), (87.5, 13), (12.5, 127), (87.5, 127)]:
        g.new_path(); g.save(); g.translate(x * K, y * K); g.scale(1, 0.38); g.arc(0, 0, 4.2 * K, 0, 2 * math.pi); g.restore(); g.set_source_rgba(0.31, 0.89, 1, 0.8); g.set_line_width(K * 0.45); g.stroke()
        g.new_path(); g.arc(x * K, y * K, 1.5 * K, 0, 2 * math.pi); g.set_source_rgba(0.02, 0.01, 0.04, 1); g.fill_preserve(); g.set_source_rgba(1, 0.31, 0.85, 0.9); g.set_line_width(K * 0.35); g.stroke()
    fr = tp.array(); add(img, blur(fr, K * 1.1), 0.9); over(img, fr)
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'hole/back.webp', size=(px, int(px * 1.4)), q=88, alpha=False)
    preview(img, '/tmp/art/hole_back.png')
    return p

def ring(S=360):
    """캐릭터 테두리: 얼굴 둘레의 강착 원반 (반지름 0.255~0.36 → 그림 반지름 기준 0.51~0.72)"""
    sw = swirl(S * 2, 0.51, 0.74, seed=7, arms=1.2, gain=3.2)
    W = S * 2; c = W / 2; yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / c
    # 어두운 고리 바탕 (사건의 지평선 빛깔) 위에 원반, 안쪽 가장자리는 밝은 빛 고리
    dark = smoothstep(0.5, 0.52, r) * smoothstep(0.75, 0.71, r) * 0.92
    img = np.zeros((W, W, 4), np.float32); img[..., :3] = np.array([0.04, 0.02, 0.08]) * dark[..., None]; img[..., 3] = dark
    over(img, sw)
    e = np.exp(-((r - 0.515) / 0.012) ** 2)
    img[..., :3] = np.clip(img[..., :3] + WH * e[..., None] * 0.9, 0, 1); img[..., 3] = np.clip(np.maximum(img[..., 3], e), 0, 1)
    p = save(img, 'hole/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/hole_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'disk', 'lens', 'ring']
    for w in what: print(globals()[w]())
