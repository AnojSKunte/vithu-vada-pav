# Vithu Vada Pav website

The website for Vithu Vada Pav, Mumbai street food in Hyderabad (Kondapur and HITEC City).

No framework and no server: plain HTML, CSS and JavaScript, built by a small Node script.

**Status: preview, not launched.** Every page carries `noindex` until the owner approves the launch.
Live preview: https://anojskunte.github.io/vithu-vada-pav/

## What's on the page
1. **The first screen introduces the shop.** On Vithu yellow, a vada pav forms as you scroll:
   - the pav with both chutneys;
   - the vada landing on the chutney;
   - the top pav pressing it shut.

   It ends on the shop's tagline, "All the way from Mumbai".
2. **Proof:** the Zomato award and the card's claims, on a black strip.
3. **Our story:** what the shop brings to Hyderabad and its two outlets. When the map comes into view, a red marker
   travels from Mumbai and lays the dotted route behind it; the Kondapur and HITEC City pins pop in as it arrives.
   It plays in time (about 2.5 s), not with the scroll, so a fast scroll still shows the motion.
4. **The menu:** four picks, then the full black board, with a WhatsApp order cart. Its send step can later be
   swapped for the shop's own order screen.
5. **Office orders, outlets, questions, footer.**

Without motion (the visitor's reduced-motion setting, or no JS) the page shows the finished vada pav as a still image
and the three steps as a list.

## Edit, build, preview
```powershell
npm install        # once: fonts (OFL) and the motion libraries
npm run dev        # builds dist/ and serves it at http://localhost:4321
npm run build      # build only
npm run deploy     # build and publish to GitHub Pages (gh-pages branch); only with Anoj's yes
                   # also publishes the owner presentation at /pitch/ (noindex) from ../pitch/, when that folder exists
```
- **Prices, items, sections, dish photos:** `src/data/menu.json`
- **Outlets, phones, WhatsApp numbers, claims, award, links, FSSAI, domain, the preview flag:** `src/data/site.json`
  (an empty value hides that piece)
- **Layout and words:** `src/index.html`
- **Look:** `src/styles.css`
- **Cart and forms:** `src/app.js`
- **The scroll moment:** `src/motion.js`

## Dish photos
- Each dish's `"art"` in `menu.json` names a photo, `src/img/dishes/<art>.webp`. Until that file exists, the page
  shows the dish's Marathi name on a yellow disc. A photo appears as soon as the file is added and the site is
  rebuilt.
- **Making them (₹0):** `node tools/make-dishes.mjs` generates the dishes in `assets-src/ai/dishes.json` with
  Z-Image-Turbo (Apache-2.0), through its free Hugging Face demo, using the user's own token. That token is read from
  a file outside the repo; the free allowance is about 10 images a day.
- **Check every image by eye:**
  - it must look like the shop's real dish (`assets-src/menu-card-crops/` has their own photos);
  - a chilli has ONE stem and a pointed tip, and AI often draws a stem at both ends.
- **Cut out** with `tools/cutout.py` (BiRefNet-lite, MIT, on the CPU), then save 900 px wide as WebP.
- The scroll moment's parts come from one complete vada pav: FLUX.2 klein pulled it apart, and BiRefNet cut it out.
  The lying chilli was replaced with an anatomically correct one from another photo (`assets-src/ai/SOURCE.md`).

## Before it goes live (owner to confirm)
- [ ] WhatsApp and phone number for each outlet (the order cart opens WhatsApp only when a number is set)
- [ ] Timings, FSSAI licence number(s), the Zomato award year, Zomato, Swiggy and Instagram links
- [ ] The card's claims: no palm oil, no preservatives, no tasting powder
- [ ] Prices and GST; the items marked `"check": true` in menu.json
- [ ] Every AI-made food photo, one by one, or real photos instead. Until real photos replace them, the footer
      says "Food images are representative".
- [ ] The story text (shops, Sri Ram Nagar Colony), and the original logo file (the current one is a vector redraw)
- [ ] Domain: set `siteUrl`, set `"preview": false`, then the launch checklist (Search Console, Bing, both Google
      Business Profiles linking to the site)

## Checks (2026-11-28)
- Headless Chrome at 1440 × 900, 1280 × 720, 390 × 844 and 360 × 640, at many scroll positions, and with reduced
  motion. No script errors.
- A scripted order test:
  - add from the picks, the board and a style: 4 items, ₹430;
  - open the order, send without a shop (asks for one), then to Kondapur (the message lists every line);
  - − lowers the total to ₹270;
  - the office form checks its fields and builds its message.
- **Not done:** Lighthouse. Run PageSpeed Insights on the live link.

## Licences
- **Fonts:** Rozha One (Indian Type Foundry), Mukta (Ek Type): both OFL-1.1, via @fontsource.
- **Motion:** GSAP and ScrollTrigger (GreenSock's standard no-charge licence), Lenis (MIT).
- **Food photos:** AI-made samples. Z-Image-Turbo and FLUX.2 klein 4B are both Apache-2.0, so the outputs may be used
  commercially; BiRefNet is MIT. Each photo waits for the owner's approval. The shop's own menu-card photos stay in
  `assets-src/menu-card-crops/` as references; the site no longer uses them.
- **Logo:** an interim vector redraw of the shop's logo; to be replaced with the owner's artwork.
- **This code:** all rights reserved. It is public only so the preview can be hosted on GitHub Pages.
