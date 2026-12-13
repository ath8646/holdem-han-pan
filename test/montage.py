import sys
from PIL import Image
out, scale, files = sys.argv[1], float(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f) for f in files]
ims = [im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS) for im in ims]
W = sum(im.width for im in ims) + 8 * (len(ims) - 1); H = max(im.height for im in ims)
m = Image.new('RGB', (W, H), (40, 40, 40)); x = 0
for im in ims: m.paste(im, (x, 0)); x += im.width + 8
m.save(out, quality=80)
print(out, m.size)
