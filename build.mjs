// Builds the Vithu Vada Pav site into dist/ from src/ and src/data/*.json. No dependencies: `node build.mjs`.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync, statSync, existsSync, cpSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const site = JSON.parse(readFileSync(join(SRC, 'data', 'site.json'), 'utf8'));
const menu = JSON.parse(readFileSync(join(SRC, 'data', 'menu.json'), 'utf8'));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const abs = (path) => (site.siteUrl ? `${site.siteUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}` : path);
const mapsUrl = (o) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.mapsQuery)}`;
const digits = (s) => String(s || '').replace(/\D/g, '');

// Dish art: a photo from src/img/dishes/<art>.webp when it exists, otherwise the dish's Marathi name on a yellow
// disc (photos are made a few a day and drop in without any code change)
const webpSize = (file) => {
  const b = readFileSync(file);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};
const artFile = (art) => join(SRC, 'img', 'dishes', `${art}.webp`);
const hasArt = (art) => Boolean(art) && existsSync(artFile(art));
const dishArt = (art, mr, { eager = false } = {}) => {
  if (hasArt(art)) {
    const [w, h] = webpSize(artFile(art));
    return `<div class="dish-art"><img src="img/dishes/${esc(art)}.webp" width="${w}" height="${h}" alt="${esc(menu.arts?.[art] ?? '')}"${eager ? '' : ' loading="lazy"'} decoding="async"></div>`;
  }
  return `<div class="dish-art dish-art-type" aria-hidden="true"><span lang="mr">${esc(mr)}</span></div>`;
};
const usesAiArt = Object.keys(menu.arts ?? {}).some(hasArt);

// The dabeli film (src/video/dabeli.mp4, AI-made, 9 s, no sound). A play badge on the dabeli's disc in "Start with
// these" opens it in a dialog; nothing loads until someone asks to watch it. Without the file there's no button.
// FILM=off leaves it out of a build (e.g. `FILM=off npm run deploy` while the film waits for approval).
const FILM = process.env.FILM !== 'off' && existsSync(join(SRC, 'video', 'dabeli.mp4'));
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13l10.5-6.5z"/></svg>';

// Every orderable item, by id (styled variants included)
const allItems = new Map();
for (const s of menu.sections) {
  for (const st of s.styled?.styles ?? []) allItems.set(st.id, { ...st, section: s.id });
  for (const it of s.items) allItems.set(it.id, { ...it, section: s.id });
}
const addAttrs = (it) => `data-add data-id="${esc(it.id)}" data-name="${esc(it.name)}" data-price="${it.price}"`;

// The wordmark, redrawn in vector for the preview (replace with the owner's original artwork when we have it)
const logo = (decorative) => `<svg class="logo" viewBox="0 0 300 140" ${decorative ? 'aria-hidden="true" focusable="false"' : `role="img" aria-label="${esc(site.name)}"`}>
<path fill="#E8261A" d="M26 70 C40 56 90 44 160 40 C205 37 250 38 286 44 L270 48 L292 52 L262 56 L284 61 L256 64 L278 70 L246 74 C190 86 110 94 46 92 C34 91 24 88 30 84 L50 81 L18 78 L40 74 Z"/>
<g class="logo-word"><path d="M58 62 Q63 80 71 97 Q79 80 86 62"/><path d="M101 68 V97"/><path d="M126 24 V97"/><path d="M156 24 V97 M156 74 Q166 62 177 66 Q184 70 184 80 V97"/><path d="M206 66 V86 Q208 98 219 97 Q231 96 232 85 V66 M232 85 Q234 99 248 97"/><path d="M112 64 H252"/></g>
<circle cx="101" cy="52" r="5.2" fill="#000"/>
<text class="logo-sub" x="146" y="128" text-anchor="middle">VADA PAV</text>
<path fill="#2E8B3A" d="M254 118 C264 128 283 125 290 108 C292 103 297 103 296 109 C293 128 269 136 255 126 Z"/><path d="M291 108 q2 -7 7 -9" fill="none" stroke="#2E8B3A" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const sectionOf = (itemId) => menu.sections.find((sec) => sec.id === allItems.get(itemId)?.section);
const signature = menu.signature.map((s) => {
  const it = allItems.get(s.id);
  if (!it) throw new Error(`signature item "${s.id}" is not on the menu`);
  const mr = s.devanagari ?? sectionOf(s.id)?.devanagari ?? it.name;
  const add = `<button class="btn btn-ink btn-small" type="button" ${addAttrs(it)} aria-label="Add ${esc(it.name)} to your order, ${it.price} rupees">Add to order</button>`;
  const badge = s.id === 'dabeli' ? '<span class="badge">Only at Kondapur</span>' : '';
  const filmHere = FILM && s.id === 'dabeli';
  // The disc is a pointer shortcut; the text button is the one keyboards and screen readers use
  const art = filmHere ? `<div class="film-thumb" data-film>${dishArt(s.art, mr)}<span class="film-badge" aria-hidden="true">${PLAY}</span></div>` : dishArt(s.art, mr);
  const watch = filmHere ? `<button class="film-link" type="button" data-film aria-haspopup="dialog" aria-controls="film">${PLAY}<span><span class="film-label">Watch it being made</span> <span class="film-time">(9 s)</span></span></button>` : '';
  return `<article class="pick">${art}
<div class="pick-body"><p class="pick-name"><span>${esc(it.name)}</span><span class="price"><span class="rs">₹</span>${it.price}</span></p><p class="pick-blurb">${esc(s.blurb)}</p>${badge}${watch}${add}</div></article>`;
}).join('\n');

