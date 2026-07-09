// Brutalist Animation Observer
// (still drives About/Projects/Contact reveals until each section gets its own
// signature animation in a later pass)
document.addEventListener("DOMContentLoaded", function() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.slide-up, .pop-in').forEach((el) => {
    observer.observe(el);
  });
});

// ---------------------------------------------------------------------------
// Motion foundation
// ---------------------------------------------------------------------------
// Registers every GSAP plugin once, wires Lenis smooth-scroll into GSAP's ticker
// and ScrollTrigger's update loop, and exposes a single shared gsap.matchMedia()
// instance + breakpoint set. Every section's scroll animation should register
// through `motion.mm.add(motion.breakpoints, ...)` so mobile tuning and
// prefers-reduced-motion handling live in one place instead of being
// reimplemented per section.
const motion = (function initMotionFoundation() {
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
    return null;
  }

  gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin, DrawSVGPlugin, SplitText);

  const breakpoints = {
    reduced: '(prefers-reduced-motion: reduce)',
    isMobile: '(max-width: 768px)',
    isDesktop: '(min-width: 769px)'
  };

  const mm = gsap.matchMedia();

  // Smooth-scroll is itself a scroll-coupled effect, so it is gated by the same
  // matchMedia breakpoints as every section: reduced-motion visitors keep native
  // scroll, nothing gets smoothed or scrubbed for them.
  mm.add(breakpoints, (context) => {
    if (context.conditions.reduced || typeof Lenis === 'undefined') {
      return;
    }

    const lenis = new Lenis();
    lenis.on('scroll', ScrollTrigger.update);

    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  });

  return { mm, breakpoints };
})();

// Shared brand geometry — the hero morphs through these stages (starting
// from oRing, the "O" of Onuralp — not a generic dot, the whole sequence is
// built from the user's own name), and the page-load intro reuses the final
// `aMark` for its DrawSVG logo reveal so both moments show the same shape.
const AKCA_MARK_STAGES = {
  // Two subpaths, wound in opposite directions, is what makes this render as
  // a ring/hole (the letter "O") rather than a filled disc under the
  // default nonzero fill-rule — same two-subpath technique aMark below
  // already uses for its own crossbar notch.
  oRing: "M100,55 C124.85,55 145,75.15 145,100 C145,124.85 124.85,145 100,145 C75.15,145 55,124.85 55,100 C55,75.15 75.15,55 100,55 Z M100,75 C86.2,75 75,86.2 75,100 C75,113.8 86.2,125 100,125 C113.8,125 125,113.8 125,100 C125,86.2 113.8,75 100,75 Z",
  // Same outer ring, much thinner band — the "O" visibly opening/thinning
  // right as it dissolves into the "Onuralp" text, so the conversion reads
  // as one direct motion (ring -> word) instead of the ring disappearing
  // and an unrelated word appearing after it.
  oOpen: "M100,55 C124.85,55 145,75.15 145,100 C145,124.85 124.85,145 100,145 C75.15,145 55,124.85 55,100 C55,75.15 75.15,55 100,55 Z M100,62 C79.01,62 62,79.01 62,100 C62,120.99 79.01,138 100,138 C120.99,138 138,120.99 138,100 C138,79.01 120.99,62 100,62 Z",
  aMark: "M100,48 L146,152 L122,152 L113,130 L87,130 L78,152 L54,152 Z M96,112 L104,112 L100,94 Z"
};

// ---------------------------------------------------------------------------
// Page-load intro
// ---------------------------------------------------------------------------
// Signature technique of the nav/first-impression pass: DrawSVG logo reveal +
// curtain dismiss + staggered nav/hero entrance. Runs once per session (see
// the inline <head> script), max ~1.2s, and is skipped entirely for
// reduced-motion or repeat visits — CSS already renders the final visible
// state as the default, this timeline only plays on top of it.
(function initPageLoadIntro() {
  const html = document.documentElement;
  if (!html.classList.contains('intro-pending')) return;

  // GSAP failed to load (or CDN is down): don't leave the site hidden behind
  // the overlay waiting on an animation that will never run.
  if (!motion) {
    html.classList.remove('intro-pending');
    return;
  }

  const markPath = document.getElementById('introMarkPath');
  const heroChildren = document.querySelectorAll('.hero-parallax-content > *');
  if (!markPath) {
    html.classList.remove('intro-pending');
    return;
  }

  gsap.set(markPath, { drawSVG: '0%' });

  const tl = gsap.timeline({
    defaults: { ease: 'power2.out' },
    onComplete: () => {
      html.classList.remove('intro-pending');
      try { sessionStorage.setItem('akca-intro-seen', '1'); } catch (e) {}
    }
  });

  tl.to(markPath, { drawSVG: '100%', duration: 0.4, ease: 'power2.inOut' })
    .to(markPath, { fillOpacity: 1, duration: 0.12, ease: 'power1.out' }, '-=0.04')
    .to('.intro-overlay', { opacity: 0, duration: 0.3, ease: 'power2.inOut' }, '+=0.03')
    // clearProps: 'transform' matters here — a lingering inline transform on
    // .neo-nav (even an identity one) would make it a new containing block
    // for the mobile menu's position:fixed overlay, collapsing it to the
    // nav bar's height instead of the full screen.
    .fromTo('.neo-nav', { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.25, clearProps: 'transform' }, '-=0.2')
    .fromTo(heroChildren, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.28, stagger: 0.05, clearProps: 'transform' }, '-=0.12');
})();

