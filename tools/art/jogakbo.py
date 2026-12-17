# 조각보 세트 그림 (자수정 3,200 — 가장 비싼 세트): 검은 바탕에 조각 천을 이어 붙인 나비와 색동 띠. 납작한 인쇄 그림이다.
# 2026-12-17 사용자: "자수정 3200개짜리 카드 세트 내가 보낸 사진 참고해서(효과에서 나비 이펙트는 넣지말고) 추가해줘. 제일 사람들이 선호하는 스킨이 될 수 있도록"
#   처음에는 금선과 유약을 도드라지게 칠한 칠보로 그렸다가 → 사용자: "카드 이미지는 3D 같이 하지 말고 내가 보낸 카드처럼 해줘" → 납작하게 다시 그렸다:
#   그늘 · 윤 · 돋을새김 없이 단색 면과 납작한 무늬(물방울 · 줄 · 바둑판 · 꽃)만 쓴다.
# 참고 사진(판매 상품으로 보이는 검은 카드 상자: 조각 무늬 나비와 색 띠)의 느낌 — 검은 바탕 · 알록달록한 조각 무늬 나비 · 색 띠 — 은 따르되, 그림은 새로 그렸다.
#   나비의 모양 · 조각 나눔 · 조각마다의 무늬 · 띠의 색과 길이 · 놓인 자리는 그 상품의 것이 아니다. 상품의 이름 · 글자는 쓰지 않았다.
#  · back.webp   카드 뒷면
#  · ring.webp   캐릭터 테두리 — 색동 조각을 이은 가는 고리
#  · 앞면(face.webp)은 fronts.py 의 jogakbo_front 가 이 파일의 도구로 칠한다
#   python3 tools/art/jogakbo.py [back ring]
import sys, math, os
import numpy as np
import cairocffi as cairo
from lib import *

BG = '#0B0B0D'
RED, ORANGE, YELLOW, GREEN, TEAL, BLUE, VIOLET = '#E23B2E', '#F27A1A', '#F6BC1F', '#2FA46B', '#19A5AE', '#2D6FD6', '#7C52C8'
PINK, CREAM, NAVY = '#EA5C86', '#F5EAD0', '#1D3E91'
BAND = [RED, ORANGE, YELLOW, GREEN, TEAL, BLUE, VIOLET]  # 색동 띠의 일곱 색

def src(g, h): g.set_source_rgb(*hexrgb(h)[:3])

# ───── 납작한 무늬 (칸의 가운데 cx, cy 둘레에 그린다. 칸 밖은 부르는 쪽이 잘라 낸다) ─────
def dots(g, cx, cy, fg, step=2.3, r=0.55, ang=0.5):
    src(g, fg); ca, sa = math.cos(ang), math.sin(ang)
    for i in range(-12, 13):
        for j in range(-12, 13):
            x, y = (i + (0.5 if j % 2 else 0)) * step, j * step * 0.87
            g.new_path(); g.arc(cx + x * ca - y * sa, cy + x * sa + y * ca, r, 0, 2 * math.pi); g.fill()
def stripes(g, cx, cy, fg, step=2.0, w=0.7, ang=0.6):
    src(g, fg); g.save(); g.translate(cx, cy); g.rotate(ang); g.set_line_width(w)
    for i in range(-16, 17): g.new_path(); g.move_to(i * step, -40); g.line_to(i * step, 40); g.stroke()
    g.restore()
def check(g, cx, cy, fg, step=2.4, ang=0.3):
    src(g, fg); g.save(); g.translate(cx, cy); g.rotate(ang)
    for i in range(-12, 12):
        for j in range(-12, 12):
            if (i + j) % 2 == 0: g.rectangle(i * step, j * step, step, step); g.fill()
    g.restore()
def flower(g, cx, cy, petal, centre, R=3.4, n=6, rot=0.0):
    src(g, petal)
    for i in range(n):
        a = rot + i * 2 * math.pi / n
        g.new_path(); g.arc(cx + math.cos(a) * R * 0.58, cy + math.sin(a) * R * 0.58, R * 0.42, 0, 2 * math.pi); g.fill()
    src(g, centre); g.new_path(); g.arc(cx, cy, R * 0.3, 0, 2 * math.pi); g.fill()