const dabeli = allItems.get('dabeli');
const film = FILM && dabeli ? `<dialog class="film" id="film" aria-labelledby="film-title">
  <div class="film-inner">
    <div class="sheet-head"><h2 id="film-title">Dabeli, layer by layer</h2><button class="sheet-close" type="button" data-film-close aria-label="Close">×</button></div>
    <div class="film-frame">
      <video muted playsinline preload="none" tabindex="0" width="1280" height="720" data-src="video/dabeli.mp4" data-poster="video/dabeli-poster.webp" aria-label="Film: a dabeli being made, layer by layer. Tap to pause." aria-describedby="film-note"></video>
      <button class="btn btn-ink btn-small film-again" type="button" hidden>Watch again</button>
    </div>
    <p class="film-note" id="film-note">This film is AI-made, to show how a dabeli comes together.</p>
    <div class="film-order"><p class="pick-name"><span>${esc(dabeli.name)}</span><span class="price"><span class="rs">₹</span>${dabeli.price}</span></p><button class="btn btn-ink" type="button" ${addAttrs(dabeli)} aria-label="Add ${esc(dabeli.name)} to your order, ${dabeli.price} rupees">Add to order</button></div>
  </div>
</dialog>` : '';

const chips = menu.sections.map((s) => `<a class="chip" href="#m-${esc(s.id)}">${esc(s.name)}</a>`).join('');

const menuSections = menu.sections.map((s) => {
  const photo = `<div class="section-art">${dishArt(s.art, s.devanagari ?? s.name)}</div>`;
  const styled = s.styled ? `<div class="styled"><p class="styled-name">${esc(s.styled.base)}<span>Pick your style. Tap to add.</span></p>
<ul class="styles">${s.styled.styles.map((st) => `<li><button class="style-btn" type="button" ${addAttrs(st)} aria-label="Add ${esc(st.name)}, ${st.price} rupees"><span>${esc(st.style)}</span><b>${st.price}</b></button></li>`).join('')}</ul></div>` : '';
  const items = s.items.length ? `<ul class="items">${s.items.map((it) => `<li><button class="item-btn" type="button" ${addAttrs(it)} aria-label="Add ${esc(it.name)}${it.detail ? `, ${esc(it.detail)}` : ''}, ${it.price} rupees"><span class="item-name">${esc(it.name)}${it.detail ? `<small>${esc(it.detail)}</small>` : ''}</span><span class="item-price">${it.price}</span><span class="plus" aria-hidden="true">+</span></button></li>`).join('')}</ul>` : '';
  return `<section class="menu-section" id="m-${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">
<div class="section-head"><h3 class="pill" id="h-${esc(s.id)}">${esc(s.name)}</h3>${s.devanagari ? `<span class="dev" lang="mr" aria-hidden="true">${esc(s.devanagari)}</span>` : ''}</div>
${photo}<div class="section-body">${styled}${items}</div></section>`;
}).join('\n');

