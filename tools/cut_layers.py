# Cut the floating layers out of a black-background photo into WebP files with transparency.
import sys, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
src, outdir = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.int16)
mx = a.max(axis=2)
fg = mx > 24
# seam between the two stacked vadas in rows 442-758: the narrowest row between 560 and 680
w = fg.sum(axis=1)
seam = 560 + int(np.argmin(w[560:680]))
print('vada seam row', seam, 'width', int(w[seam]))
boxes = {  # x0, y0, x1, y1 (inclusive-exclusive), from the probe
  'top':   (250, 162, 752, 404),
  'vada':  (338, 436, 665, seam + 1),
  'face':  (315, 774, 684, 846),
  'base':  (244, 846, 750, 1121),
  'dust':  (209, 1124, 921, 1205),
}
def alpha_for(crop_rgb, thresh=24):
    arr = np.asarray(crop_rgb).astype(np.int16)
    m = (arr.max(axis=2) > thresh).astype(np.uint8) * 255
    mimg = Image.fromarray(m, 'L')
    # fill holes: flood the outside from the corners, everything not reached is the object
    pad = Image.new('L', (mimg.width + 2, mimg.height + 2), 0); pad.paste(mimg, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    p = np.asarray(pad)[1:-1, 1:-1]
    solid = np.where(p == 128, 0, 255).astype(np.uint8)
    simg = Image.fromarray(solid, 'L').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.9))
    # soften the very dark rim so it fades rather than ends in a hard edge
    lum = arr.max(axis=2)
    ramp = np.clip((lum - 10) / 40.0, 0, 1)
    al = np.asarray(simg).astype(np.float32) / 255.0
    edge = al < 0.999
    al = np.where(edge, al * ramp, al)
    return Image.fromarray((al * 255).astype(np.uint8), 'L')
meta = {'source': [im.width, im.height], 'layers': {}}
for name, (x0, y0, x1, y1) in boxes.items():
    crop = im.crop((x0, y0, x1, y1))
    al = alpha_for(crop, 30 if name == 'dust' else 24)
    rgba = crop.copy(); rgba.putalpha(al)
    bb = al.point(lambda v: 255 if v > 8 else 0).getbbox()
    rgba = rgba.crop(bb)
    gx0, gy0 = x0 + bb[0], y0 + bb[1]
    rgba.save(f'{outdir}/layer-{name}.webp', 'WEBP', quality=88, method=6)
    meta['layers'][name] = {'x': gx0, 'y': gy0, 'w': rgba.width, 'h': rgba.height}
    print(name, meta['layers'][name])
json.dump(meta, open(f'{outdir}/layers.json', 'w'), indent=1)
# preview: the assembled vada pav = base + top bun moved down onto the vada
L = meta['layers']
def composite(top_dy, out):
    canvas = Image.new('RGBA', (1024, 1280), (0, 0, 0, 255))
    base = Image.open(f'{outdir}/layer-base.webp'); top = Image.open(f'{outdir}/layer-top.webp')
    canvas.alpha_composite(base, (L['base']['x'], L['base']['y']))
    canvas.alpha_composite(top, (L['top']['x'], L['top']['y'] + top_dy))
    canvas.convert('RGB').crop((200, 560, 800, 1160)).save(out)
for dy in (450, 470, 490):
    composite(dy, f'{outdir}/assembled-try-{dy}.png')