def rings(g, cx, cy, cols, R=3.6):
    for i, c in enumerate(cols):
        src(g, c); g.new_path(); g.arc(cx, cy, R * (1 - i / len(cols)), 0, 2 * math.pi); g.fill()
def tris(g, cx, cy, fg, step=2.8, ang=0.0):
    src(g, fg); g.save(); g.translate(cx, cy); g.rotate(ang)
    for i in range(-10, 11):
        for j in range(-10, 11):
            x, y = i * step + (step / 2 if j % 2 else 0), j * step * 0.9
            g.new_path(); g.move_to(x, y - step * 0.36); g.line_to(x + step * 0.4, y + step * 0.34); g.line_to(x - step * 0.4, y + step * 0.34); g.close_path(); g.fill()
    g.restore()
PRINT = {'dots': dots, 'stripes': stripes, 'check': check, 'flower': flower, 'rings': rings, 'tris': tris}

# ───── 나비 (오른쪽 날개 기준, 가운데가 (0,0), 카드 단위) ─────
def fore(g):
    g.new_path(); g.move_to(1.6, -2.6)
    g.curve_to(6.5, -14.5, 18.5, -26.5, 29.2, -24.2)
    g.curve_to(35.6, -22.8, 34.2, -12.5, 26.8, -3.2)
    g.curve_to(18, 0.8, 8, 1.6, 1.9, 0.6)
    g.close_path()
def hind(g):
    g.new_path(); g.move_to(1.9, 0.9)
    g.curve_to(9, 0.2, 19, -0.6, 24.5, 2.6)
    g.curve_to(29, 6.5, 26.5, 15.5, 20, 19.5)
    g.curve_to(15.5, 22.5, 10.5, 25.5, 7.2, 23.2)
    g.curve_to(4, 20, 2.2, 13, 1.3, 7.5)
    g.close_path()
F0, H0 = (1.8, -1.2), (1.8, 2.2)
def at(base, a, r): return (base[0] + math.cos(math.radians(a)) * r, base[1] + math.sin(math.radians(a)) * r)
# 조각: (각 시작, 각 끝, 안 반지름, 밖 반지름). 곧은 솔기로 나눈 네모 조각들 — 줄마다 솔기 자리가 어긋난다 (조각보처럼)
FORE = [(-100, 40, 0, 7.5), (-100, -44, 7.5, 18), (-100, -44, 18, 60), (-44, -28, 7.5, 14.5), (-44, -28, 14.5, 25.5), (-44, -28, 25.5, 60),
        (-28, -13, 7.5, 19.5), (-28, -13, 19.5, 60), (-13, 40, 7.5, 14), (-13, 40, 14, 60)]
HIND = [(-30, 125, 0, 7), (-30, 18, 7, 15.5), (-30, 18, 15.5, 60), (18, 44, 7, 12.5), (18, 44, 12.5, 21.5), (18, 44, 21.5, 60),
        (44, 70, 7, 16), (44, 70, 16, 60), (70, 125, 7, 60)]
# 조각마다: (바탕색, 무늬 이름, 무늬 값…) — 오른쪽 날개와 왼쪽 날개의 천이 다르다 (손으로 이은 조각보라서)
FORE_R = [(BLUE, 'dots', CREAM, 1.9, 0.42), (YELLOW, 'stripes', ORANGE, 1.9, 0.6, 0.9), (RED, 'flower', CREAM, YELLOW, 3.3, 6), (PINK,), (TEAL, 'dots', CREAM, 2.2, 0.5),
          (ORANGE, 'check', YELLOW, 2.2, 0.5), (GREEN, 'stripes', CREAM, 2.0, 0.5, -0.5), (YELLOW, 'dots', RED, 2.4, 0.6), (RED,), (BLUE, 'flower', CREAM, ORANGE, 3.0, 6)]
