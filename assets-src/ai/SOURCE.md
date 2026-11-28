# AI-made images: where each one came from

These are **representative images made by an AI model**, not photos of Vithu Vada Pav's food. Before the site goes live the owner approves each one, and the site says "Images are representative" until real photos replace them.

- Model: **FLUX.1-schnell** (Black Forest Labs, Apache-2.0: outputs may be used commercially), through its public Hugging Face demo (black-forest-labs/FLUX.1-schnell), no account, 27 Nov 2026. That demo allows only a few images a day without an account.
- Settings: 4 steps; the size and seed per image are below. `tools/gen-hf.mjs` makes them again from a jobs file.

## Reference 1 (rejected 2026-11-28: all black; layers cut from one photo)

### exploded-a.webp
- used: cut into the four layers of the scroll moment (proto/img/layer-*.webp, assembled.webp, compare-after.webp)
- size 1024x1280, seed 33
- prompt: Professional food advertising photograph of a Mumbai vada pav deconstructed into layers floating in mid-air, stacked vertically and perfectly centered with clear empty space between each layer, side view: at the top the dome-shaped top half of a soft golden laadi pav bun; in the middle one round crispy golden batata vada (deep-fried potato fritter in chickpea-flour batter); at the bottom the bottom half of the bun spread with bright green coriander chutney and sprinkled with red dry garlic chutney powder; a fried green chilli floating beside the vada. Isolated on a seamless pure black background, warm golden key light, soft rim light, crisp focus, high-end advertising, no text

### hero-a.webp
- not used (the vada looks like plain mashed potato)
- size 1024x1024, seed 21
- prompt: Professional food advertising photograph of a single Mumbai vada pav, three-quarter side view, centered. A soft golden-brown laadi pav bun split open, holding one round crispy golden batata vada (spiced mashed potato ball coated in chickpea-flour batter and deep fried), a smear of bright green coriander chutney and a sprinkle of coarse red dry garlic chutney powder on the bun, one fried green chilli with salt crystals leaning against it. Isolated on a seamless pure black background, single warm key light from the left, soft golden rim light, crisp focus, rich crunchy texture, appetizing, high-end menu photography, no text, no plate, no props

### misal-a.webp
- not used (looks like chana, not misal: no farsan, wrong beans)
- size 1024x1024, seed 5
- prompt: Professional food photograph of Maharashtrian misal pav seen from 45 degrees: a dark round bowl of spicy red sprouted moth bean curry with a glossy red oil layer, topped with crunchy yellow farsan sev, chopped onion, fresh coriander and a lemon wedge, two soft laadi pav buns beside it. Isolated on a seamless pure black background, warm side light, crisp focus, appetizing, high-end menu photography, no text

### The layers
`tools/cut_layers.py assets-src/ai/exploded-a.webp <out>` cuts the floating layers out (the background is pure black, so a brightness mask plus hole filling is enough), and `tools/proto_assets.py` builds the assembled still and the before/after pair. The positions are in `proto/img/layers.json`.

## Reference 2 (2026-11-28): `ref2/`
Made with Anoj's free Hugging Face account (his own read token, kept outside the repo), so the demos' larger free
allowance applied. The free GPU allowance is a few minutes a day.

### ref2/hero2-z-7.webp: the complete vada pav (menu photo `ref2/img/dish-vada-pav.webp`)
- Model: **Z-Image-Turbo** (Tongyi-MAI, Apache-2.0), demo Space Tongyi-MAI/Z-Image-Turbo; 1536 x 1536, 8 steps,
  shift 3, seed 7. The original PNG stays on the laptop (git-ignored); this WebP is a q95 copy.
- prompt: Professional advertising food photograph of one Mumbai vada pav. A soft, square laadi pav bread roll with a glossy golden-brown top, pale floury sides and a fluffy white crumb, slit horizontally and holding one batata vada: a round, slightly flattened potato fritter dipped in gram-flour batter and deep-fried, its shell smooth and bubbly golden-yellow with crisp, frilly darker edges (not breadcrumbs), a little yellow spiced potato showing through one crack, bulging out of the bun at the front. Bright green coriander chutney is spread on the cut bread and coarse red dry garlic chutney powder is sprinkled on it. One fried green chilli with blistered, wrinkled skin and a few salt crystals rests beside the bun. Three-quarter front view from slightly above, the whole vada pav centred with generous empty margins, isolated on a plain light grey seamless studio background, soft warm key light from the upper left, gentle fill, crisp focus everywhere, appetizing, realistic textures, no plate, no props, no text.

### ref2/exploded-klein-7.webp: the same vada pav pulled apart (the scroll moment's parts)
- Model: **FLUX.2 klein 4B** (Black Forest Labs, Apache-2.0), demo Space black-forest-labs/FLUX.2-klein-4B, given
  hero2-z-7 as the reference image; 768 x 1024 (the demo's maximum), distilled 4 steps, guidance 1, seed 7.
- prompt: Pull this vada pav apart into its layers, like an exploded product view: the parts float in mid-air in one vertical stack with clear empty gaps between them and nothing overlapping. At the top, the top half of the bread roll, whole and domed. Below it, the batata vada, whole and round. Below that, the bottom half of the bread roll, cut side up, with the green coriander chutney and red dry garlic chutney on its cut face. The fried green chilli floats to the right of the vada. Keep exactly the same bread, vada, chutneys, chilli, colours, lighting and camera angle, on the same plain light grey background. Photorealistic.

### Cut-outs
`python tools/cutout.py assets-src/ai/ref2/exploded-klein-7.webp <dir> --parts 4 --erode 3` (BiRefNet-lite, MIT,
on the CPU), then by hand: the vada's top dip filled with batter texture from just below it. The assembled
still (`ref2/img/assembled.webp`) is composed from the same parts at the animation's end positions.

### What to redo with tomorrow's allowance
- The parts at a higher resolution (Z-Image exploded view, 1296 x 1728), so phones with sharp screens get crisp edges.
- The other dishes (misal pav, pav bhaji, bhajiya pav, dabeli, ...) in the same style, each checked against the
  shop's own photos.

## The full site (2026-11-28)
- **The scroll moment's base:** the lying chilli in `exploded-klein-7` had a stem at both ends (Anoj spotted the same
  flaw in the first menu photo). It was covered by an anatomically correct chilli cut from `ref2/hero2-z-58.webp`:
  scaled 0.68 and turned 3 degrees, with the old chilli erased wherever it showed against the background. The loose
  floating chilli (a plumper variety) was dropped; one fried chilli matches the shop's own serving.
- **The menu photo** (`src/img/dishes/vada-pav.webp`) is now `ref2/hero2-z-58.webp`. Its two chillies each have one stem
  and a pointed tip; the one behind is softly out of focus. Seed 58 of the same prompt as hero2-z-7.
- **Hand-carving a tip** onto the two-stemmed chilli was tried and dropped: the result looked sliced. Prefer a seed
  that came out right, or regenerate.
- **The other dishes:** prompts in `dishes.json`, written from the shop's own menu-card photos.
