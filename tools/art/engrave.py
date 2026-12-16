# 판화 세트 그림 (자수정 450, 4단계): 검은 바탕에 은빛 기요셰(돌림 무늬) 선을 새긴 카드 + 은 메달.
#  · back.webp: 검은 바탕 + 은빛 기요셰 장미 무늬 · 물결 테 · 모서리 작은 장미
#  · lines.webp: 새긴 선 자리 (흰색 = 선). CSS 가 이 선을 따라 빛이 돌게 한다
#  · medal.webp: 은 메달 (이길 때 · 올인 때 꾹 눌러 찍힌다, 투명) — 2026-12-16 붉은 인장 대신
#  · ring.webp: 캐릭터 테두리 — 깔끔한 은 고리 (잔눈금)
#  · seal.webp: (예전) 붉은 인장 — 지금은 쓰지 않는다
import sys, math
import numpy as np
import cv2
import cairocffi as cairo
from lib import *
from moon import smoothstep

def troch(R, r, d, n=1400, turns=None):
    """돌림 곡선(하이포트로코이드) 점들"""
    k = (R - r) / r
    T = turns if turns else 2 * math.pi * r / math.gcd(int(R), int(r))
    t = np.linspace(0, T, n)
    return np.stack([(R - r) * np.cos(t) + d * np.cos(k * t), (R - r) * np.sin(t) - d * np.sin(k * t)], 1)

def stroke_pts(g, pts, K, ox, oy, sc, w, rot=0.0, close=True):
    c, s = math.cos(rot), math.sin(rot)
    q = np.stack([pts[:, 0] * c - pts[:, 1] * s, pts[:, 0] * s + pts[:, 1] * c], 1) * sc
    g.move_to((ox + q[0, 0]) * K, (oy + q[0, 1]) * K)
    for p in q[1:]: g.line_to((ox + p[0]) * K, (oy + p[1]) * K)
    if close: g.close_path()
    g.set_line_width(w * K); g.stroke()

def rosette(g, K, x, y, scale, w, copies=6, R=96, r=36, d=52):
    base = troch(R, r, d)
    m = np.abs(base).max()
    for i in range(copies):
        stroke_pts(g, base, K, x, y, scale / m, w, rot=i * (2 * math.pi / (R / math.gcd(R, r))) / copies)

def lines_mask(K, W, H):
    pen = Pen(W, H); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    # 가운데 큰 장미: 세 겹 (바깥 · 가운데 · 안)
    rosette(g, K, 50, 70, 31, 0.22, copies=8, R=120, r=45, d=70)
    rosette(g, K, 50, 70, 20, 0.2, copies=6, R=96, r=36, d=52)
    rosette(g, K, 50, 70, 10.5, 0.2, copies=5, R=60, r=22, d=30)
    for rr_ in (33.5, 35.5):
        g.new_path(); g.arc(50 * K, 70 * K, rr_ * K, 0, 2 * math.pi); g.set_line_width(0.25 * K); g.stroke()
    # 테: 가는 물결 띠 (세 가닥이 꼬인다)
    def wave_band(x0, y0, x1, y1, n, amp, ph):
        L = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L, (y1 - y0) / L; nx, ny = -uy, ux
        t = np.linspace(0, L, max(60, int(L * 6)))
        off = amp * np.sin(t / L * n * 2 * math.pi + ph)
        pts = np.stack([x0 + ux * t + nx * off, y0 + uy * t + ny * off], 1)
        g.move_to(pts[0, 0] * K, pts[0, 1] * K)
        for p in pts[1:]: g.line_to(p[0] * K, p[1] * K)
        g.set_line_width(0.2 * K); g.stroke()
    for ph in (0, 2.1, 4.2):
        wave_band(11, 8.5, 89, 8.5, 22, 1.4, ph); wave_band(11, 131.5, 89, 131.5, 22, 1.4, ph)
        wave_band(8.5, 11, 8.5, 129, 32, 1.4, ph); wave_band(91.5, 11, 91.5, 129, 32, 1.4, ph)
    def rr(inset, rad, w):
        x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
        g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
        g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()
        g.set_line_width(w * K); g.stroke()
    rr(4.4, 7, 0.9); rr(11.6, 4, 0.3)
    # 모서리 작은 장미
    for (x, y) in [(18.5, 19), (81.5, 19), (18.5, 121), (81.5, 121)]:
        rosette(g, K, x, y, 5.4, 0.16, copies=1, R=80, r=30, d=24)
        g.new_path(); g.arc(x * K, y * K, 6.3 * K, 0, 2 * math.pi); g.set_line_width(0.2 * K); g.stroke()
    # 위 · 아래 가운데 작은 물결 고리
    for y in (22, 118):  # 가로로 누운 물결 매듭
        t = np.linspace(0, 2 * math.pi, 300)
        for ph in (0, math.pi / 3, 2 * math.pi / 3):
            xs = 50 + 13 * np.sin(t); ys = y + 2.6 * np.sin(2 * t + ph)
            g.move_to(xs[0] * K, ys[0] * K)
            for a_, b_ in zip(xs[1:], ys[1:]): g.line_to(a_ * K, b_ * K)
            g.close_path(); g.set_line_width(0.2 * K); g.stroke()
    return pen.array()[..., 3]

