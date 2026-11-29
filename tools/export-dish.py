"""Turn a checked dish photo into the site's dish image: cut out, trim, 900 px wide, WebP with transparency.

usage: python tools/export-dish.py <photo.png> <art>          ->  src/img/dishes/<art>.webp
       python tools/export-dish.py <cutout.png> <art> --cut   (the input is already a cut-out)
       ... --min-aspect 1.2   pad the sides so width/height is at least 1.2: a tall item (a glass of tea) then
                              sits inside its disc, since the page sets every dish image to the disc's width

Uses tools/cutout.py (BiRefNet-lite on the CPU). Check the photo by eye BEFORE exporting: it must look like the
shop's dish, and any chilli has ONE stem and a pointed tip. Then rebuild (npm run build); the page swaps the
name-on-a-disc placeholder for the photo by itself.
"""
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WIDTH, QUALITY = 900, 84


def main():
    argv = sys.argv[1:]
    args = [a for i, a in enumerate(argv) if not a.startswith("--") and not (i > 0 and argv[i - 1] == "--min-aspect")]
    min_aspect = float(argv[argv.index("--min-aspect") + 1]) if "--min-aspect" in argv else 0
    if len(args) != 2:
        print(__doc__)
        sys.exit(2)
    src, art = args
    if "--cut" in sys.argv:
        cut = src
    else:
        cut = os.path.join(tempfile.gettempdir(), f"{art}-cut.png")
        subprocess.run([sys.executable, os.path.join(HERE, "cutout.py"), src, cut], check=True)
    im = Image.open(cut).convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if box:
        im = im.crop(box)
    if min_aspect and im.width < im.height * min_aspect:
        padded = Image.new("RGBA", (round(im.height * min_aspect), im.height), (0, 0, 0, 0))
        padded.paste(im, ((padded.width - im.width) // 2, 0))
        im = padded
    if im.width > WIDTH:
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    out = os.path.join(ROOT, "src", "img", "dishes", f"{art}.webp")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, "WEBP", quality=QUALITY, method=6)
    print(f"{out}: {im.width}x{im.height}, {os.path.getsize(out) // 1024} KB")


if __name__ == "__main__":
    main()
