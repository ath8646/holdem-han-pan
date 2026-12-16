# 캐릭터 테두리(ring.webp)를 가늘게 다듬는다 (2026-12-16 사용자: "테두리가 너무 눈에 띄어서 신경 쓰여, 전부 간략화해 줘. 월광 같은 건 지금이 예뻐").
# 고리 띠(안쪽 테 ~ 바깥 테)를 반지름 방향으로만 눌러 가는 띠로 옮긴다: 둘레를 따라 도는 무늬·안팎 테는 그대로 남고,
# 띠 밖으로 튀어나온 장식(톱니 끝·총알 끝·풀잎 등)은 빠진다. 월광(moon)은 지금 그대로 둔다.
# 쓰는 법: 각 세트 그림을 만든 뒤(python3 <세트>.py ring) python3 thinring.py [세트 ...]
import sys, os
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'client', 'assets', 'sets')
# 세트: (파일, 원래 띠 [안, 밖], 새 띠 [안, 밖]) — 그림 폭 1 기준. 테두리 그림은 캐릭터 테두리 상자(.avf)보다 54% 크게(inset -27%) 놓인다.
# 새 띠 0.262~0.300 = 캐릭터 가장자리 바로 바깥의 가는 고리 (세로 화면 남의 캐릭터에서 반지름 25k~28.7k)
THIN = (0.262, 0.300)
SETS = {
    'bolt': ('ring.webp', (0.255, 0.355)), 'cherry': ('ring.webp', (0.255, 0.352)), 'firefly': ('ring.webp', (0.255, 0.352)),
    'gear': ('ring.webp', (0.258, 0.356)), 'hole': ('ring.webp', (0.250, 0.366)), 'lg_challenger': ('ring.webp', (0.255, 0.352)),
    'opera': ('ring.webp', (0.250, 0.364)), 'skull': ('ring.webp', (0.252, 0.364)), 'gun': ('belt.webp', (0.252, 0.352)),
    'engrave': ('ring.webp', (0.256, 0.342)), 'najeon': ('ring.webp', (0.255, 0.352)),
    # 불사조 불 고리는 다른 상자(inset -28.6%)에 놓여서 새 띠도 그 상자 기준
    'phoenix': ('ring.webp', (0.238, 0.298), (0.257, 0.294)),
}

def thin(set_id):
    spec = SETS[set_id]
    name, src = spec[0], spec[1]
    dst = spec[2] if len(spec) > 2 else THIN
    path = os.path.join(ROOT, set_id, name)
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    W0 = im.shape[1]
    S = 4  # 크게 늘려 옮긴 뒤 줄여서 계단이 생기지 않게
    pm = im.copy(); pm[..., :3] *= pm[..., 3:4]
    big = cv2.resize(pm, (W0 * 2, W0 * 2), interpolation=cv2.INTER_CUBIC)
    W = W0 * S; c = W / 2 - 0.5
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32)
    dx, dy = xx - c, yy - c; r = np.hypot(dx, dy) / W; th = np.arctan2(dy, dx)
    t = (r - dst[0]) / (dst[1] - dst[0])
    rs = src[0] + np.clip(t, 0, 1) * (src[1] - src[0])
    bw = big.shape[1]; bc = bw / 2 - 0.5
    mx = (bc + rs * bw * np.cos(th)).astype(np.float32); my = (bc + rs * bw * np.sin(th)).astype(np.float32)
    out = cv2.remap(big, mx, my, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    edge = 0.6 / W0  # 띠 가장자리를 한 화소쯤 부드럽게
    keep = np.clip((r - (dst[0] - edge)) / edge, 0, 1) * np.clip(((dst[1] + edge) - r) / edge, 0, 1)
    out *= keep[..., None]
    out = cv2.resize(out, (W0, W0), interpolation=cv2.INTER_AREA)
    a = np.clip(out[..., 3:4], 1e-6, 1)
    rgb = np.where(out[..., 3:4] > 1e-4, out[..., :3] / a, 0)
    res = np.dstack([np.clip(rgb, 0, 1), np.clip(out[..., 3], 0, 1)])
    Image.fromarray((res * 255 + 0.5).astype(np.uint8), 'RGBA').save(path, 'WEBP', quality=90, method=6)
    return path, os.path.getsize(path)

if __name__ == '__main__':
    for s in sys.argv[1:] or [k for k in SETS if k not in ('engrave', 'najeon')]:
        print(s, thin(s))