# ───── 2026-12-16 다시 그림 (사용자: "판화 세트도 전에 나오는 거 참고해서 더 화려하게. 빨간색 찍는 거는 별로, 테두리도 깔끔하게") ─────
# 예전(2026-12-15 전) 판화 카드처럼 검은 바탕에 밝은 은빛 타원 돌림 무늬 · 별을 새긴 은 메달 · 모서리 장미 · 잔눈금 테를 두고,
# 무늬를 여러 겹으로 겹치고, 선에 은은한 빛과 아주 옅은 무지갯빛(지폐 홀로그램)을 얹어 더 화려하게 한다. 붉은색은 쓰지 않는다.
def ell_rosette(g, K, cx, cy, rx, ry, n, w, rot0=0.0, steps=120):
    """타원 n 개를 돌려 겹친 장미 (예전 판화 무늬)"""
    t = np.linspace(0, 2 * math.pi, steps)
    for i in range(n):
        a = rot0 + math.pi * i / n; c, s_ = math.cos(a), math.sin(a)
        xs = cx + rx * np.cos(t) * c - ry * np.sin(t) * s_; ys = cy + rx * np.cos(t) * s_ + ry * np.sin(t) * c
        g.move_to(xs[0] * K, ys[0] * K)
        for x, y in zip(xs[1:], ys[1:]): g.line_to(x * K, y * K)
        g.close_path()
    g.set_line_width(w * K); g.stroke()

def scallop(g, K, cx, cy, r, lobes, depth, w):
    t = np.linspace(0, 2 * math.pi, lobes * 24 + 1)
    rr_ = r + depth * np.abs(np.sin(t * lobes / 2))
    g.move_to((cx + rr_[0]) * K, cy * K)
    for a, q in zip(t[1:], rr_[1:]): g.line_to((cx + q * math.cos(a)) * K, (cy + q * math.sin(a)) * K)
    g.close_path(); g.set_line_width(w * K); g.stroke()

def ticks_ring(g, K, cx, cy, r0, r1, n, w):
    for i in range(n):
        a = 2 * math.pi * i / n; c, s_ = math.cos(a), math.sin(a)
        g.move_to((cx + r0 * c) * K, (cy + r0 * s_) * K); g.line_to((cx + r1 * c) * K, (cy + r1 * s_) * K)
    g.set_line_width(w * K); g.stroke()

def star_path(g, K, cx, cy, ro, ri, pts, rot=0.0):
    for i in range(pts * 2):
        a = rot + math.pi * i / pts - math.pi / 2; r_ = ro if i % 2 == 0 else ri
        (g.move_to if i == 0 else g.line_to)((cx + r_ * math.cos(a)) * K, (cy + r_ * math.sin(a)) * K)
    g.close_path()