HIND_R = [(ORANGE,), (TEAL, 'stripes', CREAM, 2.0, 0.5, 0.2), (PINK, 'dots', CREAM, 2.3, 0.55), (YELLOW,), (BLUE, 'flower', CREAM, YELLOW, 2.9, 6), (GREEN, 'dots', CREAM, 2.1, 0.5),
          (RED, 'check', PINK, 2.0, 0.4), (VIOLET, 'dots', YELLOW, 2.3, 0.55), (TEAL, 'tris', CREAM, 2.6, 0.4)]
FORE_L = [(RED, 'dots', CREAM, 1.9, 0.42), (TEAL, 'stripes', CREAM, 1.9, 0.6, 0.9), (YELLOW, 'flower', RED, ORANGE, 3.3, 6), (BLUE,), (ORANGE, 'dots', CREAM, 2.2, 0.5),
          (GREEN, 'check', TEAL, 2.2, 0.5), (PINK, 'stripes', CREAM, 2.0, 0.5, -0.5), (BLUE, 'dots', CREAM, 2.4, 0.6), (YELLOW,), (VIOLET, 'flower', CREAM, YELLOW, 3.0, 6)]
HIND_L = [(GREEN,), (ORANGE, 'stripes', YELLOW, 2.0, 0.5, 0.2), (BLUE, 'dots', CREAM, 2.3, 0.55), (PINK,), (RED, 'flower', CREAM, YELLOW, 2.9, 6), (YELLOW, 'dots', ORANGE, 2.1, 0.5),
          (TEAL, 'check', GREEN, 2.0, 0.4), (ORANGE, 'dots', CREAM, 2.3, 0.55), (VIOLET, 'tris', CREAM, 2.6, 0.4)]

F_RAYS, H_RAYS = [-100, -44, -28, -13, 40], [-30, 18, 44, 70, 125]  # 날개 밑동에서 뻗는 솔기의 각
def cell(g, base, c):
    a0, a1, r0, r1 = c
    g.new_path()
    if r0 <= 0:  # 밑동 조각: 솔기마다 꺾이는 부채꼴 (바깥 조각들의 안쪽 변과 맞닿는다)
        g.move_to(*base)
        for a in (F_RAYS if base is F0 else H_RAYS):
            if a0 <= a <= a1: g.line_to(*at(base, a, r1))
    else:
        g.move_to(*at(base, a0, r0)); g.line_to(*at(base, a0, r1)); g.line_to(*at(base, a1, r1)); g.line_to(*at(base, a1, r0))
    g.close_path()

def centre(base, c):
    a0, a1, r0, r1 = c
    am = (max(a0, -62 if base is F0 else -4) + min(a1, 4 if base is F0 else 100)) / 2
    return at(base, am, (r0 + min(r1, r0 + 11)) / 2 if r0 > 0 else 4.2)

def wing(g, shape, base, cells, cloth, seam, prints=True):
    for c, spec in zip(cells, cloth):
        g.save(); shape(g); g.clip(); cell(g, base, c); g.clip()
        src(g, spec[0]); g.paint()
        if prints and len(spec) > 1:
            x, y = centre(base, c)
            PRINT[spec[1]](g, x, y, *spec[2:])
        g.restore()
    # 솔기: 조각 사이를 바탕색 가는 선으로 띄운다
    g.save(); shape(g); g.clip(); src(g, BG); g.set_line_width(seam); g.set_line_join(cairo.LINE_JOIN_MITER)
    for c in cells: cell(g, base, c); g.stroke()
    g.restore()

