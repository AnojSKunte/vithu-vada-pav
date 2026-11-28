# Vithu Vada Pav website

The website for Vithu Vada Pav, Mumbai street food in Hyderabad (Kondapur and HITEC City).

No framework and no server: plain HTML, CSS and JavaScript, built by a small Node script.

**Status: preview, not launched.** Every page carries `noindex` until the owner approves the launch.
Live preview: https://anojskunte.github.io/vithu-vada-pav/

| Path | What it is |
|---|---|
| `/` | The first full preview (2026-11-27): menu with a WhatsApp order cart, office orders, both outlets. |
| `/ref2/` | **Reference 2, for approval** (2026-11-28): the new look. On Vithu yellow, a vada pav forms as you scroll, and one menu item shows the new photo style. |

## Edit, build, preview
```powershell
npm install        # once: fonts (OFL) and the motion libraries
npm run dev        # builds dist/ and serves it at http://localhost:4321
npm run build      # build only
```
- **Prices, items, sections:** `src/data/menu.json`
- **Outlets, phones, WhatsApp numbers, claims, award, links, FSSAI, domain, the preview flag:** `src/data/site.json`
  (an empty value hides that piece)
- **Layout and words:** `src/index.html` · **look:** `src/styles.css` · **cart and forms:** `src/app.js`
- **Reference pages:** one folder each (`ref2/`), listed in `build.mjs`. Rejected references move to `archive/` and
  are not published (`archive/ref1/`: an all-black version, and layers cut from one photo).

**Publish:** `npm run deploy` builds the site and pushes `dist/` to the `gh-pages` branch, which GitHub Pages
serves (only with Anoj's yes). The source lives on `main`.

## How reference 2's vada pav was made
1. **One complete vada pav:** a photo generated with Z-Image-Turbo (Apache-2.0). Its free Hugging Face demo was used.
2. **Pulled apart:** FLUX.2 klein 4B (Apache-2.0) made an exploded view of that vada pav, with each part whole and
   the light kept the same.
3. **Cut out:** `tools/cutout.py` runs BiRefNet-lite (MIT) on this computer and splits the parts:
   - the top pav;
   - the vada;
   - the bottom pav with its chutneys;
   - a fried chilli.

   The vada's top was retouched to remove a dip.
4. **Assembled on scroll:** GSAP ScrollTrigger scrubs one pinned timeline, and Lenis smooths the scroll. Each part moves by
   offsets measured on the source photo. Contact shadows tighten as a part lands, and a small squash follows.

Sources, prompts and settings: `assets-src/ai/SOURCE.md`. Tools: `tools/gradio-call.mjs` (calls a Hugging Face
demo with the user's own token, read from a file outside the repo) and `tools/cutout.py`.

## Before it goes live (owner to confirm)
- [ ] WhatsApp and phone number for each outlet (the order cart opens WhatsApp only when a number is set)
- [ ] Timings, FSSAI licence number(s), the Zomato award year, Zomato, Swiggy and Instagram links
- [ ] The card's claims: no palm oil, no preservatives, no tasting powder
- [ ] Prices and GST; the items marked `"check": true` in menu.json
- [ ] Every AI-made food photo, one by one, or real photos instead. Until real photos replace them, the site says
      "Images are representative".
- [ ] The original logo file (the current one is a vector redraw)
- [ ] Domain: set `siteUrl`, set `"preview": false`, then the launch checklist (Search Console, Bing, both Google
      Business Profiles linking to the site)

## Checks
- 2026-11-28, reference 2: headless Chrome at 1440 × 900, 1280 × 720, 390 × 844 and 360 × 640, at many scroll
  positions. Also with reduced motion (a still photo and the steps as a list). No script errors.
- 2026-11-27, first preview: order cart and office form tested with scripts; all local file references resolve;
  the structured data parses. Lighthouse not run yet.

## Licences
- **Fonts:** Rozha One (Indian Type Foundry), Yatra One (Catherine Leigh Schmidt), Mukta (Ek Type): all OFL-1.1,
  via @fontsource.
- **Motion:** GSAP and ScrollTrigger (GreenSock's standard no-charge licence), Lenis (MIT).
- **Food photos:**
  - `/` uses crops of the shop's own menu card, with the owner's permission.
  - `/ref2/` uses AI-made samples (models and licences above).
- **Logo:** an interim vector redraw of the shop's logo; to be replaced with the owner's artwork.
- **This code:** all rights reserved. It is public only so the preview can be hosted on GitHub Pages.