def rrect(g, K, W, H, inset, rad):
    x0, y0, x1, y1 = inset * K, inset * K, W - inset * K, H - inset * K; rk = rad * K
    g.new_path(); g.arc(x0 + rk, y0 + rk, rk, math.pi, 1.5 * math.pi); g.arc(x1 - rk, y0 + rk, rk, 1.5 * math.pi, 2 * math.pi)
    g.arc(x1 - rk, y1 - rk, rk, 0, 0.5 * math.pi); g.arc(x0 + rk, y1 - rk, rk, 0.5 * math.pi, math.pi); g.close_path()

def tick_band(g, K, W, H, inset, depth, step, w):
    """테를 따라 촘촘한 잔눈금 (지폐 테두리)"""
    x0, y0, x1, y1 = inset, inset, W / K - inset, H / K - inset
    for x in np.arange(x0 + 4, x1 - 4, step):
        for y, d in ((y0, depth), (y1, -depth)): g.move_to(x * K, y * K); g.line_to(x * K, (y + d) * K)
    for y in np.arange(y0 + 4, y1 - 4, step):
        for x, d in ((x0, depth), (x1, -depth)): g.move_to(x * K, y * K); g.line_to((x + d) * K, y * K)
    g.set_line_width(w * K); g.stroke()

def medal_disc(img, K, cx, cy, r, star=True):
    """은 메달: 위왼쪽이 밝은 볼록한 은판 + 고리 + 새긴 별"""
    H_, W_ = img.shape[:2]
    pen = Pen(W_, H_); g = pen.g
    gr = cairo.RadialGradient((cx - r * 0.35) * K, (cy - r * 0.4) * K, 0, cx * K, cy * K, r * K * 1.05)
    for o, c in ((0, '#FFFFFF'), (0.35, '#E6E9EE'), (0.7, '#A9B0BA'), (1, '#6E7682')): gr.add_color_stop_rgba(o, *hexrgb(c))
    g.arc(cx * K, cy * K, r * K, 0, 2 * math.pi); g.set_source(gr); g.fill()
    g.arc(cx * K, cy * K, r * 0.82 * K, 0, 2 * math.pi); g.set_source_rgba(0.12, 0.13, 0.16, 0.55); g.set_line_width(0.22 * K); g.stroke()
    g.set_source_rgba(0.12, 0.13, 0.16, 0.35); ell_rosette(g, K, cx, cy, r * 0.62, r * 0.22, 8, 0.12)
    if star:
        star_path(g, K, cx, cy, r * 0.7, r * 0.2, 4); g.set_source_rgba(*hexrgb('#0E0E10')); g.fill()
        star_path(g, K, cx, cy, r * 0.42, r * 0.14, 4, rot=math.pi / 4); g.set_source_rgba(*hexrgb('#0E0E10')); g.fill()
        g.arc(cx * K, cy * K, r * 0.11 * K, 0, 2 * math.pi); g.set_source_rgba(1, 1, 1, 1); g.fill()
    over(img, pen.array())

