// Vithu Vada Pav: the one moment. The parts of one vada pav (complete cut-outs of one photo) float apart on yellow;
// scrolling assembles them: the vada lands on the chutney, the top pav presses it shut, then the shop's tagline.
// GSAP ScrollTrigger scrubs one pinned timeline; Lenis smooths the scroll and ScrollTrigger reads it.
// Further down, the dotted "All the way from Mumbai" line draws itself as the story comes into view.
// Without motion (reduced-motion setting, or no JS) the page shows the finished still and the steps as a list.
(() => {
  const root = document.documentElement;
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
  const base = $('.part-base');
  const vada = $('.part-vada');
  const top = $('.part-top');
  const lift = (p) => p.querySelector('.lift');
  const steps = gsap.utils.toArray('.step');
  const wide = innerWidth >= 900;

  // While the parts float apart they bob gently, each at its own pace; the bobbing settles once the scroll starts
  const bob = gsap.utils.toArray('.part img').map((img, i) =>
    gsap.to(img, { y: i % 2 ? 6 : -6, duration: 2.2 + i * 0.35, ease: 'sine.inOut', repeat: -1, yoyo: true }));
  let bobbing = true;
  const setBob = (on) => {
    if (on === bobbing) return;
    bobbing = on;
    for (const t of bob) on ? t.restart() : t.pause();
    if (!on) gsap.to('.part img', { y: 0, duration: 0.4, ease: 'power1.out', overwrite: false });
  };

  // A fine pointer moves the parts by depth (nearer parts more), only while they float apart
  if (matchMedia('(pointer: fine)').matches) {
    const movers = [[base, 5], [vada, 9], [top, 13]].map(([p, d]) => ({
      d, x: gsap.quickTo(lift(p), 'x', { duration: 0.8, ease: 'power3' }), y: gsap.quickTo(lift(p), 'y', { duration: 0.8, ease: 'power3' }),
    }));
    const wordX = gsap.quickTo('.forming-word', 'x', { duration: 1.2, ease: 'power3' });
    $('.forming').addEventListener('pointermove', (e) => {
      const k = bobbing ? 1 : 0;
      const nx = (e.clientX / innerWidth - 0.5) * 2;
      const ny = (e.clientY / innerHeight - 0.5) * 2;
      for (const m of movers) { m.x(nx * m.d * k); m.y(ny * m.d * 0.6 * k); }
      wordX(-nx * 10 * k);
    });
  }

  // Starting state: the parts apart, as photographed; the contact shadows wait for their part to land
  gsap.set([...steps, '.outro'], { autoAlpha: 0, y: 24 });
  gsap.set(['.shade-vada', '.shade-top'], { autoAlpha: 0, scale: 1.6 });
  gsap.set('.shade-ground', { autoAlpha: 0.7, scaleX: 1.12 });
  gsap.set('.steam', { autoAlpha: 0 });

  // Offsets are in each part's own height, measured on the source photo (768 x 1024): vada +95 px (258 tall),
  // top pav +195 px (204 tall)
  const LAND = { vada: 36.82, top: 95.59 };
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut', duration: 1 },
    scrollTrigger: {
      trigger: '.forming', start: 'top top', end: '+=260%', scrub: 0.8, pin: true, anticipatePin: 1,
      onUpdate: (self) => setBob(self.progress < 0.025),
    },
  });
  const squash = (el, sy, sx, at) => tl
    .to(el, { scaleY: sy, scaleX: sx, duration: 0.12, ease: 'power2.out' }, at)
    .to(el, { scaleY: 1, scaleX: 1, duration: 0.3, ease: 'back.out(3)' }, at + 0.12);

  tl.to('.forming-word', { xPercent: -22, ease: 'none', duration: 10 }, 0)
    .to('.progress i', { scaleX: 1, ease: 'none', duration: 10 }, 0)
    .to('.intro', { autoAlpha: 0, y: -24, duration: 0.6 }, 0.4)

    // Gather: scattered becomes ordered; the camera moves in a little
    .to(stack, { scale: 1.05, duration: 2 }, 0.6)
    .to(vada, { yPercent: 9, duration: 1.8 }, 0.7)
    .to(top, { yPercent: 28, duration: 1.8 }, 0.7)

    // 1 of 3: the pav, opened up with both chutneys
    .to(steps[0], { autoAlpha: 1, y: 0, duration: 0.5 }, 1.0)
    .to(steps[0], { autoAlpha: 0, y: -24, duration: 0.4 }, 2.6)

    // 2 of 3: the vada drops onto the chutney; its shadow tightens as it comes down, then a small squash
    .to(steps[1], { autoAlpha: 1, y: 0, duration: 0.5 }, 2.8)
    .to(vada, { yPercent: LAND.vada, duration: 1.2, ease: 'power3.in' }, 2.8)
    .to('.shade-vada', { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'power3.in' }, 2.8);
  squash(lift(vada), 0.93, 1.04, 4.0);
  squash(lift(base), 0.985, 1.006, 4.0);

  // 3 of 3: the top pav presses it shut
  tl.to(steps[1], { autoAlpha: 0, y: -24, duration: 0.4 }, 4.9)
    .to(steps[2], { autoAlpha: 1, y: 0, duration: 0.5 }, 5.1)
    .to(top, { yPercent: LAND.top, duration: 1.2, ease: 'power3.in' }, 5.1)
    .to('.shade-top', { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'power3.in' }, 5.1);
  squash(lift(top), 0.92, 1.03, 6.3);
  squash(lift(vada), 0.97, 1.015, 6.3);

  // Resolve: the finished vada pav, closer; the shop's tagline and the way on; a little steam
  tl.to('.shade-ground', { autoAlpha: 1, scaleX: 1, duration: 1.2 }, 6.2)
    .to(stack, wide ? { scale: 1.12, yPercent: -7, duration: 1.4 } : { scale: 1.06, yPercent: -5, duration: 1.4 }, 6.9)
    .to(steps[2], { autoAlpha: 0, y: -24, duration: 0.4 }, 7.3)
    .to('.outro', { autoAlpha: 1, y: 0, duration: 0.6 }, 7.6)
    .to('.steam', { autoAlpha: 1, duration: 0.8 }, 7.8)
    .to({}, { duration: 1.2 }, 8.5);

  // Our story: the dotted line from Mumbai draws itself, then the two Hyderabad pins arrive
  const journey = $('.journey');
  if (journey) {
    gsap.set('.journey-mask', { strokeDashoffset: 1 });
    gsap.set('.journey-end circle', { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%' });
    gsap.timeline({ scrollTrigger: { trigger: journey, start: 'top 80%', end: 'bottom 55%', scrub: 0.6 } })
      .to('.journey-mask', { strokeDashoffset: 0, ease: 'none', duration: 1 })
      .to('.journey-end circle', { scale: 1, autoAlpha: 1, stagger: 0.08, ease: 'back.out(2.5)', duration: 0.25 }, 0.9);
  }

  // Fonts change the copy's height; re-measure the pin once they are in
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
