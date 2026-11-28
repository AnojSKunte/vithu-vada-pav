// Vithu Vada Pav, reference 2.
// Every part is a complete cut-out of one vada pav (AI photo, pulled apart, cut out with BiRefNet). Scrolling
// assembles them: the vada lands on the chutney, the top pav closes it, the fried chilli settles beside it.
// GSAP ScrollTrigger scrubs one pinned timeline; Lenis smooths the scroll and ScrollTrigger reads it.
// Without motion (or without JS) the page shows the finished still and the steps as a list.
(() => {
  const root = document.documentElement;

  // Menu item: the style sets the price; "Add to order" turns into a quantity stepper
  const dish = document.querySelector('.dish');
  if (dish) {
    const price = dish.querySelector('[data-price]');
    const add = dish.querySelector('[data-add]');
    const qty = dish.querySelector('.qty');
    const out = dish.querySelector('[data-qty]');
    const plus = dish.querySelector('[data-plus]');
    let n = 0;
    const render = () => { add.hidden = n > 0; qty.hidden = n === 0; out.textContent = String(n); };
    dish.addEventListener('change', (e) => { if (e.target.name === 'vp') price.textContent = e.target.value; });
    add.addEventListener('click', () => { n = 1; render(); plus.focus(); });
    plus.addEventListener('click', () => { n += 1; render(); });
    dish.querySelector('[data-minus]').addEventListener('click', () => { n = Math.max(0, n - 1); render(); if (!n) add.focus(); });
  }

  if (!root.classList.contains('motion-ok')) return;
  const { gsap, ScrollTrigger, Lenis } = window;
  if (!gsap || !ScrollTrigger) { root.classList.remove('motion-ok'); return; }
  gsap.registerPlugin(ScrollTrigger);

  // Smooth scrolling (touch stays native); ScrollTrigger updates from Lenis
  if (Lenis) {
    const lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    for (const a of document.querySelectorAll('a[href^="#"]')) {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        const target = id === '#top' ? 0 : document.querySelector(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: id === '#top' ? 0 : -64 });
      });
    }
  }

  const $ = (s) => document.querySelector(s);
  const stack = $('.stack');
  const base = $('.part--base');
  const vada = $('.part--vada');
  const top = $('.part--top');
  const chilli = $('.part--chilli');
  const lift = (p) => p.querySelector('.lift');
  const steps = gsap.utils.toArray('.step');
  const wide = innerWidth >= 900;

  // While the parts float apart they bob gently, each at its own pace; the bobbing settles once the
  // scroll starts assembling them and comes back at the top
  const bob = gsap.utils.toArray('.part img').map((img, i) =>
    gsap.to(img, { y: i % 2 ? 6 : -6, duration: 2.2 + i * 0.35, ease: 'sine.inOut', repeat: -1, yoyo: true }));
  let bobbing = true;
  const setBob = (on) => {
    if (on === bobbing) return;
    bobbing = on;
    for (const t of bob) on ? t.restart() : t.pause();
    if (!on) gsap.to('.part img', { y: 0, duration: 0.4, ease: 'power1.out', overwrite: false });
  };

  // A fine pointer moves the parts by depth (near parts more), only while they float apart
  if (matchMedia('(pointer: fine)').matches) {
    const depth = [[base, 5], [vada, 9], [top, 13], [chilli, 17]];
    const movers = depth.map(([p, d]) => ({ d, x: gsap.quickTo(lift(p), 'x', { duration: 0.8, ease: 'power3' }), y: gsap.quickTo(lift(p), 'y', { duration: 0.8, ease: 'power3' }) }));
    const word = { x: gsap.quickTo('.forming__word', 'x', { duration: 1.2, ease: 'power3' }) };
    $('.forming').addEventListener('pointermove', (e) => {
      const k = bobbing ? 1 : 0;
      const nx = (e.clientX / innerWidth - 0.5) * 2;
      const ny = (e.clientY / innerHeight - 0.5) * 2;
      for (const m of movers) { m.x(nx * m.d * k); m.y(ny * m.d * 0.6 * k); }
      word.x(-nx * 10 * k);
    });
  }

  // Starting state: the parts apart, as photographed; the contact shadows wait for their part to land
  gsap.set([...steps, '.outro'], { autoAlpha: 0, y: 24 });
  gsap.set(['.shade--vada', '.shade--top'], { autoAlpha: 0, scale: 1.6 });
  gsap.set('.shade--ground', { autoAlpha: 0.7, scaleX: 1.12 });
  gsap.set('.steam', { autoAlpha: 0 });

  // Offsets are in each part's own size, measured on the source photo (768 x 1024):
  // vada +95 px (258 tall), top pav +195 px (204 tall), chilli centre (-444, +360) px (116 x 279), turned 58 degrees
  const LAND = { vada: 36.82, top: 95.59, chilliX: -382.76, chilliY: 129.21, chilliR: -58 };
  const squash = (el, sy, sx, at) => tl
    .to(el, { scaleY: sy, scaleX: sx, duration: 0.12, ease: 'power2.out' }, at)
    .to(el, { scaleY: 1, scaleX: 1, duration: 0.3, ease: 'back.out(3)' }, at + 0.12);

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut', duration: 1 },
    scrollTrigger: {
      trigger: '.forming',
      start: 'top top',
      end: '+=280%',
      scrub: 0.8,
      pin: true,
      anticipatePin: 1,
      onUpdate: (self) => setBob(self.progress < 0.025),
    },
  });

  tl.to('.forming__word', { xPercent: -22, ease: 'none', duration: 10 }, 0)
    .to('.progress i', { scaleX: 1, ease: 'none', duration: 10 }, 0)
    .to('.intro', { autoAlpha: 0, y: -24, duration: 0.6 }, 0.4)

    // Gather: scattered becomes ordered; the camera moves in a little
    .to(stack, { scale: 1.05, duration: 2 }, 0.6)
    .to(vada, { yPercent: 9, duration: 1.8 }, 0.7)
    .to(top, { yPercent: 28, duration: 1.8 }, 0.7)
    .to(chilli, { yPercent: 14, rotation: -10, duration: 1.8 }, 0.7)

    // 1 of 3: the pav, opened up with both chutneys
    .to(steps[0], { autoAlpha: 1, y: 0, duration: 0.5 }, 1.0)
    .to(steps[0], { autoAlpha: 0, y: -24, duration: 0.4 }, 2.6)

    // 2 of 3: the vada drops onto the chutney; its shadow tightens as it comes down, then a small squash
    .to(steps[1], { autoAlpha: 1, y: 0, duration: 0.5 }, 2.8)
    .to(vada, { yPercent: LAND.vada, duration: 1.2, ease: 'power3.in' }, 2.8)
    .to('.shade--vada', { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'power3.in' }, 2.8);
  squash(lift(vada), 0.93, 1.04, 4.0);
  squash(lift(base), 0.985, 1.006, 4.0);

  // 3 of 3: the top pav closes it; the loose chilli swings down to rest beside the other one
  tl.to(steps[1], { autoAlpha: 0, y: -24, duration: 0.4 }, 4.9)
    .to(steps[2], { autoAlpha: 1, y: 0, duration: 0.5 }, 5.1)
    .to(top, { yPercent: LAND.top, duration: 1.2, ease: 'power3.in' }, 5.1)
    .to('.shade--top', { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'power3.in' }, 5.1)
    .to(chilli, { xPercent: LAND.chilliX, yPercent: LAND.chilliY, rotation: LAND.chilliR, duration: 1.4 }, 5.5);
  squash(lift(top), 0.92, 1.03, 6.3);
  squash(lift(vada), 0.97, 1.015, 6.3);

  // Resolve: the finished vada pav, closer; the price and the order buttons; a little steam
  tl.to('.shade--ground', { autoAlpha: 1, scaleX: 1, duration: 1.2 }, 6.2)
    .to(stack, wide ? { scale: 1.12, yPercent: -7, duration: 1.4 } : { scale: 1.06, yPercent: -5, duration: 1.4 }, 7.0)
    .to(steps[2], { autoAlpha: 0, y: -24, duration: 0.4 }, 7.4)
    .to('.outro', { autoAlpha: 1, y: 0, duration: 0.6 }, 7.7)
    .to('.steam', { autoAlpha: 1, duration: 0.8 }, 7.9)
    .to({}, { duration: 1.4 }, 8.6);

  // Fonts change the copy's height; re-measure the pin once they are in
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
