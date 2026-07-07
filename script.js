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

// Shared A-mark geometry — the hero morphs through these stages, and the
// page-load intro reuses the final `aMark` for its DrawSVG logo reveal so
// both moments show the same brand shape.
const AKCA_MARK_STAGES = {
  dot:   "M100,88 C106.6,88 112,93.4 112,100 C112,106.6 106.6,112 100,112 C93.4,112 88,106.6 88,100 C88,93.4 93.4,88 100,88 Z",
  node:  "M100,45 L148,72.5 L148,127.5 L100,155 L52,127.5 L52,72.5 Z",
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
      { el: document.getElementById('skillsTicker'), baseDuration: 26 },
      { el: document.getElementById('statusTicker'), baseDuration: 20 }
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
// STAGES: dot (rest) -> node (hexagon) -> aMark (A glyph), scroll-scrubbed via
// ScrollTrigger. CSS renders the final state by default, so no-JS / reduced-
// motion visitors always see the complete hero (badge, wordmark, tagline, CTAs)
// without any script running.
(function initScrollHero() {
  if (!motion) return;

  const hero = document.querySelector('.scroll-hero');
  if (!hero) return;

  const STAGES = AKCA_MARK_STAGES;

  function setup() {
    motion.mm.add(motion.breakpoints, (context) => {
      const { reduced, isMobile } = context.conditions;

      if (reduced) {
        // Static end-state only, no pin, no scrub. Wordmark stays plain text.
        gsap.set('#morphPath', { morphSVG: STAGES.aMark });
        return;
      }

      const scrollDistance = isMobile ? 1200 : 2000;
      const parallaxAmp = isMobile ? 0.5 : 1;

      // SplitText owns the char-splitting + masking; it auto-reverts the DOM
      // (unwraps the chars) when this matchMedia context reverts.
      const split = SplitText.create('.wordmark', { type: 'chars', mask: 'chars', charsClass: 'char' });
      gsap.set(split.chars, { yPercent: 110, opacity: 0 });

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

      tl.to('#morphPath', { morphSVG: STAGES.node, ease: 'none' })
        .to('#morphPath', { morphSVG: STAGES.aMark, ease: 'none' })
        .to(split.chars, { yPercent: 0, opacity: 1, stagger: 0.02, ease: 'none' }, '-=0.2');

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
// Projects — pinned horizontal scroll
// ---------------------------------------------------------------------------
// Signature technique of Selected Works, the most elaborate effect on the
// page: the section pins while the card track translates horizontally in
// lockstep with vertical scroll (scrubbed). Each card clip-path-wipes/
// scales/rotates in as it passes through view via a containerAnimation-
// linked ScrollTrigger (GSAP's mechanism for nested triggers inside a
// horizontally-translating pinned track), and an ambient glow shifts to that
// card's --card-accent. CSS renders a plain responsive grid by default;
// this only switches to the horizontal pinned mode for non-reduced-motion
// visitors. Not reused elsewhere — About's reveal is a line-mask, this one
// is a clip-path wipe + scale/rotate.
(function initProjectsPinnedScroll() {
  if (!motion) return;

  const pin = document.getElementById('projectsPin');
  const track = document.getElementById('projectsTrack');
  if (!pin || !track) return;

  // Hero and About both defer their ScrollTrigger/pin setup behind
  // document.fonts.ready; doing the same here keeps init order consistent
  // so this pin's start/end are computed against the same document layout
  // those sections see (including Hero's pin-spacer) rather than a shorter,
  // pre-font-swap document. See initFinalScrollRefresh below for the
  // belt-and-suspenders fix that also covers image-driven layout shifts.
  function setup() {
  motion.mm.add(motion.breakpoints, (context) => {
    if (context.conditions.reduced) return;

    track.classList.add('projects-track--pinned');
    pin.classList.add('is-pinned');

    const cards = gsap.utils.toArray('.work-card', track);
    const getScrollAmount = () => Math.max(0, track.scrollWidth - window.innerWidth);

    const glow = document.createElement('div');
    glow.className = 'projects-glow';
    glow.setAttribute('aria-hidden', 'true');
    pin.prepend(glow);
    let activeIndex = -1;
    // Separate from activeIndex: with scrub smoothing, the scroll-driven
    // activeIndex can lag a click by up to ~1s. targetIndex updates the
    // instant a button is clicked so rapid next/next/next clicks each
    // advance from where the user just asked to go, not from a stale,
    // still-catching-up scroll position. isProgrammaticScroll guards against
    // onUpdate regressing targetIndex back to that lagging position while a
    // click-driven scroll is still in flight.
    let targetIndex = 0;
    let targetProgress = 0;
    let isProgrammaticScroll = false;

    // --card-accent uses oklch(from ...) relative-color syntax, which a
    // custom property's own computed-value string does NOT resolve (it just
    // substitutes var()s and leaves "from" unevaluated). Reading `color` off
    // a real element that consumes the custom property does resolve it, so
    // that's what we sample instead of the raw custom property.
    const getCardAccentColor = (card) => {
      const marker = card.querySelector('.work-tag, .work-card-link');
      return marker ? getComputedStyle(marker).color : null;
    };

    // Visible controls: this section otherwise gives no hint that it's
    // scroll-interactive or how far through it you are. Prev/next buttons
    // give a discoverable, clickable way to move card-to-card; the progress
    // bar + counter show position at a glance.
    const nav = document.createElement('div');
    nav.className = 'projects-nav';
    nav.innerHTML = `
      <button type="button" class="projects-nav-btn projects-nav-prev" aria-label="Previous project">&larr;</button>
      <div class="projects-progress"><div class="projects-progress-fill"></div></div>
      <span class="projects-counter" aria-live="polite">01 / ${String(cards.length).padStart(2, '0')}</span>
      <button type="button" class="projects-nav-btn projects-nav-next" aria-label="Next project">&rarr;</button>
    `;
    pin.appendChild(nav);
    const prevBtn = nav.querySelector('.projects-nav-prev');
    const nextBtn = nav.querySelector('.projects-nav-next');
    const progressFill = nav.querySelector('.projects-progress-fill');
    const counter = nav.querySelector('.projects-counter');

    const updateNavUI = (index) => {
      prevBtn.disabled = index <= 0;
      nextBtn.disabled = index >= cards.length - 1;
      counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    };
    updateNavUI(0);

    // Belt-and-suspenders alongside the progress-based clear below: guarantees
    // isProgrammaticScroll can never get stuck true (e.g. if Lenis/scrub
    // settles at a slightly different progress than expected) and block
    // onUpdate from resyncing after real user scroll input indefinitely.
    let scrollSettleTimer = null;

    const scrollToCard = (index) => {
      const st = scrollTween.scrollTrigger;
      targetIndex = gsap.utils.clamp(0, cards.length - 1, index);
      updateNavUI(targetIndex); // optimistic — don't wait for the scrub to catch up
      targetProgress = cards.length > 1 ? targetIndex / (cards.length - 1) : 0;
      isProgrammaticScroll = true;
      clearTimeout(scrollSettleTimer);
      scrollSettleTimer = setTimeout(() => { isProgrammaticScroll = false; }, 900);
      st.scroll(st.start + targetProgress * (st.end - st.start));
    };

    prevBtn.addEventListener('click', () => scrollToCard(targetIndex - 1));
    nextBtn.addEventListener('click', () => scrollToCard(targetIndex + 1));

    // Per-card reveal windows, expressed in the SAME overall-progress units
    // (0..1) as the pin's own scrub — not a geometric "left X% of viewport"
    // threshold. A fixed viewport-relative threshold breaks for the last
    // card: the pin's total scroll distance is capped once the track is
    // flush, so the last card can never slide far enough left to cross a
    // threshold that assumes more scroll runway than actually exists (it
    // sat permanently ~60% clipped). Clamping each card's completion point
    // to <= 1 guarantees every card, including the last, finishes revealing
    // by the time overall progress reaches 1.
    gsap.set(cards, { clipPath: 'inset(0% 100% 0% 0%)', scale: 0.92, rotate: -2 });
    const revealWindows = cards.map((card) => {
      const amt = getScrollAmount();
      if (amt <= 0) return { start: 0, end: 1 };
      const startThreshold = 0.85 * window.innerWidth;
      const endThreshold = 0.4 * window.innerWidth;
      const start = gsap.utils.clamp(0, 1, (card.offsetLeft - startThreshold) / amt);
      const end = Math.max(start + 0.001, gsap.utils.clamp(0, 1, (card.offsetLeft - endThreshold) / amt));
      return { start, end };
    });

    const scrollTween = gsap.to(track, {
      x: () => -getScrollAmount(),
      ease: 'none',
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => `+=${getScrollAmount()}`,
        scrub: 1,
        pin: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          // Derived from the same progress formula scrollToCard() uses to
          // navigate — NOT a geometric "closest card to viewport center"
          // measurement, which never actually agreed with index
          // (cards.length - 1) at progress 1 for the same reason as above
          // (the last card sits flush right, not centered, at max scroll).
          const closest = Math.round(self.progress * (cards.length - 1));

          progressFill.style.width = `${self.progress * 100}%`;

          cards.forEach((card, i) => {
            const { start, end } = revealWindows[i];
            const local = gsap.utils.clamp(0, 1, (self.progress - start) / (end - start));
            gsap.set(card, {
              clipPath: `inset(0% ${100 - local * 100}% 0% 0%)`,
              scale: 0.92 + 0.08 * local,
              rotate: -2 + 2 * local
            });
          });

          if (isProgrammaticScroll && Math.abs(self.progress - targetProgress) < 0.004) {
            isProgrammaticScroll = false;
          }

          if (closest !== activeIndex) {
            activeIndex = closest;
            // Only resync targetIndex from the real (lagging) scroll position
            // when it wasn't a click that's still catching up — otherwise a
            // click fired mid-catch-up would silently undo a newer click.
            if (!isProgrammaticScroll) {
              targetIndex = closest;
              updateNavUI(closest);
            }
            const color = getCardAccentColor(cards[closest]);
            if (color) {
              gsap.to(glow, { backgroundColor: color, duration: 0.5, ease: 'power1.out' });
              gsap.to(progressFill, { backgroundColor: color, duration: 0.5, ease: 'power1.out' });
            }
          }
        }
      }
    });

    return () => {
      clearTimeout(scrollSettleTimer);
      scrollTween.scrollTrigger.kill();
      scrollTween.kill();
      glow.remove();
      nav.remove();
      track.classList.remove('projects-track--pinned');
      pin.classList.remove('is-pinned');
      gsap.set(track, { clearProps: 'transform' });
      cards.forEach((card) => gsap.set(card, { clearProps: 'clipPath,scale,rotate' }));
    };
  });
  }

  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(setup);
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
