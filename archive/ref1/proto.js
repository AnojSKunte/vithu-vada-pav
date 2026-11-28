// Vithu Vada Pav, reference 1.
// The vada pav forms as you scroll: GSAP ScrollTrigger scrubs one timeline, Lenis smooths the scroll and
// ScrollTrigger reads it (one timeline owner). Without motion (or without JS) the page shows the still photo.
(() => {
  const root = document.documentElement;

  // Before / after slider
  for (const c of document.querySelectorAll('.compare')) {
    const range = c.querySelector('input');
    const set = () => c.style.setProperty('--pos', `${range.value}%`);
    range.addEventListener('input', set);
    set();
  }

  // Sample menu item: the style sets the price; "Add to order" turns into a quantity stepper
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
        lenis.scrollTo(target);
      });
    }
  }

  const $ = (s) => document.querySelector(s);
  const stack = $('.stack');
  const top = $('.layer--top');
  const vada = $('.layer--vada');
  const face = $('.layer--face');
  const base = $('.layer--base');
  const steps = gsap.utils.toArray('.step');

  // While the layers are apart they drift a little; the drift stops once the scroll starts building
  const drift = gsap.utils.toArray('.layer img').map((img, i) =>
    gsap.to(img, { y: i % 2 ? 7 : -7, duration: 2.1 + i * 0.4, ease: 'sine.inOut', repeat: -1, yoyo: true }));
  let drifting = true;
  const setDrift = (on) => {
    if (on === drifting) return;
    drifting = on;
    for (const t of drift) on ? t.play() : t.pause(0);
  };

  // Starting state: layers apart (as photographed), the finished base hidden, captions waiting.
  // Wide screens have room for a bigger finish: scale 1.3 and recentre; phones keep it under the caption.
  const wide = innerWidth >= 900;
  const finish = wide ? { yPercent: -34, scale: 1.3 } : { yPercent: -24, scale: 1.12 };
  gsap.set(stack, { yPercent: wide ? 14 : 5 });
  gsap.set(base, { autoAlpha: 0 });
  gsap.set([...steps, '.outro'], { autoAlpha: 0, y: 24 });
  gsap.set('.steam', { autoAlpha: 0 });

  // Offsets are in each layer's own height, measured on the source photo (see img/layers.json)
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut', duration: 1 },
    scrollTrigger: {
      trigger: '.build',
      start: 'top top',
      end: '+=300%',
      scrub: 0.7,
      pin: true,
      anticipatePin: 1,
      onUpdate: (self) => setDrift(self.progress < 0.08),
    },
  });

  tl.to('.build__word', { xPercent: -30, ease: 'none', duration: 10 }, 0)
    .to('.progress i', { scaleX: 1, ease: 'none', duration: 7.4 }, 1)
    .to('.intro', { autoAlpha: 0, y: -24, duration: 0.6 }, 0.45)

    // 1 of 3: the pav settles at the bottom
    .to(steps[0], { autoAlpha: 1, y: 0, duration: 0.5 }, 1.0)
    .to(face, { yPercent: 242.2, scaleX: 1.3, duration: 1.4 }, 1.0)
    .to(stack, { yPercent: 0, duration: 2.2 }, 1.0)
    .to(steps[0], { autoAlpha: 0, y: -24, duration: 0.4 }, 2.9)

    // 2 of 3: the vada drops onto the chutney; the full base (green chutney, mirchi) appears as it lands
    .to(steps[1], { autoAlpha: 1, y: 0, duration: 0.5 }, 3.1)
    .to(vada, { yPercent: 247.3, duration: 1.5, ease: 'power3.in' }, 3.1)
    .to(base, { autoAlpha: 1, duration: 0.2, ease: 'none' }, 4.5)
    .to([face, vada], { autoAlpha: 0, duration: 0.2, ease: 'none' }, 4.55)
    .to(steps[1], { autoAlpha: 0, y: -24, duration: 0.4 }, 5.4)

    // 3 of 3: the top pav closes it, the camera settles, steam rises
    .to(steps[2], { autoAlpha: 1, y: 0, duration: 0.5 }, 5.6)
    .to(top, { yPercent: 217.7, duration: 1.5, ease: 'power3.in' }, 5.6)
    .to(stack, { ...finish, duration: 1.6 }, 7.0)
    .to(steps[2], { autoAlpha: 0, y: -24, duration: 0.4 }, 7.6)
    .to('.outro', { autoAlpha: 1, y: 0, duration: 0.6 }, 7.9)
    .to('.steam', { autoAlpha: 1, duration: 0.8 }, 8.0)
    .to({}, { duration: 1.2 }, 8.8);
})();