def butterfly(g, K, cx, cy, s, tilt=0.0, seam=0.6, prints=True, body=CREAM):
    """납작한 조각보 나비를 g 에 그린다 (카드 단위 cx, cy · 크기 배율 s · 기울기 tilt 라디안)"""
    for side, fo, hi in ((1, FORE_R, HIND_R), (-1, FORE_L, HIND_L)):
        g.save(); g.translate(cx * K, cy * K); g.rotate(tilt); g.scale(K * s * side, K * s)
        wing(g, hind, H0, HIND, hi, seam, prints); wing(g, fore, F0, FORE, fo, seam, prints)
        # 더듬이: 가는 선과 끝의 점
        src(g, body); g.set_line_width(0.5); g.set_line_cap(cairo.LINE_CAP_ROUND)
        g.new_path(); g.move_to(0.5, -8.0); g.curve_to(1.6, -13.5, 4.0, -17.2, 7.4, -18.6); g.stroke()
        g.new_path(); g.arc(7.6, -18.7, 0.8, 0, 2 * math.pi); g.fill()
        g.restore()
    g.save(); g.translate(cx * K, cy * K); g.rotate(tilt); g.scale(K * s, K * s)
    src(g, body)
    g.new_path(); g.move_to(0, -6.4); g.curve_to(1.5, -4.4, 1.3, 6.0, 0, 12.0); g.curve_to(-1.3, 6.0, -1.5, -4.4, 0, -6.4); g.close_path(); g.fill()
    g.new_path(); g.arc(0, -7.3, 1.4, 0, 2 * math.pi); g.fill()
    g.restore()

# ───── 색동 띠: 너비가 조금씩 다른 일곱 조각 ─────
WIDTHS = [7.5, 4.5, 8.5, 5, 9, 5.5, 7]
def band(g, K, cx, cy, h=2.6, gap=0.6, scale=1.0, flip=False, cols=None, widths=None):
    cols = list(cols or BAND); ws = [w * scale for w in (widths or WIDTHS)]
    if flip: cols.reverse(); ws.reverse()
    total = sum(ws) + gap * (len(ws) - 1); x = cx - total / 2
    for w, c in zip(ws, cols):
        src(g, c); g.rectangle(x * K, (cy - h / 2) * K, w * K, h * K); g.fill()
        x += w + gap
    return total

def flat(W, H):
    pen = Pen(W, H); g = pen.g
    src(g, BG); g.paint()
    return pen, g

# ───── 뒷면 ─────
def back(px=450, variant='a'):
    K = 2 * px / 100; W, H = int(100 * K), int(140 * K)
    pen, g = flat(W, H)
    if variant == 'b':   # 위아래 띠 + 가운데 나비
        butterfly(g, K, 50, 70, 1.12, tilt=math.radians(-10))
        band(g, K, 50, 23, scale=0.9); band(g, K, 50, 117, scale=0.9, flip=True)
    else:                # 나비 + 아래 띠 하나
        butterfly(g, K, 50, 60, 1.14, tilt=math.radians(-10))
        band(g, K, 50, 108)
    img = pen.array()
    os.makedirs('/tmp/art', exist_ok=True); preview(img, '/tmp/art/jogakbo_back_%s.png' % variant)
    if variant != 'a': return None
    return save(img, 'jogakbo/back.webp', size=(px, int(px * 1.4)), q=92, alpha=False)

# ───── 캐릭터 테두리 (가는 고리: 그림 폭의 0.262~0.300 — thinring.py 의 띠와 같다) ─────
def ring(S=360):
    K = 3; W = H = S * K; c = W / 2
    r0, r1 = 0.2635 * W, 0.2985 * W
    pen = Pen(W, H); g = pen.g
    # 색동 조각 열네 개: 일곱 색을 두 번, 너비가 조금씩 다르게
    ws = [1.15, 0.8, 1.2, 0.85, 1.25, 0.9, 1.05] * 2; tot = sum(ws); a = -math.pi / 2; gap = 0.028
    for i, w in enumerate(ws):
        da = w / tot * 2 * math.pi
        src(g, BAND[i % 7]); g.new_path(); g.arc(c, c, r1, a + gap / 2, a + da - gap / 2); g.arc_negative(c, c, r0, a + da - gap / 2, a + gap / 2); g.close_path(); g.fill()
        a += da
    img = pen.array()
    preview(img, '/tmp/art/jogakbo_ring.png')
    return save(img, 'jogakbo/ring.webp', size=(S, S), q=92)

STAGE = {'back': back, 'ring': ring}
if __name__ == '__main__':
    for w in (sys.argv[1:] or list(STAGE)):
        if w in STAGE: print(w, STAGE[w]())
        elif w.startswith('back:'): print(w, back(variant=w.split(':')[1]))