// ---------------------------------------------------------------------------
// Nav interactions — magnetic hover + DrawSVG underline
// ---------------------------------------------------------------------------
// Signature technique of the nav: magnetic cursor-follow + a DrawSVG
// underline per link, gated behind pointer:fine (skip on touch) and
// prefers-reduced-motion (CSS :hover fallback covers that case, see
// style.css). Not reused on any other section.
(function initNavInteractions() {
  if (!motion) return;

  motion.mm.add(
    { reduced: motion.breakpoints.reduced, fine: '(hover: hover) and (pointer: fine)' },
    (context) => {
      if (context.conditions.reduced) return;

      const items = gsap.utils.toArray('.nav-item');
      const cleanups = [];

      items.forEach((item) => {
        const underline = item.querySelector('.nav-underline-path');

        const onEnter = () => {
          if (underline) gsap.to(underline, { drawSVG: '0% 100%', duration: 0.35, ease: 'power2.out' });
        };
        const onLeave = () => {
          if (underline) gsap.to(underline, { drawSVG: '100% 100%', duration: 0.3, ease: 'power2.in' });
          gsap.to(item, { x: 0, y: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' });
        };

        item.addEventListener('mouseenter', onEnter);
        item.addEventListener('focus', onEnter);
        item.addEventListener('mouseleave', onLeave);
        item.addEventListener('blur', onLeave);
        cleanups.push(() => {
          item.removeEventListener('mouseenter', onEnter);
          item.removeEventListener('focus', onEnter);
          item.removeEventListener('mouseleave', onLeave);
          item.removeEventListener('blur', onLeave);
        });

        // Magnetic follow is pointer-only; skip entirely on touch/coarse input.
        if (context.conditions.fine) {
          const onMove = (e) => {
            const rect = item.getBoundingClientRect();
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            gsap.to(item, { x: dx * 0.3, y: dy * 0.3, duration: 0.3, ease: 'power2.out' });
          };
          item.addEventListener('mousemove', onMove);
          cleanups.push(() => item.removeEventListener('mousemove', onMove));
        }
      });

      return () => cleanups.forEach((fn) => fn());
    }
  );
})();

// ---------------------------------------------------------------------------
// Nav compact/blur on scroll
// ---------------------------------------------------------------------------
// Not part of the reduced-motion gate: this is a state change (class toggle)
// eased by a plain CSS transition, not a scroll-scrubbed transform, so it
// stays on for everyone; style.css shortens the transition to ~0 under
// prefers-reduced-motion instead of disabling the feature outright.
(function initNavScrollState() {
  if (typeof ScrollTrigger === 'undefined') return;

  const nav = document.querySelector('.neo-nav');
  if (!nav) return;

  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      if (self.direction === 1 && self.scroll() > 120) {
        nav.classList.add('nav-compact');
      } else if (self.direction === -1) {
        nav.classList.remove('nav-compact');
      }
    }
  });
})();