def back(px=450):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / K; v = yy / K
    img = np.zeros((H, W, 4), np.float32); img[..., 3] = 1
    r = np.hypot((u - 50) / 60, (v - 70) / 80)
    img[..., :3] = np.array([0.07, 0.07, 0.085]) * (1.3 - 0.6 * smoothstep(0.1, 1.1, r))[..., None] + (fbm((H, W), 40, 3, 2)[..., None] - 0.5) * 0.012
    # 바탕 물결선 (아주 옅게, 지폐 바탕처럼)
    bg = Pen(W, H); g = bg.g; g.set_source_rgba(1, 1, 1, 1); g.set_line_width(0.1 * K)
    for j in range(72):
        y0 = j * 2.0
        g.move_to(0, y0 * K)
        for x in np.linspace(0, 100, 140): g.line_to(x * K, (y0 + 0.9 * math.sin(x / 6.5 + j * 0.5)) * K)
        g.stroke()
    img[..., :3] += bg.array()[..., 3:4] * np.array([0.75, 0.78, 0.85]) * 0.05
    # 무늬 두 겹: 밝은 선(hi) · 은 선(mid)
    hi = Pen(W, H); gh = hi.g; gh.set_source_rgba(1, 1, 1, 1); gh.set_line_join(cairo.LINE_JOIN_ROUND)
    md = Pen(W, H); gm = md.g; gm.set_source_rgba(1, 1, 1, 1); gm.set_line_join(cairo.LINE_JOIN_ROUND)
    # 가운데 큰 장미: 바깥 타원 장미 · 가운데 타원 장미 · 안쪽 돌림 곡선 · 꽃잎 고리 · 잔눈금 고리
    ell_rosette(gm, K, 50, 70, 30, 12, 36, 0.32)
    ell_rosette(gh, K, 50, 70, 18, 6.6, 24, 0.34, rot0=math.pi / 48)
    rosette(gh, K, 50, 70, 10.5, 0.22, copies=5, R=60, r=22, d=30)
    scallop(gm, K, 50, 70, 36.2, 36, 1.4, 0.3)
    for rr_, w in ((33.2, 0.42), (39.2, 0.5)):
        gh.new_path(); gh.arc(50 * K, 70 * K, rr_ * K, 0, 2 * math.pi); gh.set_line_width(w * K); gh.stroke()
    ticks_ring(gm, K, 50, 70, 33.8, 35.4, 120, 0.22)
    # 모서리 장미 · 위아래 매듭
    for (x, y) in [(20.5, 21.5), (79.5, 21.5), (20.5, 118.5), (79.5, 118.5)]:
        ell_rosette(gh, K, x, y, 7.2, 2.7, 10, 0.26)
        gm.new_path(); gm.arc(x * K, y * K, 8.4 * K, 0, 2 * math.pi); gm.set_line_width(0.26 * K); gm.stroke()
        ticks_ring(gm, K, x, y, 8.9, 9.8, 48, 0.16)
    for y in (22, 118):
        t = np.linspace(0, 2 * math.pi, 300)
        for ph in (0, math.pi / 3, 2 * math.pi / 3):
            xs = 50 + 12 * np.sin(t); ys = y + 2.6 * np.sin(2 * t + ph)
            gm.move_to(xs[0] * K, ys[0] * K)
            for a_, b_ in zip(xs[1:], ys[1:]): gm.line_to(a_ * K, b_ * K)
            gm.close_path(); gm.set_line_width(0.2 * K); gm.stroke()
    # 테: 바깥 은 테 · 가는 선 · 잔눈금 띠 · 가는 선
    rrect(gh, K, W, H, 4.4, 7.2); gh.set_line_width(1.0 * K); gh.stroke()
    rrect(gm, K, W, H, 6.6, 5.4); gm.set_line_width(0.3 * K); gm.stroke()
    tick_band(gm, K, W, H, 8.2, 2.2, 0.85, 0.2)
    rrect(gm, K, W, H, 11.2, 3.2); gm.set_line_width(0.28 * K); gm.stroke()
    mh, mm = hi.array()[..., 3], md.array()[..., 3]
    # 은빛: 위가 밝고, 가운데 장미에는 아주 옅은 무지갯빛 (지폐 홀로그램처럼)
    silver = np.array([0.9, 0.92, 0.95]) * (0.86 + 0.14 * (1 - v / 140))[..., None]
    ang = np.arctan2(v - 70, u - 50); rad_ = np.hypot(u - 50, v - 70)
    hue = (ang / (2 * math.pi) + rad_ / 60) % 1.0
    rainbow = np.dstack([0.5 + 0.5 * np.cos(2 * math.pi * hue), 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.33)), 0.5 + 0.5 * np.cos(2 * math.pi * (hue + 0.66))])
    iri = np.exp(-(rad_ / 30) ** 2)[..., None] * 0.16
    col_hi = np.clip(silver * (1.06) + (rainbow - 0.5) * iri, 0, 1)
    col_md = np.clip(silver * 0.78 + (rainbow - 0.5) * iri * 0.8, 0, 1)
    # 선 둘레의 빛 (밝은 선은 더 넓게)
    halo = cv2.GaussianBlur(mh, (0, 0), K * 1.2) * 0.35 + cv2.GaussianBlur(mm, (0, 0), K * 0.7) * 0.12
    img[..., :3] += np.array([0.72, 0.76, 0.86]) * halo[..., None]
    img[..., :3] = img[..., :3] * (1 - mm[..., None]) + col_md * mm[..., None]
    img[..., :3] = img[..., :3] * (1 - mh[..., None]) + col_hi * mh[..., None]
    # 가운데 은 메달 (새긴 별)
    medal_disc(img, K, 50, 70, 7.2)
    gl = np.exp(-((u - 50) ** 2 + (v - 70) ** 2) / (2 * 9.0 ** 2)) * 0.1
    img[..., :3] += gl[..., None] * np.array([0.9, 0.92, 1.0])
    img[..., :3] = np.clip(img[..., :3], 0, 1)
    p = save(img, 'engrave/back.webp', size=(px, int(px * 1.4)), q=90, alpha=False)
    m = np.clip(mh + mm * 0.6, 0, 1)
    mk = np.dstack([np.ones((H, W, 3), np.float32) * m[..., None], m]).astype(np.float32)
    save(mk, 'engrave/lines.webp', size=(px, int(px * 1.4)), q=82)
    preview(img, '/tmp/art/en_back.png')
    return p