const outletsHtml = site.outlets.map((o) => `<article class="outlet">
<h3>${esc(o.name)}</h3>
<p class="landmark">${esc(o.landmark)}</p>
<address>${esc(o.street)}, ${esc(o.locality)}, ${esc(o.city)}, ${esc(o.region)} ${esc(o.postalCode)}</address>
${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
<div class="outlet-actions"><a class="btn btn-ink btn-small" href="${esc(mapsUrl(o))}" target="_blank" rel="noopener">Directions</a>${o.phone ? `<a class="btn btn-line btn-small" href="tel:+${digits(o.phone)}">Call</a>` : ''}${o.whatsapp ? `<a class="btn btn-line btn-small" href="https://wa.me/${digits(o.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
<p class="hours">Opening hours: <a href="${esc(mapsUrl(o))}" target="_blank" rel="noopener">see today’s hours on Google Maps</a></p>
</article>`).join('\n');

// FAQ: answer first, built from the same facts as the page (also used in the structured data)
const vp = menu.sections.find((s) => s.id === 'vada-pav').styled.styles;
const priceOf = (id) => allItems.get(id)?.price;
const [ko, hc] = site.outlets;
const faqs = [
  { q: `Where are ${site.name}’s outlets?`, a: `Two outlets in Hyderabad: ${ko.name} (${ko.landmark}) and ${hc.name} (${hc.landmark}).` },
  { q: 'How much is a vada pav?', a: `A Mumbai Vada Pav is ₹${vp[0].price}. ${vp.slice(1).map((v) => `${v.style} is ₹${v.price}`).join(', ')}.` },
  { q: 'Where can I get dabeli?', a: `Only at the ${ko.name} outlet, for ₹${priceOf('dabeli')}. It’s our most requested item.` },
  { q: 'Can I order on WhatsApp?', a: 'Yes. Add items from the menu, pick your outlet and tap “Send order on WhatsApp”. Your order arrives typed out, item by item.' },
  { q: 'Do you take office and party orders?', a: 'Yes. Fill in the office order form with the date and the number of people, and we’ll call you back with a plan and a price.' },
  ...(site.claims.length ? [{ q: 'Do you use palm oil?', a: `No. ${site.claims.join(', ')}.` }] : []),
  ...(site.award?.text ? [{ q: `Is ${site.name} on ${site.award.by}?`, a: `Yes. ${site.award.by} named ${site.name} one of the ${site.award.text}${site.award.year ? ` (${site.award.year})` : ''}.` }] : []),
];
const faqHtml = faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n');

// Structured data: the brand, one FastFoodRestaurant per outlet, the full menu with prices, the FAQ
const id = (frag) => abs(`#${frag}`);
const jsonld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': id('org'), name: site.name, slogan: site.tagline, ...(site.siteUrl && { url: site.siteUrl }),
      ...(site.award?.text && { award: `${site.award.by}: ${site.award.text}${site.award.year ? ` (${site.award.year})` : ''}` }),
      sameAs: Object.values(site.links).filter(Boolean) },
    ...site.outlets.map((o) => ({
      '@type': 'FastFoodRestaurant', '@id': id(o.id), name: `${site.name}, ${o.name}`, parentOrganization: { '@id': id('org') },
      address: { '@type': 'PostalAddress', streetAddress: o.street, addressLocality: `${o.locality}, ${o.city}`, addressRegion: o.region, postalCode: o.postalCode, addressCountry: 'IN' },
      servesCuisine: ['Mumbai street food', 'Maharashtrian', 'Indian'], priceRange: '₹', hasMenu: { '@id': id('menu') },
      image: abs('img/dishes/vada-pav.webp'), ...(o.phone && { telephone: `+${digits(o.phone)}` }), ...(site.siteUrl && { url: site.siteUrl }),
    })),
    { '@type': 'Menu', '@id': id('menu'), name: `${site.name} menu`, inLanguage: 'en-IN',
      hasMenuSection: menu.sections.map((s) => ({ '@type': 'MenuSection', name: s.name,
        hasMenuItem: [...(s.styled?.styles ?? []), ...s.items].map((it) => ({ '@type': 'MenuItem', name: it.name, ...(it.detail && { description: it.detail }),
          offers: { '@type': 'Offer', price: String(it.price), priceCurrency: 'INR' } })) })) },
    { '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ],
};

const links = [['zomato', 'Zomato'], ['swiggy', 'Swiggy'], ['instagram', 'Instagram']].filter(([k]) => site.links[k]);
const footerLinks = links.length
  ? links.map(([k, label]) => `<a href="${esc(site.links[k])}" target="_blank" rel="noopener">${label}</a>`).join('')
  : '<a href="#menu">Menu</a><a href="#office">Office orders</a><a href="#outlets">Outlets</a><a href="#faq">Questions</a>';