// ---------------------------------------------------------------------------
// Velocity-reactive marquee
// ---------------------------------------------------------------------------
// Signature technique, built once and shared by both ticker bands: each runs
// a slow constant autoplay loop (xPercent 0 -> -50, the two duplicated
// .ticker-group halves make that a seamless wrap). ScrollTrigger's scroll
// velocity then pushes each loop's timeScale up (fast scroll -> the band
// races) or negative (scroll-up -> the band visibly reverses direction),
// decaying back to the slow base crawl once scrolling stops. Not reused for
// any other component on the site.
(function initVelocityMarquees() {
  if (!motion || typeof ScrollTrigger === 'undefined') return;

  motion.mm.add(motion.breakpoints, (context) => {
    if (context.conditions.reduced) return;

    const marquees = [
      { el: document.getElementById('skillsTicker'), baseDuration: 26 }
    ]
      .filter((m) => m.el)
      .map(({ el, baseDuration }) => {
        el.classList.add('js-marquee');
        gsap.set(el, { xPercent: 0 });

        const tl = gsap.timeline({ repeat: -1 }).to(el, {
          xPercent: -50,
          duration: baseDuration,
          ease: 'none'
        });

        return { el, tl, target: 1 };
      });

    if (!marquees.length) return;

    const scrollTrigger = ScrollTrigger.create({
      onUpdate: (self) => {
        // px/s scroll velocity -> a small +/- multiplier. Sign flip on the
        // multiplier is what makes the marquee reverse on scroll-up.
        const boost = gsap.utils.clamp(-7, 7, self.getVelocity() / 300);
        marquees.forEach((m) => { m.target = 1 + boost; });
      }
    });

    const tick = () => {
      marquees.forEach((m) => {
        const current = m.tl.timeScale();
        m.tl.timeScale(current + (m.target - current) * 0.12);
        // Target itself decays back toward the base crawl (timeScale 1) so
        // the band always settles to "runs slowly on its own" when idle.
        m.target += (1 - m.target) * 0.05;
      });
    };
    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      scrollTrigger.kill();
      marquees.forEach(({ el, tl }) => {
        tl.kill();
        el.classList.remove('js-marquee');
        gsap.set(el, { clearProps: 'transform' });
      });
    };
  });
})();

// ---------------------------------------------------------------------------
// Mobile menu — fullscreen overlay with staggered link reveal
// ---------------------------------------------------------------------------
(function initMobileMenu() {
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if (!toggle || !links) return;

  const items = links.querySelectorAll('.nav-item');
  let open = false;

  function reducedMotion() {
    return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function openMenu() {
    open = true;
    toggle.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    links.classList.add('mobile-open');
    document.body.style.overflow = 'hidden';

    if (typeof gsap !== 'undefined' && !reducedMotion()) {
      gsap.fromTo(
        items,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.4, stagger: 0.07, ease: 'power2.out' }
      );
    }
  }

  function closeMenu() {
    open = false;
    toggle.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    links.classList.remove('mobile-open');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', () => (open ? closeMenu() : openMenu()));
  items.forEach((item) => item.addEventListener('click', closeMenu));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) closeMenu();
  });
})();