def medal(S=256):
    """이길 때 · 올인 때 테이블에 꾹 눌러 찍히는 은 메달 (예전 붉은 인장 대신, 투명 바탕)"""
    W = S * 2; K = W / 100
    img = blank(W, W)
    pen = Pen(W, W); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    scallop(g, K, 50, 50, 44, 28, 2.4, 1.2)
    g.new_path(); g.arc(50 * K, 50 * K, 41 * K, 0, 2 * math.pi); g.set_line_width(0.8 * K); g.stroke()
    ticks_ring(g, K, 50, 50, 37.5, 40.2, 96, 0.4)
    ell_rosette(g, K, 50, 50, 30, 11.5, 22, 0.55)
    ell_rosette(g, K, 50, 50, 17, 6.4, 14, 0.55, rot0=math.pi / 28)
    lm = pen.array()[..., 3]
    # 메달 판: 둥근 은판 (가장자리 물결 안쪽)
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); u = xx / K; v = yy / K; rr_ = np.hypot(u - 50, v - 50)
    disc = smoothstep(46.6, 45.4, rr_)
    shade = np.clip(0.55 + 0.45 * (1 - np.hypot(u - 36, v - 34) / 70), 0, 1)
    base = np.array([0.62, 0.65, 0.7]) * shade[..., None]
    img[..., :3] = base * disc[..., None]; img[..., 3] = disc
    img[..., :3] = img[..., :3] * (1 - lm[..., None] * disc[..., None]) + np.array([0.97, 0.98, 1.0]) * (lm * disc)[..., None]
    medal_disc(img, K, 50, 50, 11)
    # 가장자리 빛 (위왼쪽 밝게)
    rim = smoothstep(43.2, 45.0, rr_) * disc * np.clip((50 - u) + (50 - v), 0, 60)[...] / 60
    img[..., :3] += (rim * 0.35)[..., None]
    img = np.clip(img, 0, 1); img[..., :3] = np.minimum(img[..., :3], img[..., 3:4])
    p = save(img, 'engrave/medal.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/en_medal.png', bg=(30, 30, 34))
    return p