const vars = {
  title: `${site.name} | Mumbai Vada Pav in Kondapur & HITEC City`,
  description: 'Mumbai-style vada pav, misal, pav bhaji, chaat and masala tea in Hyderabad. Outlets in Kondapur and HITEC City. Order on WhatsApp or plan an office order.',
  canonical: site.siteUrl ? `<link rel="canonical" href="${esc(site.siteUrl)}">` : '',
  // Link previews (WhatsApp, social) need an absolute image URL: the domain once it exists, the preview address before
  ogImage: site.siteUrl ? abs('img/og-image.jpg') : `${(site.previewUrl || '').replace(/\/?$/, '/')}img/og-image.jpg`,
  name: esc(site.name),
  tagline: esc(site.tagline),
  line: esc(site.line),
  year: String(new Date().getFullYear()),
  previewTag: site.preview ? `<p class="preview-tag" title="${esc(site.previewNote)}">Preview</p>` : '',
  imageNote: usesAiArt ? `Food photos${FILM ? ' and the dabeli film' : ''} are AI-made illustrations.` : '',
  film,
  logo: '',
  award: site.award?.text ? `<p class="award"><strong>${esc(site.award.by)}</strong>${esc(site.award.text)}${site.award.year ? ` <span class="year">(${esc(site.award.year)})</span>` : ''}</p>` : '',
  claims: site.claims.map((c) => `<li>${esc(c)}</li>`).join(''),
  signature, chips, menuSections, outlets: outletsHtml, faq: faqHtml,
  outletOptions: site.outlets.map((o) => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join(''),
  outletRadios: site.outlets.map((o) => `<label><input type="radio" name="outlet" value="${esc(o.id)}"><span>${esc(o.name)}</span></label>`).join(''),
  footerOutlets: site.outlets.map((o) => `<p><strong>${esc(o.name)}</strong>${esc(o.landmark)}</p>`).join(''),
  footerLinks,
  fssai: site.fssai ? `. FSSAI licence no. ${esc(site.fssai)}` : '',
  jsonld: JSON.stringify(jsonld).replace(/</g, '\\u003c'),
  siteData: JSON.stringify({ name: site.name, outlets: site.outlets.map(({ id: oid, name, whatsapp }) => ({ id: oid, name, whatsapp })) }).replace(/</g, '\\u003c'),
};

let html = readFileSync(join(SRC, 'index.html'), 'utf8');
// The header logo is decorative (its link carries the name); the footer one is labelled
html = html.replace('<a class="brand" href="#top" aria-label="{{name}}, back to top">{{logo}}</a>', `<a class="brand" href="#top" aria-label="{{name}}, back to top">${logo(true)}</a>`);
html = html.replace('<div class="footer-logo">{{logo}}</div>', `<div class="footer-logo">${logo(false)}</div>`);
html = html.replace(/\{\{(\w+)\}\}/g, (m, k) => {
  if (!(k in vars)) throw new Error(`index.html uses {{${k}}} but build.mjs has no value for it`);
  return vars[k];
});

// Write dist/
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'fonts'), { recursive: true });
// A preview must not be indexed: noindex on the page and a closed robots.txt until the owner approves the launch
if (site.preview) html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">');
writeFileSync(join(DIST, 'index.html'), html);
for (const f of ['styles.css', 'app.js', 'motion.js']) copyFileSync(join(SRC, f), join(DIST, f));
cpSync(join(SRC, 'img'), join(DIST, 'img'), { recursive: true });
if (FILM) cpSync(join(SRC, 'video'), join(DIST, 'video'), { recursive: true });
const FONTS = [
  ['rozha-one', 'rozha-one-latin-400-normal.woff2'], ['rozha-one', 'rozha-one-devanagari-400-normal.woff2'],
  ['mukta', 'mukta-latin-400-normal.woff2'], ['mukta', 'mukta-latin-600-normal.woff2'], ['mukta', 'mukta-latin-700-normal.woff2'],
  ['mukta', 'mukta-latin-800-normal.woff2'],
];
for (const [pkg, f] of FONTS) copyFileSync(join(ROOT, 'node_modules', '@fontsource', pkg, 'files', f), join(DIST, 'fonts', f));
mkdirSync(join(DIST, 'vendor'), { recursive: true });
for (const f of ['gsap/dist/gsap.min.js', 'gsap/dist/ScrollTrigger.min.js', 'lenis/dist/lenis.min.js']) {
  copyFileSync(join(ROOT, 'node_modules', f), join(DIST, 'vendor', basename(f)));
}
writeFileSync(join(DIST, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#FFB400"/><path fill="#E8261A" d="M6 34 C14 24 36 20 58 22 L52 27 L60 31 L50 34 L58 39 C40 46 20 47 8 44 Z"/><path d="M18 22 Q23 36 29 46 Q35 36 40 22" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`);
writeFileSync(join(DIST, 'robots.txt'), site.preview ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n${site.siteUrl ? `Sitemap: ${abs('sitemap.xml')}\n` : ''}`);
if (site.siteUrl) writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(site.siteUrl)}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>\n`);
// Cloudflare Pages caching rules
writeFileSync(join(DIST, '_headers'), '/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/img/*\n  Cache-Control: public, max-age=2592000\n/video/*\n  Cache-Control: public, max-age=2592000\n/*.html\n  Cache-Control: public, max-age=0, must-revalidate\n');

// The sales presentation for the owner, served at /pitch/ with noindex (Anoj's yes, 29 Nov 2026). Its source is
// the copy in the client folder (../pitch/, outside this repo); without it nothing is published here. Stop
// publishing it once the sale is done.
const PITCH = join(ROOT, '..', 'pitch');
if (existsSync(join(PITCH, 'vithu-online.html'))) {
  const out = join(DIST, 'pitch');
  mkdirSync(out, { recursive: true });
  const page = readFileSync(join(PITCH, 'vithu-online.html'), 'utf8');
  writeFileSync(join(out, 'index.html'), '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    + '<meta name="robots" content="noindex, nofollow">\n<link rel="icon" href="../favicon.svg" type="image/svg+xml">\n'
    + '<style>body{margin:0}img{max-width:100%}</style>\n' + page);
  cpSync(join(PITCH, 'shots'), join(out, 'shots'), { recursive: true });
}

// Reference pages for Anoj's approval, each served at /<folder>/ with the motion libraries and fonts it uses.
// Rejected references move to archive/ and are no longer built.
for (const ref of []) {
  const from = join(ROOT, ref);
  if (!existsSync(from)) continue;
  const out = join(DIST, ref);
  cpSync(from, out, { recursive: true });
  mkdirSync(join(out, 'vendor'), { recursive: true });
  mkdirSync(join(out, 'fonts'), { recursive: true });
  for (const f of ['gsap/dist/gsap.min.js', 'gsap/dist/ScrollTrigger.min.js', 'lenis/dist/lenis.min.js']) {
    copyFileSync(join(ROOT, 'node_modules', f), join(out, 'vendor', basename(f)));
  }
  for (const f of ['rozha-one-latin-400-normal.woff2', 'rozha-one-devanagari-400-normal.woff2']) {
    copyFileSync(join(ROOT, 'node_modules', '@fontsource', 'rozha-one', 'files', f), join(out, 'fonts', f));
  }
  for (const f of ['latin-400', 'latin-600', 'latin-700', 'devanagari-400', 'devanagari-600']) {
    copyFileSync(join(ROOT, 'node_modules', '@fontsource', 'mukta', 'files', `mukta-${f}-normal.woff2`), join(out, 'fonts', `mukta-${f}-normal.woff2`));
  }
}

// Report
const size = (p) => statSync(p).size;
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(DIST);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`Built ${files.length} files into dist/ (${kb(files.reduce((a, f) => a + size(f), 0))} total)`);
console.log(`  index.html ${kb(size(join(DIST, 'index.html')))} · styles.css ${kb(size(join(DIST, 'styles.css')))} · app.js ${kb(size(join(DIST, 'app.js')))} · fonts ${kb(walk(join(DIST, 'fonts')).reduce((a, f) => a + size(f), 0))}`);
console.log(`  ${allItems.size} menu items · ${menu.sections.length} sections · ${site.outlets.length} outlets · preview ribbon ${site.preview ? 'on' : 'off'}`);
const todo = [
  !site.siteUrl && 'siteUrl (domain)', ...site.outlets.flatMap((o) => [!o.phone && `${o.name} phone`, !o.whatsapp && `${o.name} WhatsApp`]),
  !site.fssai && 'FSSAI number', !site.award?.year && 'award year', ...menu.sections.flatMap((s) => s.items.filter((i) => i.check).map((i) => `check "${i.name}"`)),
].filter(Boolean);
if (todo.length) console.log(`  still to fill in: ${todo.join(', ')}`);