// ---------------------------------------------------------------------------
// Scroll-Morph Hero
// ---------------------------------------------------------------------------
// Three stages, all built from the user's own name (nothing here is generic
// decoration), and — per explicit feedback — a DIRECT conversion at every
// step rather than separate moments in separate places: the SVG and both
// wordmarks share one grid cell (.hero-morph-stack), so each stage replaces
// the previous one right where it was, not somewhere else on the page.
// oRing (the "O" of Onuralp, at rest on load) thins out via MorphSVG into
// oOpen exactly as it fades, at the exact same moment "Onuralp" scales/
// fades in via SplitText in that same spot — one continuous O-becomes-word
// motion, not O -> unrelated shape -> gap -> word. "Onuralp" then fades/
// lifts out as "AKCA" fades/scales in, landing the signature mark in the
// same place again. Everything is scrubbed to one pinned ScrollTrigger
// timeline, so scrolling back up runs the whole sequence in reverse. CSS
// renders the final state by default (AKCA visible, Onuralp and the ring
// never shown), so no-JS / reduced-motion visitors always see the complete,
// static hero without any script running. Signature technique of this
// section only — not reused elsewhere on the page.
(function initScrollHero() {
  if (!motion) return;

  const hero = document.querySelector('.scroll-hero');
  if (!hero) return;

  const STAGES = AKCA_MARK_STAGES;

  function setup() {
    motion.mm.add(motion.breakpoints, (context) => {
      const { reduced, isMobile } = context.conditions;

      if (reduced) {
        // Static end-state only, no pin, no scrub: final brand mark + AKCA,
        // Onuralp (a mid-sequence, animation-only moment) never renders.
        gsap.set('#morphPath', { morphSVG: STAGES.aMark });
        return;
      }

      // Shorter than the previous 4-stage version — one direct O->Onuralp
      // conversion plus the Onuralp->AKCA landing needs less runway than a
      // detour through an unrelated intermediate shape did.
      const scrollDistance = isMobile ? 1300 : 2100;
      const parallaxAmp = isMobile ? 0.5 : 1;

      // SplitText owns the char-splitting + masking for Onuralp specifically
      // (not AKCA, which is a plain fade/scale per the brief) and auto-
      // reverts the DOM when this matchMedia context reverts.
      const split = SplitText.create('.wordmark--onuralp', { type: 'chars', mask: 'chars', charsClass: 'char' });
      gsap.set(split.chars, { yPercent: 110, opacity: 0 });
      gsap.set('.wordmark--onuralp', { opacity: 1 });
      gsap.set('.wordmark--akca', { opacity: 0, scale: 0.85, transformOrigin: '50% 50%' });
      gsap.set('#morphPath', { morphSVG: STAGES.oRing, opacity: 1, scale: 1, transformOrigin: '50% 50%' });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '.scroll-hero',
          start: 'top top',
          end: `+=${scrollDistance}`,
          scrub: 1,
          pin: '.scroll-hero-pin',
          anticipatePin: 1
        }
      });

      // Direct O -> Onuralp: the ring thins/dissolves (morph + fade + scale)
      // at the exact same timeline position ("<") that "Onuralp" scales/
      // fades in, in the exact same spot (.hero-morph-stack) — one
      // conversion, not two separate effects in sequence.
      tl.to('#morphPath', { morphSVG: STAGES.oOpen, opacity: 0, scale: 1.15, ease: 'none' })
        .to(split.chars, { yPercent: 0, opacity: 1, stagger: 0.02, ease: 'none' }, '<')
        .to('.wordmark--onuralp', { yPercent: -20, opacity: 0, ease: 'none' }, '+=0.3')                // Onuralp lifts out
        .to('.wordmark--akca', { opacity: 1, scale: 1, ease: 'none' }, '<');                           // AKCA lands, same spot

      const parallaxTrigger = {
        trigger: '.scroll-hero',
        start: 'top top',
        end: `+=${scrollDistance}`,
        scrub: 1
      };

      gsap.to('.hero-parallax-content', {
        yPercent: -15 * parallaxAmp,
        ease: 'none',
        scrollTrigger: parallaxTrigger
      });

      gsap.to('.hero-grid-bg', {
        yPercent: -40 * parallaxAmp,
        ease: 'none',
        scrollTrigger: parallaxTrigger
      });

      gsap.to('.hero-accent-shape--1', {
        yPercent: 25 * parallaxAmp,
        rotate: '+=20',
        ease: 'none',
        scrollTrigger: parallaxTrigger
      });

      gsap.to('.hero-accent-shape--2', {
        yPercent: 35 * parallaxAmp,
        rotate: '-=25',
        ease: 'none',
        scrollTrigger: parallaxTrigger
      });
    });
  }

  // Wait for the display font so SplitText measures final char metrics instead
  // of the fallback font's, avoiding a mask/position mismatch after font swap.
  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(setup);
})();

// ---------------------------------------------------------------------------
// About section — SplitText masked line-reveal + opposite-direction parallax
// ---------------------------------------------------------------------------
// Signature technique of About: body-copy lines are masked and slide out from
// behind a clipped edge once the section scrolls into view — a one-shot
// reveal (not scrubbed, not pinned), triggered via ScrollTrigger's
// toggleActions rather than scrub. The accompanying abstract shape
// parallaxes opposite the text column while the section passes through the
// viewport. Not reused on Projects/Contact/Footer.
(function initAboutSection() {
  if (!motion) return;

  const section = document.querySelector('.about-section');
  const textEl = document.getElementById('aboutText');
  if (!section || !textEl) return;

  function setup() {
    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      gsap.set(['.about-eyebrow', '.about-headline'], { opacity: 0 });

      // SplitText owns the line-splitting + masking; it auto-reverts the DOM
      // when this matchMedia context reverts (mobile/desktop breakpoint flip).
      const split = SplitText.create(textEl, { type: 'lines', mask: 'lines', linesClass: 'about-line' });
      gsap.set(split.lines, { yPercent: 100 });

      const reveal = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
          toggleActions: 'play none none none'
        }
      });

      reveal
        .to('.about-eyebrow', { opacity: 1, duration: 0.35, ease: 'power1.out' })
        .to('.about-headline', { opacity: 1, duration: 0.45, ease: 'power1.out' }, '-=0.15')
        .to(split.lines, { yPercent: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, '-=0.2');

      const parallaxTrigger = {
        trigger: section,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1
      };

      gsap.to('.about-copy', { yPercent: -8, ease: 'none', scrollTrigger: parallaxTrigger });
      gsap.to('.about-graphic', { yPercent: 12, ease: 'none', scrollTrigger: parallaxTrigger });

      return () => {
        if (reveal.scrollTrigger) reveal.scrollTrigger.kill();
        reveal.kill();
      };
    });
  }

  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(setup);
})();

