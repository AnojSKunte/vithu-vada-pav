import sys, json
from PIL import Image
S, SITE = sys.argv[1], sys.argv[2]
meta = json.load(open(f'{S}/proto-img/layers.json'))['layers']
TOP_DY = 505
base = Image.open(f'{S}/proto-img/layer-base.webp'); top = Image.open(f'{S}/proto-img/layer-top.webp')
# assembled, transparent, in source coordinates then cropped to its box
canvas = Image.new('RGBA', (1024, 1280), (0, 0, 0, 0))
canvas.alpha_composite(base, (meta['base']['x'], meta['base']['y']))
canvas.alpha_composite(top, (meta['top']['x'], meta['top']['y'] + TOP_DY))
bb = canvas.getbbox(); print('assembled box', bb)
asm = canvas.crop(bb); asm.save(f'{SITE}/proto/img/assembled.webp', 'WEBP', quality=88, method=6)
# compare "after": assembled on black, square with room around it
side = 900; sq = Image.new('RGB', (side, side), (0, 0, 0))
scale = 640 / asm.width; a2 = asm.resize((640, round(asm.height * scale)), Image.LANCZOS)
sq.paste(a2, ((side - a2.width) // 2, (side - a2.height) // 2 + 20), a2)
sq.save(f'{SITE}/proto/img/compare-after.webp', 'WEBP', quality=84, method=6)
# compare "before": today's photo (cut from the menu card), cover-cropped to the same square
b = Image.open(f'{SITE}/src/img/vada-pav.webp').convert('RGB'); print('before source', b.size)
s = max(side / b.width, side / b.height); b2 = b.resize((round(b.width * s), round(b.height * s)), Image.LANCZOS)
l = (b2.width - side) // 2; t = (b2.height - side) // 2
b2.crop((l, t, l + side, t + side)).save(f'{SITE}/proto/img/compare-before.webp', 'WEBP', quality=84, method=6)
meta['assembled'] = {'x': bb[0], 'y': bb[1], 'w': asm.width, 'h': asm.height, 'topDy': TOP_DY}
json.dump(meta, open(f'{SITE}/proto/img/layers.json', 'w'), indent=1)
print(json.dumps(meta))