def seal_img(S, seed=3):
    """붉은 인장: 두 겹 고리 + 돌림 무늬 + 가운데 매듭. 잉크가 고르지 않게 묻은 결"""
    pen = Pen(S, S); g = pen.g; g.set_source_rgba(1, 1, 1, 1); c = S / 2; K = S / 100
    g.arc(c, c, 46 * K, 0, 2 * math.pi); g.set_line_width(4.2 * K); g.stroke()
    g.new_path(); g.arc(c, c, 39 * K, 0, 2 * math.pi); g.set_line_width(1.4 * K); g.stroke()
    base = troch(96, 36, 52); m = np.abs(base).max()
    for i in range(5): stroke_pts(g, base, K, 50, 50, 30 / m, 1.0, rot=i * 0.25)
    # 가운데 매듭: 네 잎
    for i in range(4):
        g.save(); g.translate(c, c); g.rotate(i * math.pi / 2)
        g.move_to(0, 0); g.curve_to(-7 * K, -6 * K, -6 * K, -15 * K, 0, -16 * K); g.curve_to(6 * K, -15 * K, 7 * K, -6 * K, 0, 0); g.close_path(); g.fill(); g.restore()
    g.new_path(); g.arc(c, c, 4.5 * K, 0, 2 * math.pi); g.fill()
    m = pen.array()[..., 3]
    grain = fbm((S, S), 24, 4, seed); blot = fbm((S, S), 6, 3, seed + 1)
    ink = m * np.clip(0.55 + 0.7 * grain + 0.25 * (blot - 0.5), 0, 1)
    ink = np.where(grain < 0.32, ink * 0.25, ink)  # 잉크가 덜 묻은 자리
    col = np.array([0.72, 0.06, 0.14]) * (0.85 + 0.3 * blot[..., None])
    a = np.clip(ink, 0, 1)
    return np.dstack([np.clip(col, 0, 1) * a[..., None], a]).astype(np.float32)

def seal(S=256):
    img = seal_img(S * 2)
    p = save(img, 'engrave/seal.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/en_seal.png', bg=(245, 240, 230))
    return p

def ring(S=360):
    """캐릭터 테두리: 깔끔한 은 고리 — 안팎 두 줄의 밝은 은선 사이에 잔눈금 (예전 판화 테두리처럼, 장식은 붙이지 않는다)"""
    W = S * 2; c = W / 2
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32); r = np.hypot(xx - c, yy - c) / W
    r0, r1 = 0.262, 0.336
    band = smoothstep(r0 - 0.002, r0 + 0.002, r) * smoothstep(r1 + 0.002, r1 - 0.002, r)
    img = np.dstack([np.array([0.07, 0.07, 0.085]) * band[..., None], band]).astype(np.float32)
    pen = Pen(W, W); g = pen.g; g.set_source_rgba(1, 1, 1, 1)
    for rv, w in ((r0 + 0.004, 0.007), (r1 - 0.004, 0.009)):
        g.new_path(); g.arc(c, c, rv * W, 0, 2 * math.pi); g.set_line_width(w * W); g.stroke()
    for i in range(144):
        a = 2 * math.pi * i / 144; cs, sn = math.cos(a), math.sin(a)
        g.move_to(c + cs * (r0 + 0.016) * W, c + sn * (r0 + 0.016) * W); g.line_to(c + cs * (r1 - 0.016) * W, c + sn * (r1 - 0.016) * W)
    g.set_line_width(0.0022 * W); g.stroke()
    lm = pen.array()[..., 3]
    th = np.arctan2(yy - c, xx - c)
    silver = np.array([0.9, 0.92, 0.95]) * (0.8 + 0.2 * np.cos(th - 2.3))[..., None]
    img[..., :3] = img[..., :3] * (1 - lm[..., None]) + silver * lm[..., None]
    img[..., 3] = np.maximum(img[..., 3], lm)
    img = np.clip(img, 0, 1); img[..., :3] = np.minimum(img[..., :3], img[..., 3:4])
    p = save(img, 'engrave/ring.webp', size=(S, S), q=88)
    preview(img, '/tmp/art/en_ring.png', bg=(240, 236, 228))
    return p

if __name__ == '__main__':
    what = sys.argv[1:] or ['back', 'medal', 'ring']
    for w in what: print(globals()[w]())