// ---------------------------------------------------------------------------
// Experience — scroll-scrubbed timeline with node ignition
// ---------------------------------------------------------------------------
// Signature technique: a single vertical DrawSVG line down the spine draws
// in lockstep with scroll (scrub, no pin). Node ignition (neutral ring ->
// filled with --card-accent, back.out scale-pop) and each card's side-slide
// reveal are computed from that SAME scrubbed progress value inside one
// onUpdate — not independent toggleActions timers — so line/node/card
// always read as one continuous motion instead of three separately-timed
// effects. CSS default: line fully drawn, every node filled, every card
// visible — this only hides/animates for non-reduced-motion visitors.
// Not reused elsewhere: unlike the Nav's DrawSVG underline (one-shot, hover-
// triggered) or the Footer's flood-fill (one-shot, toggleActions), this one
// is continuously scroll-coupled the entire time the section is in view.
(function initExperienceTimeline() {
  if (!motion) return;

  const timeline = document.getElementById('experienceTimeline');
  const svg = document.getElementById('experienceLineSvg');
  const path = document.getElementById('experienceLinePath');
  const items = gsap.utils.toArray('.experience-item', timeline);
  if (!timeline || !svg || !path || !items.length) return;

  function setup() {
    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      const nodeFills = items.map((item) => item.querySelector('.experience-node-fill'));
      const cards = items.map((item) => item.querySelector('.experience-card'));
      const sides = items.map((item) => item.dataset.side === 'left' ? -32 : 32);
      const isUpcoming = items.map((item) => item.classList.contains('experience-item--upcoming'));

      const height = timeline.offsetHeight;
      svg.setAttribute('viewBox', `0 0 8 ${height}`);
      svg.setAttribute('height', height);
      path.setAttribute('d', `M4,0 L4,${height}`);
      gsap.set(path, { drawSVG: '0%' });

      gsap.set(nodeFills, { opacity: 0, scale: 0.4 });
      cards.forEach((card, i) => gsap.set(card, { opacity: 0, x: sides[i] }));

      // Each node's vertical center as a 0..1 fraction of the timeline's
      // total height — measured from actual layout, so it's correct
      // whether the zigzag (desktop) or single-column (mobile) grid is
      // active, with no separate per-breakpoint math needed.
      const nodeFractions = items.map((item) => {
        const node = item.querySelector('.experience-node');
        const nodeRect = node.getBoundingClientRect();
        const timelineRect = timeline.getBoundingClientRect();
        const offset = (nodeRect.top + nodeRect.height / 2) - timelineRect.top;
        return gsap.utils.clamp(0, 1, offset / height);
      });

      const lineTween = gsap.to(path, {
        drawSVG: '100%',
        ease: 'none',
        scrollTrigger: {
          trigger: timeline,
          start: 'top 75%',
          end: 'bottom 60%',
          scrub: 0.4,
          onUpdate: (self) => {
            nodeFractions.forEach((frac, i) => {
              // A narrow (~6% of total scroll) window around the exact
              // fraction is what makes the ignition read as a quick pop
              // exactly as the line washes over it, rather than an
              // instant hard-cut toggle.
              const local = gsap.utils.clamp(0, 1, (self.progress - frac) / 0.06);
              gsap.set(nodeFills[i], { opacity: local, scale: 0.4 + 0.6 * local });
              gsap.set(cards[i], { opacity: local, x: sides[i] * (1 - local) });
              if (isUpcoming[i] && local >= 0.999) {
                nodeFills[i].classList.add('is-ignited');
              } else if (isUpcoming[i] && local < 0.999) {
                nodeFills[i].classList.remove('is-ignited');
              }
            });
          }
        }
      });

      return () => {
        if (lineTween.scrollTrigger) lineTween.scrollTrigger.kill();
        lineTween.kill();
        gsap.set(path, { clearProps: 'all' });
        gsap.set(nodeFills, { clearProps: 'all' });
        gsap.set(cards, { clearProps: 'all' });
      };
    });
  }

  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(setup);
})();

// ---------------------------------------------------------------------------
// Experience — Scuderia Mensa HMI gallery lightbox
// ---------------------------------------------------------------------------
// Two photos with different captions (one screen fully designed/coded by
// the user, one running on his backend but designed by a teammate) — a
// single static thumbnail can't carry that distinction, so the trigger
// opens a small prev/next lightbox instead. Independent of motion/GSAP so
// it still works if those fail to load.
(function initExperienceGallery() {
  const trigger = document.querySelector('.experience-gallery-trigger');
  if (!trigger) return;

  const images = [
    { src: 'images/scuderia/hmi-first.png', alt: 'HMI steering-wheel display, first version', caption: 'Screen design and code, built entirely by me.' },
    { src: 'images/scuderia/hmi-second.jpeg', alt: 'HMI steering-wheel display, second version', caption: 'Running live on my backend/infrastructure. The on-screen design here was a teammate\'s.' }
  ];
  let index = 0;

  const overlay = document.createElement('div');
  overlay.className = 'experience-lightbox';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <button type="button" class="experience-lightbox-close" aria-label="Close">&times;</button>
    <div class="experience-lightbox-stage">
      <img class="experience-lightbox-img" alt="">
    </div>
    <p class="experience-lightbox-caption"></p>
    <div class="experience-lightbox-nav">
      <button type="button" class="experience-lightbox-btn experience-lightbox-prev" aria-label="Previous photo">&larr;</button>
      <span class="experience-lightbox-counter"></span>
      <button type="button" class="experience-lightbox-btn experience-lightbox-next" aria-label="Next photo">&rarr;</button>
    </div>
  `;
  document.body.appendChild(overlay);

  const img = overlay.querySelector('.experience-lightbox-img');
  const caption = overlay.querySelector('.experience-lightbox-caption');
  const counter = overlay.querySelector('.experience-lightbox-counter');
  const closeBtn = overlay.querySelector('.experience-lightbox-close');
  const prevBtn = overlay.querySelector('.experience-lightbox-prev');
  const nextBtn = overlay.querySelector('.experience-lightbox-next');
  let lastFocused = null;

  function render() {
    const entry = images[index];
    img.src = entry.src;
    img.alt = entry.alt;
    caption.textContent = entry.caption;
    counter.textContent = `${index + 1} / ${images.length}`;
  }

  function open() {
    lastFocused = document.activeElement;
    render();
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }

  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused) lastFocused.focus();
  }

  function step(delta) {
    index = (index + delta + images.length) % images.length;
    render();
  }

  trigger.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
})();

// ---------------------------------------------------------------------------
// Projects — sticky stack
// ---------------------------------------------------------------------------
// Signature technique of Selected Works: each card pins at the top of the
// viewport for exactly the scroll distance the next card needs to slide up
// and dock over it (ScrollTrigger pin, one per card, pinSpacing: false —
// the space is already reserved by every card's own 100vh CSS block, so no
// spacer is needed). While the next card arrives, a single scrubbed
// timeline drives three things off the same progress: the card being
// covered scales down + dims (the depth-stack "underneath" read), the
// incoming card's cover resolves its zoom-out, and its tags/title/blurb
// stagger in. CSS renders every card fully visible, full-bleed-cover-with-
// overlay-text by default — this only adds the 100vh pin sizing (via
// .projects-stack--pinned) for non-reduced-motion desktop visitors; mobile
// and reduced-motion visitors get the same visual design as a plain
// scrolling column instead (pin/viewport-height math is exactly where
// ScrollTrigger gets unreliable on small screens — address-bar resize,
// shifting vh mid-scroll — so this sidesteps that rather than chasing it).
// Not reused elsewhere — About's reveal is a line-mask, Projects' own
// first-appearance (see introTween below) is a clip-path wipe + scale-in.
(function initProjectsStack() {
  if (!motion) return;

  const stack = document.getElementById('projectsPin');
  if (!stack) return;

  // See initAboutSection/initAboutLineMask above for why this waits on
  // fonts.ready — same reasoning applies to every pinned section on the
  // page, this one included.
  function setup() {
    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      const cards = gsap.utils.toArray('.work-card', stack);
      if (!cards.length) return;

      // The section's own reveal — deliberately NOT About's line-mask.
      // Every card after the first gets its "reveal" for free from the
      // arrival timeline below; the first card has nothing arriving in
      // front of it yet, so it gets this one-shot clip-path wipe + scale-in
      // instead, the first time the section scrolls into view.
      const firstSurface = cards[0].querySelector('.work-card-surface');
      gsap.set(firstSurface, { clipPath: 'inset(6% 6% 6% 6%)', scale: 0.92, opacity: 0 });
      const introTween = gsap.to(firstSurface, {
        clipPath: 'inset(0% 0% 0% 0%)',
        scale: 1,
        opacity: 1,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: cards[0],
          start: 'top 85%',
          toggleActions: 'play none none none'
        }
      });

      if (context.conditions.isMobile) {
        const revealTweens = cards.slice(1).map((card) => {
          const surface = card.querySelector('.work-card-surface');
          gsap.set(surface, { clipPath: 'inset(6% 6% 6% 6%)', scale: 0.94, opacity: 0 });
          return gsap.to(surface, {
            clipPath: 'inset(0% 0% 0% 0%)',
            scale: 1,
            opacity: 1,
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 85%',
              toggleActions: 'play none none none'
            }
          });
        });

        return () => {
          if (introTween.scrollTrigger) introTween.scrollTrigger.kill();
          introTween.kill();
          revealTweens.forEach((t) => {
            if (t.scrollTrigger) t.scrollTrigger.kill();
            t.kill();
          });
          cards.forEach((card) => gsap.set(card.querySelector('.work-card-surface'), { clearProps: 'all' }));
        };
      }

      // --- Desktop sticky stack ---
      stack.classList.add('projects-stack--pinned');
      const surfaces = cards.map((card) => card.querySelector('.work-card-surface'));
      gsap.set(cards, { zIndex: (i) => i + 1 });
      // Explicit starting filter (rather than the browser default `none`) so
      // the dim tween below has a structurally-matching value to interpolate
      // from — GSAP can't tween "none" -> "brightness(0.55)".
      gsap.set(surfaces, { filter: 'brightness(1)' });

      const pins = cards.slice(0, -1).map((card) =>
        ScrollTrigger.create({
          trigger: card,
          start: 'top top',
          end: () => `+=${window.innerHeight}`,
          pin: true,
          pinSpacing: false,
          invalidateOnRefresh: true
        })
      );

      const arrivalTweens = cards.slice(1).map((card, idx) => {
        const prevSurface = surfaces[idx];
        const coverZoom = card.querySelector('.work-card-cover-zoom');
        const bodyKids = [
          card.querySelector('.work-card-tags'),
          card.querySelector('.work-card-title'),
          card.querySelector('.work-card-blurb'),
          card.querySelector('.work-card-link')
        ].filter(Boolean);

        gsap.set(coverZoom, { scale: 1.15 });
        gsap.set(bodyKids, { opacity: 0, y: 22 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: card,
            start: 'top bottom',
            end: 'top top',
            scrub: 0.3
          }
        });

        // The covered card shares the exact same centered position as the
        // one arriving on top of it (both flex-centered in an identical
        // 100vh slot), so scale/dim alone would end up perfectly concentric
        // and completely invisible behind the new, same-size card — no
        // depth read at all. The -26px lift is what actually makes it peek
        // out from behind the top edge once both have settled, not just
        // during the mid-scroll pass-through.
        tl.to(prevSurface, { scale: 0.92, y: -26, filter: 'brightness(0.45)', ease: 'none' }, 0)
          .to(coverZoom, { scale: 1, ease: 'none' }, 0)
          .to(bodyKids, { opacity: 1, y: 0, stagger: 0.08, ease: 'none' }, 0.15);

        return tl;
      });

      // "0X / 05" wayfinder — fixed so it stays legible over whichever card
      // is currently on top, visible only while the stack itself is active.
      const total = String(cards.length).padStart(2, '0');
      const counter = document.createElement('div');
      counter.className = 'stack-counter';
      counter.setAttribute('aria-hidden', 'true');
      counter.style.opacity = '0';
      counter.style.transition = 'opacity 0.3s ease';
      counter.textContent = `01 / ${total}`;
      document.body.appendChild(counter);

      const counterTrigger = ScrollTrigger.create({
        trigger: stack,
        start: 'top top',
        end: () => `+=${cards.length * window.innerHeight}`,
        onUpdate: (self) => {
          const active = Math.min(cards.length - 1, Math.round(self.progress * (cards.length - 1)));
          counter.textContent = `${String(active + 1).padStart(2, '0')} / ${total}`;
        },
        onToggle: (self) => {
          counter.style.opacity = self.isActive ? '1' : '0';
        }
      });

      return () => {
        if (introTween.scrollTrigger) introTween.scrollTrigger.kill();
        introTween.kill();
        pins.forEach((st) => st.kill());
        arrivalTweens.forEach((tl) => {
          if (tl.scrollTrigger) tl.scrollTrigger.kill();
          tl.kill();
        });
        counterTrigger.kill();
        counter.remove();
        stack.classList.remove('projects-stack--pinned');
        gsap.set(cards, { clearProps: 'zIndex' });
        surfaces.forEach((surface) => gsap.set(surface, { clearProps: 'all' }));
        cards.forEach((card) => gsap.set(card.querySelector('.work-card-cover-zoom'), { clearProps: 'all' }));
      };
    });
  }

  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(setup);
})();

// ---------------------------------------------------------------------------
// Project cards — whole card clickable
// ---------------------------------------------------------------------------
// The card's image/body previously only navigated via the "View Project"
// link text itself. Clicking anywhere else on the card (the cover image, the
// tags, the blurb) did nothing, which reads as broken on a card-shaped,
// clearly-a-link-looking element. Delegates to the real anchor's click
// (rather than setting location directly) so page-transitions.js's own
// document-level click listener still intercepts it for the wipe transition.
(function initWorkCardClickable() {
  document.querySelectorAll('.work-card').forEach((card) => {
    const link = card.querySelector('.work-card-link');
    if (!link) return;

    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return; // real link clicks behave natively
      link.click();
    });
  });
})();

// ---------------------------------------------------------------------------
// Contact/Footer — flood-fill headline
// ---------------------------------------------------------------------------
// Signature technique of the closing section: an accent-colored duplicate of
// the headline is clipped from the bottom up (clip-path inset, top-inset
// 100%->0%), "flooding" upward into the always-visible ghost/outline copy —
// triggered once on scroll-in via toggleActions, not scrubbed/pinned/
// line-masked like earlier sections. Waits on fonts.ready (matching Hero/
// About/Projects) to avoid the ScrollTrigger-position race documented in
// initFinalScrollRefresh.
(function initContactHeadlineFlood() {
  if (!motion) return;

  const fill = document.getElementById('contactHeadlineFill');
  const section = document.querySelector('.contact-section');
  if (!fill || !section) return;

  function setup() {
    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      gsap.set(fill, { clipPath: 'inset(100% 0% 0% 0%)' });

      const reveal = gsap.to(fill, {
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: 1.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 70%',
          toggleActions: 'play none none none'
        }
      });

      return () => {
        if (reveal.scrollTrigger) reveal.scrollTrigger.kill();
        reveal.kill();
      };
    });
  }

  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(setup);
})();

// ---------------------------------------------------------------------------
// Contact links — magnetic hover
// ---------------------------------------------------------------------------
// Reuses the magnetic cursor-follow micro-interaction (not the DrawSVG
// underline, which stays exclusive to Nav) on the small GitHub/Email link
// set, gated behind pointer:fine and prefers-reduced-motion. The color-fill
// sweep itself is plain CSS (.contact-link-fill), not JS-driven.
(function initContactLinksMagnetic() {
  if (!motion) return;

  const links = gsap.utils.toArray('.contact-link');
  if (!links.length) return;

  motion.mm.add(
    { reduced: motion.breakpoints.reduced, fine: '(hover: hover) and (pointer: fine)' },
    (context) => {
      if (context.conditions.reduced || !context.conditions.fine) return;

      const cleanups = links.map((link) => {
        const onMove = (e) => {
          const rect = link.getBoundingClientRect();
          const dx = e.clientX - (rect.left + rect.width / 2);
          const dy = e.clientY - (rect.top + rect.height / 2);
          gsap.to(link, { x: dx * 0.25, y: dy * 0.25, duration: 0.3, ease: 'power2.out' });
        };
        const onLeave = () => {
          gsap.to(link, { x: 0, y: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' });
        };

        link.addEventListener('mousemove', onMove);
        link.addEventListener('mouseleave', onLeave);
        return () => {
          link.removeEventListener('mousemove', onMove);
          link.removeEventListener('mouseleave', onLeave);
        };
      });

      return () => cleanups.forEach((fn) => fn());
    }
  );
})();

// ---------------------------------------------------------------------------
// Final ScrollTrigger refresh
// ---------------------------------------------------------------------------
// Belt-and-suspenders fix for a real bug: pinned/scrubbed sections that
// initialize at different times (some gated behind document.fonts.ready,
// some not) can compute their ScrollTrigger start/end against different,
// inconsistent document layouts — e.g. a later section's pin-spacer not
// existing yet when an earlier-registered trigger measured its position.
// The symptom was a pinned section's trigger range ending up positioned
// *before* an earlier section's in absolute scroll pixels, so scrolling to
// the bottom of the page could suddenly re-trigger it. Forcing one refresh
// after fonts settle, and again after every resource has loaded, recomputes
// every trigger against the final, fully-laid-out page.
(function initFinalScrollRefresh() {
  if (typeof ScrollTrigger === 'undefined') return;

  const settle = () => requestAnimationFrame(() => ScrollTrigger.refresh());
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();

  fontsReady.then(settle);
  window.addEventListener('load', settle);
})();
